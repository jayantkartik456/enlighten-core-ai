import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getLeaderboard } from "@/lib/quiz.functions";
import { motion } from "motion/react";
import { Trophy, Flame, Zap, Loader2, Medal } from "lucide-react";


export const Route = createFileRoute("/_authenticated/leaderboard")({
  head: () => ({
    meta: [
      { title: "Leaderboard — EduNova AI" },
      { name: "description", content: "See the top learners on EduNova AI." },
    ],
  }),
  component: LeaderboardPage,
});

interface Row {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  best_score_pct: number;
  attempts_count: number;
  total_xp: number;
  streak: number;
}

function LeaderboardPage() {
  const getLeaderboardFn = useServerFn(getLeaderboard);
  const { data, isLoading } = useQuery({
    queryKey: ["leaderboard"],
    queryFn: async () => {
      const rows = await getLeaderboardFn({ data: { limit: 50 } });
      return rows as unknown as Row[];
    },
  });


  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <motion.header
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 text-center"
      >
        <div className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-gradient-nova glow-nova">
          <Trophy className="h-7 w-7 text-nova-foreground" />
        </div>
        <h1 className="font-display text-4xl font-bold">Leaderboard</h1>
        <p className="mt-2 text-muted-foreground">Top learners by XP earned across all quizzes.</p>
      </motion.header>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-nova" />
        </div>
      ) : !data || data.length === 0 ? (
        <div className="glass rounded-2xl p-10 text-center text-sm text-muted-foreground">
          No results yet — complete a quiz to appear on the leaderboard.
          <div className="mt-4">
            <Link
              to="/courses"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-5 py-2.5 text-sm font-semibold text-nova-foreground glow-nova"
            >
              Browse courses
            </Link>
          </div>
        </div>
      ) : (
        <div className="glass-strong overflow-hidden rounded-2xl">
          {data.map((row, i) => {
            const rank = i + 1;
            const medal =
              rank === 1
                ? "text-amber-400"
                : rank === 2
                  ? "text-slate-300"
                  : rank === 3
                    ? "text-amber-700"
                    : "text-muted-foreground";
            return (
              <div
                key={row.user_id}
                className="flex items-center gap-4 border-b border-border/50 px-5 py-3 last:border-b-0 hover:bg-white/[0.03]"
              >
                <div className={`w-8 text-center font-display text-lg font-bold ${medal}`}>
                  {rank <= 3 ? <Medal className="mx-auto h-5 w-5" /> : rank}
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-nova text-sm font-semibold text-nova-foreground">
                  {row.avatar_url ? (
                    <img
                      src={row.avatar_url}
                      alt=""
                      className="h-full w-full rounded-full object-cover"
                    />
                  ) : (
                    (row.display_name ?? "?").slice(0, 1).toUpperCase()
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="truncate font-medium">{row.display_name}</div>
                  <div className="text-xs text-muted-foreground">
                    {row.attempts_count} {row.attempts_count === 1 ? "attempt" : "attempts"} · best{" "}
                    {Math.round(row.best_score_pct)}%
                  </div>
                </div>
                <div className="flex items-center gap-4 text-sm">
                  {row.streak > 0 && (
                    <span className="inline-flex items-center gap-1 text-orange-400">
                      <Flame className="h-3.5 w-3.5" />
                      {row.streak}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 font-display font-semibold text-nova">
                    <Zap className="h-3.5 w-3.5" />
                    {row.total_xp}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
