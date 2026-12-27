import { useEffect, useRef, useState } from "react";
import { Play, Pause, RotateCcw, Timer } from "lucide-react";

import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { awardFocusSession } from "@/lib/rewards.functions";


const STORAGE_KEY = "edunova.studytimer.v1";

type Persisted = {
  todaySeconds: number;
  date: string; // YYYY-MM-DD
  weeklyGoalMinutes: number;
  weekSeconds: number;
  weekStart: string; // YYYY-MM-DD (Monday)
};

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}
function mondayStr() {
  const d = new Date();
  const day = d.getDay() || 7;
  if (day !== 1) d.setDate(d.getDate() - (day - 1));
  return d.toISOString().slice(0, 10);
}
function load(): Persisted {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Persisted;
      if (p.date !== todayStr()) {
        p.todaySeconds = 0;
        p.date = todayStr();
      }
      if (p.weekStart !== mondayStr()) {
        p.weekSeconds = 0;
        p.weekStart = mondayStr();
      }
      return p;
    }
  } catch {
    /* ignore */
  }
  return {
    todaySeconds: 0,
    date: todayStr(),
    weeklyGoalMinutes: 300,
    weekSeconds: 0,
    weekStart: mondayStr(),
  };
}
function save(p: Persisted) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}
function fmt(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export function StudyTimer({ userId }: { userId: string | null }) {
  const [running, setRunning] = useState(false);
  const [session, setSession] = useState(0);
  const [state, setState] = useState<Persisted>(() => load());
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const claimed = useRef(false);

  useEffect(() => {
    if (running) {
      tick.current = setInterval(() => {
        setSession((s) => s + 1);
        setState((p) => {
          const next = { ...p, todaySeconds: p.todaySeconds + 1, weekSeconds: p.weekSeconds + 1 };
          save(next);
          return next;
        });
      }, 1000);
    } else if (tick.current) {
      clearInterval(tick.current);
      tick.current = null;
    }
    return () => {
      if (tick.current) clearInterval(tick.current);
    };
  }, [running]);

  const awardFocusSessionFn = useServerFn(awardFocusSession);
  // Award 25 XP + 10 coins every 25 minutes of focus in a single session
  useEffect(() => {
    if (session > 0 && session % 1500 === 0 && userId && !claimed.current) {
      claimed.current = true;
      (async () => {
        try {
          // The local timer just ticked 1,500 focused seconds; report that
          // verified 25-minute window for server-side validation.
          const endedAt = new Date();
          const startedAt = new Date(endedAt.getTime() - 1500 * 1000);
          const res = await awardFocusSessionFn({
            data: { startedAt: startedAt.toISOString(), endedAt: endedAt.toISOString() },
          });
          if (res.awarded) toast.success("+25 XP · +10 coins — 25 min focus streak!");
        } catch (e) {
          console.error(e);
        } finally {
          setTimeout(() => (claimed.current = false), 5000);
        }
      })();
    }
  }, [session, userId, awardFocusSessionFn]);


  const goalSec = state.weeklyGoalMinutes * 60;
  const goalPct = Math.min(100, Math.round((state.weekSeconds / Math.max(goalSec, 1)) * 100));

  function setGoal(minutes: number) {
    const next = { ...state, weeklyGoalMinutes: minutes };
    setState(next);
    save(next);
  }

  return (
    <div className="glass shadow-card rounded-3xl p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-nova text-white shadow-glow">
            <Timer className="h-4 w-4" />
          </div>
          <div>
            <div className="font-display text-sm font-semibold">Focus Timer</div>
            <div className="text-xs text-muted-foreground">Earn XP every 25 min</div>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold ${
            running ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${running ? "bg-success animate-pulse" : "bg-muted-foreground"}`}
          />
          {running ? "Focusing" : "Paused"}
        </span>
      </div>

      <div className="my-6 text-center">
        <div className="font-display text-5xl font-bold tabular-nums text-primary">
          {fmt(session)}
        </div>
        <div className="mt-1 text-xs text-muted-foreground">This session</div>
      </div>

      <div className="flex justify-center gap-2">
        <button
          onClick={() => setRunning((r) => !r)}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-6 py-2.5 text-sm font-semibold text-white shadow-glow transition hover:scale-105"
        >
          {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {running ? "Pause" : "Start"}
        </button>
        <button
          onClick={() => {
            setRunning(false);
            setSession(0);
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-medium hover:bg-secondary"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-xl bg-secondary/60 p-3">
          <div className="text-lg font-bold tabular-nums">{fmt(state.todaySeconds)}</div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Today</div>
        </div>
        <div className="rounded-xl bg-secondary/60 p-3">
          <div className="text-lg font-bold tabular-nums">{fmt(state.weekSeconds)}</div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">This week</div>
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-semibold">Weekly goal</span>
          <span className="text-muted-foreground">{goalPct}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all"
            style={{ width: `${goalPct}%` }}
          />
        </div>
        <div className="mt-2 flex gap-1.5">
          {[60, 180, 300, 600].map((m) => (
            <button
              key={m}
              onClick={() => setGoal(m)}
              className={`flex-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                state.weeklyGoalMinutes === m
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-muted-foreground hover:bg-hover"
              }`}
            >
              {m < 60 ? `${m}m` : `${m / 60}h`}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
