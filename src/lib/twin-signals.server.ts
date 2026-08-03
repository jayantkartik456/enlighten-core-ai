import type { SupabaseClient } from "@supabase/supabase-js";

export interface TwinSignals {
  xp: number;
  coins: number;
  streak: number;
  lessonsCompleted: number;
  quizAttempts: number;
  avgScorePct: number | null;
  recentQuizzes: Array<{ title: string; pct: number; when: string }>;
  weakQuizTopics: string[];
  flashcards: { total: number; due: number; recallPct: number | null };
  weakCards: string[];
  tasks: { total: number; done: number; overdue: number };
  activeCourses: string[];
  notesTopics: string[];
  activeDays14: number;
  memories: Array<{ kind: string; content: string }>;
}

type AnySupabase = SupabaseClient<any, any, any>;

/** Collect the learner's real activity into a compact signal bundle for the twin. */
export async function buildTwinSignals(
  supabase: AnySupabase,
  userId: string,
): Promise<TwinSignals> {
  const today = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const since14 = new Date(today.getTime() - 14 * 86400000).toISOString();

  const [profile, attempts, progress, cards, tasks, enrolments, notes, memories] =
    await Promise.all([
      supabase.from("profiles").select("xp, coins, streak").eq("id", userId).maybeSingle(),
      supabase
        .from("quiz_attempts")
        .select("score, total, created_at, quizzes(title)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(25),
      supabase
        .from("lesson_progress")
        .select("completed_at")
        .eq("user_id", userId)
        .order("completed_at", { ascending: false })
        .limit(300),
      supabase
        .from("flashcards")
        .select("front, due_date, correct_count, wrong_count")
        .eq("user_id", userId)
        .limit(500),
      supabase
        .from("study_tasks")
        .select("title, scheduled_date, completed_at")
        .eq("user_id", userId)
        .limit(300),
      supabase
        .from("enrollments")
        .select("progress_percent, courses(title)")
        .eq("user_id", userId)
        .limit(30),
      supabase
        .from("notebook_notes")
        .select("title, tags")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false })
        .limit(20),
      supabase
        .from("twin_memories")
        .select("kind, content")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

  const att = (attempts.data ?? []) as unknown as Array<{
    score: number;
    total: number;
    created_at: string;
    quizzes: { title: string } | null;
  }>;
  const pcts = att.filter((a) => a.total > 0).map((a) => (a.score / a.total) * 100);
  const avg = pcts.length ? Math.round(pcts.reduce((s, p) => s + p, 0) / pcts.length) : null;

  const recentQuizzes = att.slice(0, 8).map((a) => ({
    title: a.quizzes?.title ?? "Quiz",
    pct: a.total ? Math.round((a.score / a.total) * 100) : 0,
    when: a.created_at.slice(0, 10),
  }));
  const weakQuizTopics = Array.from(
    new Set(recentQuizzes.filter((q) => q.pct < 70).map((q) => q.title)),
  ).slice(0, 6);

  const cardRows = (cards.data ?? []) as Array<{
    front: string;
    due_date: string;
    correct_count: number;
    wrong_count: number;
  }>;
  const attemptsSum = cardRows.reduce((s, c) => s + c.correct_count + c.wrong_count, 0);
  const correctSum = cardRows.reduce((s, c) => s + c.correct_count, 0);
  const weakCards = cardRows
    .filter((c) => c.wrong_count > c.correct_count)
    .slice(0, 8)
    .map((c) => c.front);

  const taskRows = (tasks.data ?? []) as Array<{
    title: string;
    scheduled_date: string;
    completed_at: string | null;
  }>;
  const todayStr = iso(today);

  const progressRows = (progress.data ?? []) as Array<{ completed_at: string }>;
  const activeDays14 = new Set(
    progressRows.filter((p) => p.completed_at >= since14).map((p) => p.completed_at.slice(0, 10)),
  ).size;

  const noteRows = (notes.data ?? []) as Array<{ title: string; tags: string[] | null }>;

  return {
    xp: profile.data?.xp ?? 0,
    coins: profile.data?.coins ?? 0,
    streak: profile.data?.streak ?? 0,
    lessonsCompleted: progressRows.length,
    quizAttempts: att.length,
    avgScorePct: avg,
    recentQuizzes,
    weakQuizTopics,
    flashcards: {
      total: cardRows.length,
      due: cardRows.filter((c) => c.due_date <= todayStr).length,
      recallPct: attemptsSum ? Math.round((correctSum / attemptsSum) * 100) : null,
    },
    weakCards,
    tasks: {
      total: taskRows.length,
      done: taskRows.filter((t) => t.completed_at).length,
      overdue: taskRows.filter((t) => !t.completed_at && t.scheduled_date < todayStr).length,
    },
    activeCourses: ((enrolments.data ?? []) as unknown as Array<{ courses: { title: string } | null }>)
      .map((e) => e.courses?.title)
      .filter((t): t is string => !!t)
      .slice(0, 12),
    notesTopics: noteRows.flatMap((n) => [n.title, ...(n.tags ?? [])]).slice(0, 20),
    activeDays14,
    memories: (memories.data ?? []) as Array<{ kind: string; content: string }>,
  };
}
