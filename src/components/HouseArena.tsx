import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { Flame, Loader2, Shield, Sparkles, Trophy, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { HOUSES } from "@/lib/curriculum";
import { sb } from "@/lib/lms";

const HOUSE_STYLES: Record<string, { ring: string; chip: string; emoji: string }> = {
  Aether: { ring: "from-sky-400 to-cyan-500", chip: "bg-sky-500/10 text-sky-500", emoji: "🌊" },
  Nova: { ring: "from-amber-400 to-orange-500", chip: "bg-amber-500/10 text-amber-600", emoji: "🔥" },
  Orion: { ring: "from-violet-400 to-fuchsia-500", chip: "bg-violet-500/10 text-violet-500", emoji: "⚡" },
  Vega: { ring: "from-emerald-400 to-teal-500", chip: "bg-emerald-500/10 text-emerald-500", emoji: "🌿" },
};

function houseStyle(house: string) {
  return HOUSE_STYLES[house] ?? { ring: "from-primary to-primary/60", chip: "bg-primary/10 text-primary", emoji: "🏅" };
}

function weekLabel() {
  const d = new Date();
  const day = (d.getDay() + 6) % 7;
  const monday = new Date(d);
  monday.setDate(d.getDate() - day);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const f = (x: Date) => x.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return `${f(monday)} – ${f(sunday)}`;
}

type Challenge = {
  id: string;
  code: string;
  title: string;
  description: string | null;
  metric: string;
  target: number;
  xp_reward: number;
  coin_reward: number;
};

export function HouseArena({ schoolId, isStaff }: { schoolId: string; isStaff: boolean }) {
  const qc = useQueryClient();
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const { data: challenges, isLoading } = useQuery({
    queryKey: ["house-challenges", schoolId],
    queryFn: async () => {
      const { data, error } = await sb.rpc("ensure_house_challenges", { _school_id: schoolId });
      if (error) throw error;
      return (data ?? []) as Challenge[];
    },
  });

  const { data: progress } = useQuery({
    queryKey: ["house-challenge-progress", schoolId],
    queryFn: async () => {
      const { data, error } = await sb.rpc("house_challenge_progress", { _school_id: schoolId });
      if (error) throw error;
      return (data ?? []) as Array<{ code: string; house: string; progress: number }>;
    },
  });

  const { data: standings } = useQuery({
    queryKey: ["house-standings", schoolId],
    queryFn: async () => {
      const { data, error } = await sb.rpc("get_house_standings", { _school_id: schoolId });
      if (error) throw error;
      return (data ?? []) as Array<{ house: string; points: number; members: number; week_points: number }>;
    },
  });

  const { data: achievements } = useQuery({
    queryKey: ["school-achievements", schoolId],
    queryFn: async () => {
      const { data, error } = await sb
        .from("school_achievements")
        .select("*")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: names } = useQuery({
    queryKey: ["achievement-profiles", (achievements ?? []).map((a: any) => a.user_id).join(",")],
    enabled: !!achievements?.length,
    queryFn: async () => {
      const ids = [...new Set((achievements ?? []).map((a: any) => a.user_id).filter(Boolean))];
      if (!ids.length) return [];
      const { data } = await supabase.from("profiles").select("id, display_name, avatar_url").in("id", ids as string[]);
      return data ?? [];
    },
  });

  const nameOf = (uid: string | null) =>
    (names ?? []).find((p: any) => p.id === uid)?.display_name ?? "Student";

  const leader = useMemo(
    () => (standings ?? []).slice().sort((a, b) => b.week_points - a.week_points)[0],
    [standings],
  );

  const progressFor = (code: string, house: string) =>
    Number((progress ?? []).find((p) => p.code === code && p.house === house)?.progress ?? 0);

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Standings */}
      <div className="glass rounded-2xl p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-semibold">
              <Shield className="h-5 w-5 text-primary" /> House standings
            </h3>
            <p className="text-sm text-muted-foreground">Week of {weekLabel()}</p>
          </div>
          {leader && leader.week_points > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              <Flame className="h-3.5 w-3.5" /> {leader.house} leads this week
            </div>
          )}
        </div>

        {!standings?.length ? (
          <p className="text-sm text-muted-foreground">
            Assign houses to classrooms or students to start the competition.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {standings.map((h, i) => {
              const st = houseStyle(h.house);
              const max = Math.max(1, ...standings.map((x) => x.points));
              return (
                <motion.div
                  key={h.house}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="rounded-2xl border p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${st.chip}`}>
                      {st.emoji} {h.house}
                    </span>
                    <span className="text-xs text-muted-foreground">#{i + 1}</span>
                  </div>
                  <div className="mt-3 text-2xl font-bold">{h.points}</div>
                  <div className="text-xs text-muted-foreground">
                    total points · +{h.week_points} this week · {h.members} students
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${st.ring}`}
                      style={{ width: `${Math.round((h.points / max) * 100)}%` }}
                    />
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Weekly challenges */}
      <div className="space-y-4">
        <h3 className="flex items-center gap-2 text-lg font-semibold">
          <Trophy className="h-5 w-5 text-primary" /> Weekly house challenges
        </h3>
        {(challenges ?? []).map((c) => {
          const rows = HOUSES.map((h) => ({ house: h as string, value: progressFor(c.code, h) }))
            .filter((r) => (standings ?? []).some((s) => s.house === r.house) || r.value > 0)
            .sort((a, b) => b.value - a.value);
          return (
            <div key={c.id} className="glass rounded-2xl p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h4 className="font-semibold">{c.title}</h4>
                  <p className="text-sm text-muted-foreground">{c.description}</p>
                </div>
                <div className="text-right text-xs text-muted-foreground">
                  <div className="font-semibold text-primary">+{c.xp_reward} XP · +{c.coin_reward} coins</div>
                  <div>
                    target {c.target}
                    {c.metric === "exam_avg" ? "%" : ""}
                  </div>
                </div>
              </div>
              <div className="mt-4 space-y-3">
                {!rows.length && <p className="text-sm text-muted-foreground">No house activity yet this week.</p>}
                {rows.map((r) => {
                  const st = houseStyle(r.house);
                  const pctDone = Math.min(100, Math.round((r.value / c.target) * 100));
                  return (
                    <div key={r.house}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-medium">
                          {st.emoji} {r.house}
                        </span>
                        <span className={pctDone >= 100 ? "font-semibold text-primary" : "text-muted-foreground"}>
                          {r.value}
                          {c.metric === "exam_avg" ? "%" : ""} / {c.target}
                          {pctDone >= 100 ? " · complete 🎉" : ""}
                        </span>
                      </div>
                      <Progress value={pctDone} className="h-2" />
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Award points */}
      {isStaff && userId && (
        <AwardPoints
          schoolId={schoolId}
          onDone={() => {
            qc.invalidateQueries({ queryKey: ["house-standings", schoolId] });
            qc.invalidateQueries({ queryKey: ["house-challenge-progress", schoolId] });
            qc.invalidateQueries({ queryKey: ["school-achievements", schoolId] });
          }}
        />
      )}

      {/* Achievement wall */}
      <div className="glass rounded-2xl p-6">
        <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <Sparkles className="h-5 w-5 text-primary" /> Achievement wall
        </h3>
        {!achievements?.length ? (
          <p className="text-sm text-muted-foreground">
            Achievements appear automatically when students score 90%+ on homework or exams.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {achievements.map((a: any, i: number) => {
              const st = houseStyle(a.house ?? "");
              return (
                <motion.div
                  key={a.id}
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: Math.min(i, 8) * 0.03 }}
                  className="rounded-2xl border p-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="text-2xl">{a.emoji ?? "🏅"}</div>
                    <div className="min-w-0">
                      <div className="truncate font-medium">{a.title}</div>
                      <div className="truncate text-xs text-muted-foreground">{nameOf(a.user_id)}</div>
                      {a.detail && <div className="mt-1 line-clamp-2 text-xs text-muted-foreground/80">{a.detail}</div>}
                      {a.house && (
                        <span className={`mt-2 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${st.chip}`}>
                          {st.emoji} {a.house}
                        </span>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function AwardPoints({ schoolId, onDone }: { schoolId: string; onDone: () => void }) {
  const [house, setHouse] = useState<string>(HOUSES[0]);
  const [points, setPoints] = useState("10");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <div className="glass rounded-2xl p-6">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <Plus className="h-4 w-4 text-primary" /> Award house points
      </h3>
      <div className="flex flex-wrap gap-2">
        <select
          value={house}
          onChange={(e) => setHouse(e.target.value)}
          className="rounded-lg border bg-background px-3 py-2 text-sm"
        >
          {HOUSES.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
        <Input
          type="number"
          min={1}
          value={points}
          onChange={(e) => setPoints(e.target.value)}
          className="w-24"
          aria-label="Points"
        />
        <Input
          placeholder="Reason (e.g. inter-house debate win)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="min-w-[220px] flex-1"
        />
        <Button
          disabled={busy || !reason.trim()}
          onClick={async () => {
            setBusy(true);
            const { error } = await sb.from("house_points").insert({
              school_id: schoolId,
              house,
              points: Math.max(1, Number(points) || 1),
              reason: reason.trim(),
            });
            setBusy(false);
            if (error) return toast.error(error.message);
            setReason("");
            toast.success(`${points} points to ${house}`);
            onDone();
          }}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Award"}
        </Button>
      </div>
    </div>
  );
}
