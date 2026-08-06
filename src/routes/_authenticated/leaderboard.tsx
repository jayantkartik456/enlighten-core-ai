import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { getLeaderboard } from "@/lib/quiz.functions";
import { motion } from "motion/react";
import { Trophy, Flame, Zap, Loader2, Medal, Shield, Building2 } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { sb } from "@/lib/lms";

export const Route = createFileRoute("/_authenticated/leaderboard")({
  head: () => ({
    meta: [
      { title: "Leaderboard — EduNova AI" },
      { name: "description", content: "Global, school-wide and house leaderboards on EduNova AI." },
      { property: "og:title", content: "Leaderboard — EduNova AI" },
      { property: "og:description", content: "Compare XP, streaks and house points across every classroom." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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

interface SchoolRow {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  house: string | null;
  class_xp: number;
  total_xp: number;
  streak: number;
  classrooms: number;
}

const HOUSE_CHIP: Record<string, string> = {
  Aether: "bg-sky-500/10 text-sky-500",
  Nova: "bg-amber-500/10 text-amber-600",
  Orion: "bg-violet-500/10 text-violet-500",
  Vega: "bg-emerald-500/10 text-emerald-500",
};

function Avatar({ name, url }: { name: string; url: string | null }) {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-nova text-sm font-semibold text-nova-foreground">
      {url ? (
        <img src={url} alt="" className="h-full w-full rounded-full object-cover" />
      ) : (
        (name ?? "?").slice(0, 1).toUpperCase()
      )}
    </div>
  );
}

function rankStyle(rank: number) {
  return rank === 1
    ? "text-amber-400"
    : rank === 2
      ? "text-slate-300"
      : rank === 3
        ? "text-amber-700"
        : "text-muted-foreground";
}

function LeaderboardPage() {
  const getLeaderboardFn = useServerFn(getLeaderboard);
  const [userId, setUserId] = useState<string | null>(null);
  const [schoolId, setSchoolId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const { data } = useQuery({
    queryKey: ["leaderboard"],
    queryFn: async () => (await getLeaderboardFn({ data: { limit: 50 } })) as unknown as Row[],
  });

  const { data: schools } = useQuery({
    queryKey: ["my-schools", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data: memberships } = await sb.from("school_members").select("school_id").eq("user_id", userId);
      const ids = (memberships ?? []).map((m: any) => m.school_id);
      if (!ids.length) return [];
      const { data: rows } = await sb.from("schools").select("id, name").in("id", ids);
      return (rows ?? []) as Array<{ id: string; name: string }>;
    },
  });

  useEffect(() => {
    if (!schoolId && schools?.length) setSchoolId(schools[0]!.id);
  }, [schools, schoolId]);

  const { data: schoolRows, isLoading: schoolLoading } = useQuery({
    queryKey: ["school-leaderboard", schoolId],
    enabled: !!schoolId,
    queryFn: async () => {
      const { data, error } = await sb.rpc("get_school_leaderboard", { _school_id: schoolId, _limit: 50 });
      if (error) throw error;
      return (data ?? []) as SchoolRow[];
    },
  });

  const { data: houseRows, isLoading: houseLoading } = useQuery({
    queryKey: ["leaderboard-houses", schoolId],
    enabled: !!schoolId,
    queryFn: async () => {
      const { data, error } = await sb.rpc("get_house_standings", { _school_id: schoolId });
      if (error) throw error;
      return (data ?? []) as Array<{ house: string; points: number; members: number; week_points: number }>;
    },
  });

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <motion.header initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-8 text-center">
        <div className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-gradient-nova glow-nova">
          <Trophy className="h-7 w-7 text-nova-foreground" />
        </div>
        <h1 className="font-display text-4xl font-bold">Leaderboard</h1>
        <p className="mt-2 text-muted-foreground">Global XP, school-wide rankings and live house standings.</p>
      </motion.header>

      <Tabs defaultValue="global">
        <TabsList className="mx-auto flex w-full max-w-md">
          <TabsTrigger value="global" className="flex-1">
            <Zap className="mr-1.5 h-4 w-4" />Global
          </TabsTrigger>
          <TabsTrigger value="school" className="flex-1">
            <Building2 className="mr-1.5 h-4 w-4" />School
          </TabsTrigger>
          <TabsTrigger value="houses" className="flex-1">
            <Shield className="mr-1.5 h-4 w-4" />Houses
          </TabsTrigger>
        </TabsList>

        {/* GLOBAL */}
        <TabsContent value="global" className="mt-6">
          {!data ? (
            <div className="flex justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-nova" />
            </div>
          ) : !data.length ? (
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
              {data.map((row, i) => (
                <div
                  key={row.user_id}
                  className="flex items-center gap-4 border-b border-border/50 px-5 py-3 last:border-b-0 hover:bg-white/[0.03]"
                >
                  <div className={`w-8 text-center font-display text-lg font-bold ${rankStyle(i + 1)}`}>
                    {i + 1 <= 3 ? <Medal className="mx-auto h-5 w-5" /> : i + 1}
                  </div>
                  <Avatar name={row.display_name} url={row.avatar_url} />
                  <div className="min-w-0 flex-1">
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
              ))}
            </div>
          )}
        </TabsContent>

        {/* SCHOOL */}
        <TabsContent value="school" className="mt-6 space-y-4">
          <SchoolPicker schools={schools ?? []} value={schoolId} onChange={setSchoolId} />
          {!schoolId ? (
            <div className="glass rounded-2xl p-10 text-center text-sm text-muted-foreground">
              Join or create a school to see classroom rankings.
              <div className="mt-4">
                <Link to="/school" className="text-primary underline">
                  Go to School Mode
                </Link>
              </div>
            </div>
          ) : schoolLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-nova" />
            </div>
          ) : !schoolRows?.length ? (
            <div className="glass rounded-2xl p-10 text-center text-sm text-muted-foreground">
              No approved students in this school&apos;s classrooms yet.
            </div>
          ) : (
            <div className="glass-strong overflow-hidden rounded-2xl">
              {schoolRows.map((row, i) => (
                <div
                  key={row.user_id}
                  className="flex items-center gap-4 border-b border-border/50 px-5 py-3 last:border-b-0"
                >
                  <div className={`w-8 text-center font-display text-lg font-bold ${rankStyle(i + 1)}`}>
                    {i + 1 <= 3 ? <Medal className="mx-auto h-5 w-5" /> : i + 1}
                  </div>
                  <Avatar name={row.display_name} url={row.avatar_url} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{row.display_name}</div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {row.house && (
                        <span className={`rounded-full px-2 py-0.5 font-semibold ${HOUSE_CHIP[row.house] ?? "bg-primary/10 text-primary"}`}>
                          {row.house}
                        </span>
                      )}
                      <span>
                        {row.classrooms} {row.classrooms === 1 ? "class" : "classes"}
                      </span>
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
                      {row.class_xp}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* HOUSES */}
        <TabsContent value="houses" className="mt-6 space-y-4">
          <SchoolPicker schools={schools ?? []} value={schoolId} onChange={setSchoolId} />
          {!schoolId ? (
            <div className="glass rounded-2xl p-10 text-center text-sm text-muted-foreground">
              House standings appear once you belong to a school.
            </div>
          ) : houseLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-nova" />
            </div>
          ) : !houseRows?.length ? (
            <div className="glass rounded-2xl p-10 text-center text-sm text-muted-foreground">
              No houses assigned yet — set a house on classrooms to start the competition.
            </div>
          ) : (
            <div className="space-y-3">
              {houseRows.map((h, i) => {
                const max = Math.max(1, ...houseRows.map((x) => x.points));
                return (
                  <div key={h.house} className="glass rounded-2xl p-5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 text-center font-display text-lg font-bold ${rankStyle(i + 1)}`}>{i + 1}</div>
                        <span
                          className={`rounded-full px-3 py-1 text-sm font-semibold ${HOUSE_CHIP[h.house] ?? "bg-primary/10 text-primary"}`}
                        >
                          {h.house}
                        </span>
                        <span className="text-xs text-muted-foreground">{h.members} students</span>
                      </div>
                      <div className="text-right">
                        <div className="font-display text-xl font-bold">{h.points}</div>
                        <div className="text-xs text-muted-foreground">+{h.week_points} this week</div>
                      </div>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-gradient-nova" style={{ width: `${Math.round((h.points / max) * 100)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </main>
  );
}

function SchoolPicker({
  schools,
  value,
  onChange,
}: {
  schools: Array<{ id: string; name: string }>;
  value: string | null;
  onChange: (id: string) => void;
}) {
  if (schools.length < 2) return null;
  return (
    <select
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-lg border bg-background px-3 py-2 text-sm"
      aria-label="Select school"
    >
      {schools.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
        </option>
      ))}
    </select>
  );
}
