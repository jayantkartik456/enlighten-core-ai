import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface QuizSubmitResult {
  attempt_id: string;
  score: number;
  total: number;
  earned_xp: number;
  earned_coins: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  results: Array<Record<string, any>>;
}


export const submitQuizAttempt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: { quizId: string; answers: Record<string, unknown>; timeTakenSeconds: number }) => {
      if (!data?.quizId) throw new Error("quizId required");
      if (typeof data.answers !== "object" || data.answers === null)
        throw new Error("answers must be an object");
      const t = Number.isFinite(data.timeTakenSeconds) ? Math.max(0, Math.floor(data.timeTakenSeconds)) : 0;
      return { quizId: data.quizId, answers: data.answers, timeTakenSeconds: t };
    },
  )
  .handler(async ({ data, context }): Promise<QuizSubmitResult> => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: res, error } = await supabaseAdmin.rpc("submit_quiz_attempt", {
      _user_id: userId,
      _quiz_id: data.quizId,
      _answers: data.answers,
      _time_taken_seconds: data.timeTakenSeconds,
    } as never);
    if (error) throw new Error(error.message);

    // Progress the daily "answer N quiz questions" challenge.
    const { supabaseAdmin: admin2 } = await import("@/integrations/supabase/client.server");
    const { bumpMetric } = await import("@/lib/gamify.server");
    const total = (res as unknown as { total?: number })?.total ?? 0;
    if (total > 0) await bumpMetric(admin2, userId, "quiz_questions", Math.min(100, total));
    return res as unknown as QuizSubmitResult;
  });

export interface LeaderboardRow {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  best_score_pct: number;
  attempts_count: number;
  total_xp: number;
  streak: number;
}

export const getLeaderboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { quizId?: string; limit?: number } | undefined) => {
    const limit = Math.min(100, Math.max(1, Math.floor(data?.limit ?? 25)));
    return { quizId: data?.quizId, limit };
  })
  .handler(async ({ data }): Promise<LeaderboardRow[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin.rpc("get_leaderboard", {
      _quiz_id: data.quizId,
      _limit: data.limit,
    });

    if (error) throw new Error(error.message);
    return (rows ?? []) as unknown as LeaderboardRow[];
  });
