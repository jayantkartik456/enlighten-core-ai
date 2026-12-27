import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const MIN_FOCUS_MS = 25 * 60 * 1000;
const MAX_FOCUS_MS = 12 * 60 * 60 * 1000;
const MAX_FUTURE_SKEW_MS = 2 * 60 * 1000;
const MAX_SUBMIT_DELAY_MS = 10 * 60 * 1000;

// Record lesson completion, insert progress, then award through the
// gamification engine (30 XP, badge and challenge progress). Idempotent per lesson.
export const awardLessonComplete = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { lessonId: string; courseId: string }) => {
    if (!data?.lessonId || !data?.courseId) throw new Error("lessonId and courseId required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // The lesson must actually belong to the claimed course before any XP is minted.
    const { data: lesson, error: lessonErr } = await supabaseAdmin
      .from("lessons")
      .select("id, course_id")
      .eq("id", data.lessonId)
      .maybeSingle();
    if (lessonErr) throw new Error(lessonErr.message);
    if (!lesson || lesson.course_id !== data.courseId) {
      throw new Error("Lesson does not belong to this course");
    }

    // Insert progress row; if already present, do not award again.
    const { data: existing } = await supabaseAdmin
      .from("lesson_progress")
      .select("id")
      .eq("user_id", userId)
      .eq("lesson_id", data.lessonId)
      .maybeSingle();

    if (existing) {
      return { alreadyCompleted: true, xpAwarded: 0 };
    }

    const { error: insErr } = await supabaseAdmin
      .from("lesson_progress")
      .insert({ user_id: userId, lesson_id: data.lessonId });
    if (insErr) throw new Error(insErr.message);

    // Award through the gamification engine: 30 XP, first-lesson badge and challenge progress.
    const { awardAction } = await import("@/lib/gamify.server");
    const award = await awardAction(supabaseAdmin, userId, "lesson", { ref: data.lessonId });

    // Recompute course progress
    const { data: lessons } = await supabaseAdmin
      .from("lessons")
      .select("id")
      .eq("course_id", data.courseId);
    const total = lessons?.length ?? 0;
    if (total > 0) {
      const { count } = await supabaseAdmin
        .from("lesson_progress")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .in("lesson_id", (lessons ?? []).map((l) => l.id));
      const pct = Math.round(((count ?? 0) / total) * 100);
      await supabaseAdmin
        .from("enrollments")
        .update({ progress_percent: pct })
        .eq("user_id", userId)
        .eq("course_id", data.courseId);
    }

    return { alreadyCompleted: false, xpAwarded: award.xp };
  });

// Award +25 XP and +10 coins for a completed 25-minute focus session and
// progress the "study minutes" daily challenge. Rate-limited to at most one
// award per 24 hours per user, tracked in the database (not app memory).
const focusSessionInput = (data: { startedAt: string; endedAt: string }) => {
  if (!data?.startedAt || !data?.endedAt) {
    throw new Error("Focus session start and end times are required");
  }
  const started = Date.parse(data.startedAt);
  const ended = Date.parse(data.endedAt);
  if (!Number.isFinite(started) || !Number.isFinite(ended)) {
    throw new Error("Invalid focus session timestamps");
  }
  const elapsed = ended - started;
  if (elapsed < MIN_FOCUS_MS) {
    throw new Error("Focus session must last at least 25 minutes");
  }
  if (elapsed > MAX_FOCUS_MS) {
    throw new Error("Focus session is too long to verify");
  }
  const now = Date.now();
  if (ended > now + MAX_FUTURE_SKEW_MS) {
    throw new Error("Focus session cannot end in the future");
  }
  if (now - ended > MAX_SUBMIT_DELAY_MS) {
    throw new Error("Focus session is too old to verify");
  }
  return {
    startedAt: new Date(started).toISOString(),
    endedAt: new Date(ended).toISOString(),
    elapsedSeconds: Math.round(elapsed / 1000),
  };
};

export const awardFocusSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(focusSessionInput)
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: lastEvent } = await supabaseAdmin
      .from("reward_events")
      .select("created_at")
      .eq("user_id", userId)
      .eq("action", "focus_session")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const last = lastEvent?.created_at ? new Date(lastEvent.created_at).getTime() : 0;
    const now = Date.now();
    if (last && now - last < 24 * 60 * 1000) return { awarded: false };

    const { addCurrency, bumpMetric } = await import("@/lib/gamify.server");
    const { error } = await supabaseAdmin.from("reward_events").insert({
      user_id: userId,
      action: "focus_session",
      xp: 25,
      coins: 10,
      // Unique (user, action, ref) prevents replaying the same session timestamp.
      ref: data.startedAt,
      meta: {
        label: "25-minute focus session",
        startedAt: data.startedAt,
        endedAt: data.endedAt,
        elapsedSeconds: data.elapsedSeconds,
      },
    });
    if (error) return { awarded: false };
    await addCurrency(supabaseAdmin, userId, 25, 10);
    await bumpMetric(supabaseAdmin, userId, "study_minutes", 25);
    return { awarded: true, xp: 25, coins: 10 };
  });
