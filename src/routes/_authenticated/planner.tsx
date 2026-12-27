import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api-client";
import {
  CalendarDays,
  Sparkles,
  Loader2,
  Target,
  Clock,
  Trash2,
  RefreshCw,
  CheckCircle2,
  Circle,
  AlarmClock,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  saveStudyPlan,
  toggleStudyTask,
  rescheduleMissedTasks,
  deleteStudyPlan,
} from "@/lib/learning.functions";

export const Route = createFileRoute("/_authenticated/planner")({
  head: () => ({
    meta: [
      { title: "AI Study Planner — EduNova AI" },
      {
        name: "description",
        content:
          "Generate an adaptive daily study schedule, track exam countdowns, and auto-reschedule anything you miss.",
      },
      { property: "og:title", content: "AI Study Planner — EduNova AI" },
      {
        property: "og:description",
        content: "Adaptive daily study schedules with exam countdown and automatic catch-up.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Planner,
});

const DAYS = [
  { i: 1, l: "Mon" },
  { i: 2, l: "Tue" },
  { i: 3, l: "Wed" },
  { i: 4, l: "Thu" },
  { i: 5, l: "Fri" },
  { i: 6, l: "Sat" },
  { i: 0, l: "Sun" },
];

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function buildDates(studyDays: number[], examDate: string | null, weeks: number) {
  const out: string[] = [];
  const cursor = new Date(todayISO() + "T00:00:00Z");
  const end = examDate ? new Date(examDate + "T00:00:00Z") : null;
  const maxDays = end
    ? Math.min(90, Math.max(1, Math.round((end.getTime() - cursor.getTime()) / 86400000) + 1))
    : weeks * 7;
  for (let i = 0; i < maxDays; i++) {
    if (studyDays.includes(cursor.getUTCDay())) out.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}

function Planner() {
  const qc = useQueryClient();
  const [subject, setSubject] = useState("");
  const [goal, setGoal] = useState("");
  const [examDate, setExamDate] = useState("");
  const [dailyMinutes, setDailyMinutes] = useState(60);
  const [studyDays, setStudyDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [weeks, setWeeks] = useState(4);
  const [generating, setGenerating] = useState(false);

  const { data: plan, isLoading } = useQuery({
    queryKey: ["active-plan"],
    queryFn: async () => {
      const { data } = await supabase
        .from("study_plans")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data;
    },
  });

  const { data: tasks } = useQuery({
    queryKey: ["plan-tasks", plan?.id],
    enabled: !!plan?.id,
    queryFn: async () => {
      const { data } = await supabase
        .from("study_tasks")
        .select("*")
        .eq("plan_id", plan!.id)
        .order("scheduled_date", { ascending: true })
        .order("sort_order", { ascending: true });
      return data ?? [];
    },
  });

  const grouped = useMemo(() => {
    const map = new Map<string, NonNullable<typeof tasks>>();
    for (const t of tasks ?? []) {
      const arr = map.get(t.scheduled_date) ?? [];
      arr.push(t);
      map.set(t.scheduled_date, arr);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [tasks]);

  const stats = useMemo(() => {
    const all = tasks ?? [];
    const done = all.filter((t) => t.completed_at).length;
    const missed = all.filter((t) => !t.completed_at && t.scheduled_date < todayISO()).length;
    return { total: all.length, done, missed, pct: all.length ? Math.round((done / all.length) * 100) : 0 };
  }, [tasks]);

  const daysToExam = plan?.exam_date
    ? Math.ceil(
        (new Date(plan.exam_date + "T00:00:00Z").getTime() -
          new Date(todayISO() + "T00:00:00Z").getTime()) /
          86400000,
      )
    : null;

  const generate = async () => {
    if (!subject.trim()) {
      toast.error("What are you studying?");
      return;
    }
    const dates = buildDates(studyDays, examDate || null, weeks);
    if (dates.length === 0) {
      toast.error("Pick at least one study day inside your range");
      return;
    }
    setGenerating(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const res = await apiFetch("/api/study-plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(sess.session ? { Authorization: `Bearer ${sess.session.access_token}` } : {}),
        },
        body: JSON.stringify({
          subject,
          goal,
          examDate: examDate || null,
          dailyMinutes,
          dates,
        }),
      });
      if (!res.ok) throw new Error(await res.text().catch(() => "AI failed"));
      const payload = (await res.json()) as {
        title: string;
        tasks: Array<{ date: string; title: string; topic?: string; detail?: string; minutes?: number }>;
      };
      const valid = (payload.tasks ?? []).filter((t) => dates.includes(t.date) && t.title);
      if (valid.length === 0) throw new Error("AI returned no usable tasks — try again");

      await saveStudyPlan({
        data: {
          title: payload.title || `${subject} plan`,
          subject,
          goal,
          examDate: examDate || null,
          dailyMinutes,
          studyDays,
          tasks: valid,
        },
      });
      await qc.invalidateQueries({ queryKey: ["active-plan"] });
      await qc.invalidateQueries({ queryKey: ["plan-tasks"] });
      toast.success(`Plan created — ${valid.length} sessions scheduled`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not build plan");
    } finally {
      setGenerating(false);
    }
  };

  const toggle = async (taskId: string, done: boolean) => {
    try {
      const r = await toggleStudyTask({ data: { taskId, done } });
      await qc.invalidateQueries({ queryKey: ["plan-tasks", plan?.id] });
      if (r.xpAwarded) toast.success(`+${r.xpAwarded} XP`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update task");
    }
  };

  const catchUp = async () => {
    if (!plan?.id) return;
    try {
      const r = await rescheduleMissedTasks({ data: { planId: plan.id } });
      await qc.invalidateQueries({ queryKey: ["plan-tasks", plan.id] });
      toast.success(r.moved ? `Rescheduled ${r.moved} missed session(s)` : "Nothing to catch up on");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not reschedule");
    }
  };

  const remove = async () => {
    if (!plan?.id) return;
    try {
      await deleteStudyPlan({ data: { planId: plan.id } });
      await qc.invalidateQueries({ queryKey: ["active-plan"] });
      toast.success("Plan deleted");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete plan");
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header className="mb-8 flex flex-wrap items-center gap-4">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-nova glow-nova">
          <CalendarDays className="h-6 w-6 text-nova-foreground" />
        </div>
        <div className="flex-1">
          <h1 className="font-display text-3xl font-bold">AI Study Planner</h1>
          <p className="text-sm text-muted-foreground">
            An adaptive schedule that rebuilds itself when life gets in the way.
          </p>
        </div>
      </header>

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading your plan…
        </div>
      ) : plan ? (
        <div className="space-y-6">
          <section className="glass rounded-3xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold">{plan.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {plan.subject}
                  {plan.goal ? ` · ${plan.goal}` : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={catchUp}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border/60 px-3 py-2 text-xs font-semibold hover:bg-hover"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Catch up
                </button>
                <button
                  onClick={remove}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border/60 px-3 py-2 text-xs font-semibold text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-4">
              {daysToExam !== null && (
                <div className="rounded-2xl bg-gradient-nova p-4 text-nova-foreground">
                  <AlarmClock className="h-4 w-4 opacity-80" />
                  <div className="mt-1 font-display text-2xl font-bold">
                    {daysToExam >= 0 ? daysToExam : 0}
                  </div>
                  <div className="text-[11px] uppercase tracking-wider opacity-90">
                    days to exam
                  </div>
                </div>
              )}
              <div className="rounded-2xl border border-border/60 p-4">
                <Target className="h-4 w-4 text-muted-foreground" />
                <div className="mt-1 font-display text-2xl font-bold">{stats.pct}%</div>
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  complete
                </div>
              </div>
              <div className="rounded-2xl border border-border/60 p-4">
                <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
                <div className="mt-1 font-display text-2xl font-bold">
                  {stats.done}/{stats.total}
                </div>
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  sessions done
                </div>
              </div>
              <div className="rounded-2xl border border-border/60 p-4">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <div className="mt-1 font-display text-2xl font-bold">{stats.missed}</div>
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  missed
                </div>
              </div>
            </div>

            {stats.missed > 0 && (
              <p className="mt-4 rounded-xl bg-destructive/10 px-4 py-3 text-xs text-destructive">
                You have {stats.missed} missed session(s). Hit <strong>Catch up</strong> and they'll
                be redistributed across your upcoming study days.
              </p>
            )}
          </section>

          <section className="space-y-4">
            {grouped.map(([date, dayTasks]) => {
              const isToday = date === todayISO();
              const isPast = date < todayISO();
              const mins = dayTasks.reduce((s, t) => s + t.estimated_minutes, 0);
              return (
                <div
                  key={date}
                  className={`rounded-2xl border p-4 ${
                    isToday ? "border-primary/50 bg-primary/5" : "border-border/60"
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">
                        {new Date(date + "T00:00:00Z").toLocaleDateString(undefined, {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                          timeZone: "UTC",
                        })}
                      </span>
                      {isToday && (
                        <span className="rounded-full bg-gradient-nova px-2 py-0.5 text-[10px] font-bold uppercase text-nova-foreground">
                          Today
                        </span>
                      )}
                      {isPast && dayTasks.some((t) => !t.completed_at) && (
                        <span className="rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-bold uppercase text-destructive">
                          Missed
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground">{mins} min</span>
                  </div>
                  <ul className="space-y-2">
                    {dayTasks.map((t) => (
                      <li key={t.id}>
                        <button
                          onClick={() => toggle(t.id, !t.completed_at)}
                          className="flex w-full items-start gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-hover"
                        >
                          {t.completed_at ? (
                            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                          ) : (
                            <Circle className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                          )}
                          <span className="min-w-0 flex-1">
                            <span
                              className={`block text-sm font-semibold ${
                                t.completed_at ? "text-muted-foreground line-through" : ""
                              }`}
                            >
                              {t.title}
                            </span>
                            {t.detail && (
                              <span className="mt-0.5 block text-xs text-muted-foreground">
                                {t.detail}
                              </span>
                            )}
                            <span className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                              {t.topic && (
                                <span className="rounded-full bg-secondary px-2 py-0.5">{t.topic}</span>
                              )}
                              <span>{t.estimated_minutes} min</span>
                              {t.rescheduled_count > 0 && (
                                <span className="text-accent">
                                  moved {t.rescheduled_count}×
                                </span>
                              )}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </section>
        </div>
      ) : (
        <section className="glass rounded-3xl p-6">
          <h2 className="font-display text-xl font-bold">Build your plan</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="text-sm">
              <span className="font-semibold">What are you studying?</span>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Class 10 Physics — Motion & Electricity"
                className="mt-1.5 w-full rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
            </label>
            <label className="text-sm">
              <span className="font-semibold">Your goal</span>
              <input
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Score 90%+ in the final exam"
                className="mt-1.5 w-full rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
            </label>
            <label className="text-sm">
              <span className="font-semibold">Exam date (optional)</span>
              <input
                type="date"
                value={examDate}
                min={todayISO()}
                onChange={(e) => setExamDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
            </label>
            <label className="text-sm">
              <span className="font-semibold">Minutes per day: {dailyMinutes}</span>
              <input
                type="range"
                min={15}
                max={240}
                step={15}
                value={dailyMinutes}
                onChange={(e) => setDailyMinutes(Number(e.target.value))}
                className="mt-3 w-full accent-primary"
              />
            </label>
            {!examDate && (
              <label className="text-sm">
                <span className="font-semibold">Plan length: {weeks} week(s)</span>
                <input
                  type="range"
                  min={1}
                  max={12}
                  value={weeks}
                  onChange={(e) => setWeeks(Number(e.target.value))}
                  className="mt-3 w-full accent-primary"
                />
              </label>
            )}
            <div className="text-sm sm:col-span-2">
              <span className="font-semibold">Study days</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {DAYS.map((d) => {
                  const on = studyDays.includes(d.i);
                  return (
                    <button
                      key={d.i}
                      onClick={() =>
                        setStudyDays((s) =>
                          on ? s.filter((x) => x !== d.i) : [...s, d.i],
                        )
                      }
                      className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                        on
                          ? "bg-gradient-nova text-nova-foreground glow-nova"
                          : "border border-border/60 hover:bg-hover"
                      }`}
                    >
                      {d.l}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <button
            onClick={generate}
            disabled={generating}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-5 py-3 text-sm font-bold text-nova-foreground glow-nova transition disabled:opacity-50"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {generating ? "Building your schedule…" : "Generate my plan"}
          </button>
        </section>
      )}
    </main>
  );
}
