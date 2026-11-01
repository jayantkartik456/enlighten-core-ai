import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/* ---------------------------------------------------------------- rewards */

// XP goes through the gamification engine so badges and levels stay correct.
export async function awardXp(userId: string, xp: number, coins = 0) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { addCurrency } = await import("@/lib/gamify.server");
  await addCurrency(supabaseAdmin, userId, xp, coins);
}

/* ---------------------------------------------------------- study planner */

export interface SavePlanInput {
  title: string;
  subject: string;
  goal?: string;
  examDate?: string | null;
  dailyMinutes: number;
  studyDays: number[];
  tasks: Array<{
    date: string;
    title: string;
    topic?: string;
    detail?: string;
    minutes?: number;
  }>;
}

export const saveStudyPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: SavePlanInput) => {
    if (!data?.title?.trim()) throw new Error("Title required");
    if (!Array.isArray(data.tasks) || data.tasks.length === 0) throw new Error("No tasks");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Only one active plan at a time.
    await supabase.from("study_plans").update({ is_active: false }).eq("user_id", userId);

    const { data: plan, error } = await supabase
      .from("study_plans")
      .insert({
        user_id: userId,
        title: data.title.trim().slice(0, 200),
        subject: data.subject?.trim().slice(0, 200) ?? null,
        goal: data.goal?.trim().slice(0, 500) ?? null,
        exam_date: data.examDate || null,
        daily_minutes: Math.max(15, Math.min(600, Math.floor(data.dailyMinutes))),
        study_days: data.studyDays.length ? data.studyDays : [1, 2, 3, 4, 5],
        is_active: true,
      })
      .select("id")
      .single();
    if (error || !plan) throw new Error(error?.message ?? "Could not create plan");

    const rows = data.tasks.slice(0, 300).map((t, i) => ({
      plan_id: plan.id,
      user_id: userId,
      scheduled_date: t.date,
      title: t.title.slice(0, 200),
      topic: t.topic?.slice(0, 120) ?? null,
      detail: t.detail?.slice(0, 500) ?? null,
      estimated_minutes: Math.max(5, Math.min(300, Math.floor(t.minutes ?? 30))),
      sort_order: i,
    }));
    const { error: tErr } = await supabase.from("study_tasks").insert(rows);
    if (tErr) throw new Error(tErr.message);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { awardAction } = await import("@/lib/gamify.server");
    await awardAction(supabaseAdmin, userId, "study_plan", { ref: plan.id });

    return { planId: plan.id, taskCount: rows.length };
  });

export const toggleStudyTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { taskId: string; done: boolean }) => {
    if (!data?.taskId) throw new Error("taskId required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: existing } = await supabase
      .from("study_tasks")
      .select("id, completed_at")
      .eq("id", data.taskId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!existing) throw new Error("Task not found");

    const wasDone = !!existing.completed_at;
    const { error } = await supabase
      .from("study_tasks")
      .update({ completed_at: data.done ? new Date().toISOString() : null })
      .eq("id", data.taskId);
    if (error) throw new Error(error.message);

    if (data.done && !wasDone) {
      await awardXp(userId, 15);
      return { xpAwarded: 15 };
    }
    return { xpAwarded: 0 };
  });

/**
 * Adaptive rescheduling: any incomplete task whose date is in the past gets
 * pushed onto the next available study day that still has spare minutes.
 */
export const rescheduleMissedTasks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { planId: string }) => {
    if (!data?.planId) throw new Error("planId required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: plan } = await supabase
      .from("study_plans")
      .select("id, daily_minutes, study_days, exam_date")
      .eq("id", data.planId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!plan) throw new Error("Plan not found");

    const { data: tasks } = await supabase
      .from("study_tasks")
      .select("id, scheduled_date, estimated_minutes, completed_at, rescheduled_count")
      .eq("plan_id", plan.id)
      .order("scheduled_date", { ascending: true });
    if (!tasks?.length) return { moved: 0 };

    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);

    const missed = tasks.filter((t) => !t.completed_at && t.scheduled_date < todayStr);
    if (missed.length === 0) return { moved: 0 };

    // minutes already booked per future date (excluding missed tasks)
    const load = new Map<string, number>();
    for (const t of tasks) {
      if (t.scheduled_date >= todayStr && !missed.some((m) => m.id === t.id)) {
        load.set(t.scheduled_date, (load.get(t.scheduled_date) ?? 0) + t.estimated_minutes);
      }
    }

    const studyDays = new Set((plan.study_days ?? [1, 2, 3, 4, 5]) as number[]);
    const budget = plan.daily_minutes ?? 60;
    // allow 50% overflow when catching up so nothing is dropped
    const cap = Math.round(budget * 1.5);

    const candidates: string[] = [];
    const cursor = new Date(todayStr + "T00:00:00Z");
    for (let i = 0; i < 120 && candidates.length < 120; i++) {
      const iso = cursor.toISOString().slice(0, 10);
      if (studyDays.has(cursor.getUTCDay())) candidates.push(iso);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    if (candidates.length === 0) candidates.push(todayStr);

    let moved = 0;
    for (const task of missed) {
      const slot =
        candidates.find((d) => (load.get(d) ?? 0) + task.estimated_minutes <= cap) ??
        candidates[candidates.length - 1];
      load.set(slot, (load.get(slot) ?? 0) + task.estimated_minutes);
      const { error } = await supabase
        .from("study_tasks")
        .update({
          scheduled_date: slot,
          rescheduled_count: (task.rescheduled_count ?? 0) + 1,
        })
        .eq("id", task.id);
      if (!error) moved++;
    }

    return { moved };
  });

export const deleteStudyPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { planId: string }) => {
    if (!data?.planId) throw new Error("planId required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("study_plans")
      .delete()
      .eq("id", data.planId)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ------------------------------------------------------------- flashcards */

export const saveFlashcardDeck = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      title: string;
      source?: string;
      lessonId?: string | null;
      courseId?: string | null;
      noteId?: string | null;
      cards: Array<{ front: string; back: string; hint?: string }>;
    }) => {
      if (!data?.title?.trim()) throw new Error("Title required");
      if (!Array.isArray(data.cards) || data.cards.length === 0) throw new Error("No cards");
      return data;
    },
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: deck, error } = await supabase
      .from("flashcard_decks")
      .insert({
        user_id: userId,
        title: data.title.trim().slice(0, 200),
        source: data.source?.slice(0, 120) ?? null,
        lesson_id: data.lessonId ?? null,
        course_id: data.courseId ?? null,
        note_id: data.noteId ?? null,
      })
      .select("id")
      .single();
    if (error || !deck) throw new Error(error?.message ?? "Could not create deck");

    const rows = data.cards.slice(0, 60).map((c, i) => ({
      deck_id: deck.id,
      user_id: userId,
      front: c.front.slice(0, 500),
      back: c.back.slice(0, 2000),
      hint: c.hint?.slice(0, 200) ?? null,
      sort_order: i,
    }));
    const { error: cErr } = await supabase.from("flashcards").insert(rows);
    if (cErr) throw new Error(cErr.message);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { awardAction } = await import("@/lib/gamify.server");
    await awardAction(supabaseAdmin, userId, "flashcards", { ref: deck.id });
    return { deckId: deck.id, count: rows.length };
  });

/** Grade a card review with SM-2-style spaced repetition. */
export const reviewFlashcard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { cardId: string; grade: "again" | "hard" | "good" | "easy" }) => {
    if (!data?.cardId) throw new Error("cardId required");
    if (!["again", "hard", "good", "easy"].includes(data.grade)) throw new Error("bad grade");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: card } = await supabase
      .from("flashcards")
      .select("id, ease, interval_days, correct_count, wrong_count")
      .eq("id", data.cardId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!card) throw new Error("Card not found");

    const ease = Number(card.ease ?? 2.5);
    let nextEase = ease;
    let nextInterval = card.interval_days ?? 0;
    const correct = data.grade !== "again";

    if (data.grade === "again") {
      nextEase = Math.max(1.3, ease - 0.2);
      nextInterval = 0;
    } else if (data.grade === "hard") {
      nextEase = Math.max(1.3, ease - 0.15);
      nextInterval = Math.max(1, Math.round((nextInterval || 1) * 1.2));
    } else if (data.grade === "good") {
      nextInterval = nextInterval === 0 ? 1 : Math.round(nextInterval * nextEase);
    } else {
      nextEase = Math.min(3.2, ease + 0.15);
      nextInterval = nextInterval === 0 ? 3 : Math.round(nextInterval * nextEase * 1.3);
    }
    nextInterval = Math.min(365, nextInterval);

    const due = new Date();
    due.setUTCDate(due.getUTCDate() + nextInterval);

    const { error } = await supabase
      .from("flashcards")
      .update({
        ease: nextEase,
        interval_days: nextInterval,
        due_date: due.toISOString().slice(0, 10),
        correct_count: (card.correct_count ?? 0) + (correct ? 1 : 0),
        wrong_count: (card.wrong_count ?? 0) + (correct ? 0 : 1),
        last_reviewed_at: new Date().toISOString(),
      })
      .eq("id", card.id);
    if (error) throw new Error(error.message);

    // Progress the daily "review N flashcards" challenge.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { bumpMetric } = await import("@/lib/gamify.server");
    await bumpMetric(supabaseAdmin, userId, "cards_reviewed", 1);

    return { intervalDays: nextInterval, dueDate: due.toISOString().slice(0, 10) };
  });

export const finishFlashcardSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { reviewed: number }) => ({
    reviewed: Math.max(0, Math.min(200, Math.floor(data?.reviewed ?? 0))),
  }))
  .handler(async ({ data, context }) => {
    if (data.reviewed < 5) return { xpAwarded: 0 };
    const xp = Math.min(60, data.reviewed * 2);
    await awardXp(context.userId, xp, 5);
    return { xpAwarded: xp, coins: 5 };
  });

export const deleteFlashcardDeck = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { deckId: string }) => {
    if (!data?.deckId) throw new Error("deckId required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("flashcard_decks")
      .delete()
      .eq("id", data.deckId)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* --------------------------------------------------------- revision notes */

export const saveRevisionNotes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      title: string;
      lessonId?: string | null;
      courseId?: string | null;
      summary: string;
      keyPoints: unknown;
      formulas: unknown;
      examNotes: string;
    }) => {
      if (!data?.title?.trim()) throw new Error("Title required");
      return data;
    },
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("revision_notes")
      .insert({
        user_id: userId,
        lesson_id: data.lessonId ?? null,
        course_id: data.courseId ?? null,
        title: data.title.trim().slice(0, 200),
        summary: data.summary ?? "",
        key_points: (data.keyPoints ?? []) as never,
        formulas: (data.formulas ?? []) as never,
        exam_notes: data.examNotes ?? "",
      })
      .select("id")
      .single();
    if (error || !row) throw new Error(error?.message ?? "Could not save notes");
    await awardXp(userId, 15);
    return { id: row.id };
  });

/* ----------------------------------------------------------- homework log */

export const saveHomeworkSolution = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      title: string;
      subject?: string;
      questionText?: string;
      filePath?: string | null;
      fileType?: string | null;
      solutionMarkdown: string;
    }) => {
      if (!data?.solutionMarkdown?.trim()) throw new Error("Nothing to save");
      return data;
    },
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("homework_solutions")
      .insert({
        user_id: userId,
        title: (data.title || "Homework").slice(0, 200),
        subject: data.subject?.slice(0, 120) ?? null,
        question_text: data.questionText?.slice(0, 4000) ?? null,
        file_path: data.filePath ?? null,
        file_type: data.fileType ?? null,
        solution_markdown: data.solutionMarkdown.slice(0, 40000),
      })
      .select("id")
      .single();
    if (error || !row) throw new Error(error?.message ?? "Could not save solution");
    await awardXp(userId, 100, 10);
    return { id: row.id, xpAwarded: 100, coins: 10 };
  });

export const deleteHomeworkSolution = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { id: string }) => {
    if (!data?.id) throw new Error("id required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("homework_solutions")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* --------------------------------------------------------- explanations */

export const saveExplanation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { topic: string; style: string; content: string; lessonId?: string | null }) => {
    if (!data?.topic || !data?.style) throw new Error("topic and style required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("explanations").insert({
      user_id: context.userId,
      lesson_id: data.lessonId ?? null,
      topic: data.topic.slice(0, 300),
      style: data.style.slice(0, 40),
      content: data.content.slice(0, 30000),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
