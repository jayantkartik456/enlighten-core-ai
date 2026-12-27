import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { motion } from "motion/react";
import { toast } from "sonner";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Clock,
  Coffee,
  Loader2,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { generateDailyTimetable } from "@/lib/study-planner.server";

export const Route = createFileRoute("/_authenticated/study-planner")({
  head: () => ({
    meta: [
      { title: "Study Planner — EduNova AI" },
      {
        name: "description",
        content: "Your personalized daily study timetable with lessons and breaks.",
      },
      { property: "og:title", content: "Study Planner — EduNova AI" },
      { property: "og:description", content: "Personalized study timetable" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: StudyPlanner,
});

function StudyPlanner() {
  const qc = useQueryClient();
  const fetchTimetable = useServerFn(generateDailyTimetable);
  const [busy, setBusy] = useState(false);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["daily-timetable"],
    queryFn: () => fetchTimetable({ data: undefined as never }),
    staleTime: 60_000,
    retry: false,
  });

  const regenerate = async () => {
    setBusy(true);
    try {
      await qc.invalidateQueries({ queryKey: ["daily-timetable"] });
      await qc.refetchQueries({ queryKey: ["daily-timetable"] });
      toast.success("Timetable refreshed");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not refresh the timetable");
    } finally {
      setBusy(false);
    }
  };

  const timetable = data?.dailyTimetable;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 md:px-6">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-nova p-6 text-white shadow-glow">
        <div className="landing-grid" aria-hidden="true" />
        <motion.div
          className="relative"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest opacity-80">
                <Sparkles className="h-4 w-4" /> AI study planner
              </p>
              <h1 className="mt-2 font-display text-2xl font-bold md:text-3xl">
                Today&apos;s study timetable
              </h1>
              <p className="mt-1 max-w-xl text-sm text-white/85">
                Your unfinished lessons, in course order, with breaks between them —
                laid out in today&apos;s 16:00–19:30 study block.
              </p>
            </div>
            <Button
              variant="secondary"
              className="shrink-0 rounded-2xl"
              disabled={busy || isLoading}
              onClick={regenerate}
            >
              {busy ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 h-4 w-4" />
              )}
              Regenerate
            </Button>
          </div>

          {timetable && (
            <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
                <CalendarDays className="h-3.5 w-3.5" />
                {new Date(`${timetable.date}T00:00:00`).toLocaleDateString(undefined, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
                <BookOpen className="h-3.5 w-3.5" />
                {timetable.scheduledCount} lessons · {timetable.totalLessonMinutes} min
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
                <Coffee className="h-3.5 w-3.5" />
                {timetable.totalBreakMinutes} min breaks
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
                <Clock className="h-3.5 w-3.5" />
                {timetable.summary}
              </span>
            </div>
          )}
        </motion.div>
      </div>

      <div className="mt-6 space-y-3" aria-live="polite">
        {isLoading ? (
          <Card className="flex items-center gap-3 rounded-2xl p-5 shadow-card">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <span className="text-sm text-muted-foreground">
              Building your timetable from your enrolled courses…
            </span>
          </Card>
        ) : isError ? (
          <Card className="rounded-2xl p-5 shadow-card">
            <p className="font-semibold">Couldn&apos;t build today&apos;s timetable</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {error instanceof Error ? error.message : "Something went wrong. Try again."}
            </p>
            <Button className="mt-4 rounded-2xl" onClick={regenerate} disabled={busy}>
              Try again
            </Button>
          </Card>
        ) : !timetable || timetable.slots.length === 0 ? (
          <Card className="rounded-2xl p-6 text-center shadow-card">
            <p className="font-display text-lg font-bold">
              {timetable?.summary ?? "No timetable yet"}
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              Enroll in a course and your unfinished lessons will appear here as a
              timed daily plan with breaks.
            </p>
            <Link
              to="/courses"
              className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-gradient-nova px-5 py-3 text-sm font-semibold text-nova-foreground shadow-glow transition-transform hover:scale-[1.03] active:scale-[0.98]"
            >
              Browse courses <ArrowRight className="h-4 w-4" />
            </Link>
          </Card>
        ) : (
          timetable.slots.map((slot, i) => {
            const isLesson = slot.kind === "lesson";
            const isBreak = slot.kind === "break";
            const inner = (
              <>
                <div className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 font-semibold">
                      {isLesson ? (
                        <BookOpen className="h-4 w-4 shrink-0 text-primary" />
                      ) : isBreak ? (
                        <Coffee className="h-4 w-4 shrink-0 text-success" />
                      ) : (
                        <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
                      )}
                      <span className="truncate">{slot.label}</span>
                    </span>
                    {isLesson && slot.courseTitle && (
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {slot.courseTitle}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-right text-xs font-medium tabular-nums text-muted-foreground">
                    {slot.start} – {slot.end}
                    <span className="block">{slot.minutes} min</span>
                  </span>
                </div>
              </>
            );
            const className = `block rounded-2xl border-l-4 p-4 shadow-card transition-transform ${
              isLesson
                ? "border-primary bg-card hover:scale-[1.01]"
                : isBreak
                  ? "border-success bg-success/5"
                  : "border-muted bg-card/60"
            }`;
            return (
              <motion.div
                key={`${slot.kind}-${slot.start}-${i}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: i * 0.05, ease: "easeOut" }}
              >
                {isLesson && slot.courseSlug ? (
                  <Link
                    to="/courses/$slug"
                    params={{ slug: slot.courseSlug }}
                    className={className}
                  >
                    {inner}
                  </Link>
                ) : (
                  <Card className={className}>{inner}</Card>
                )}
              </motion.div>
            );
          })
        )}
      </div>

      {timetable && timetable.pendingCount > timetable.scheduledCount && (
        <p className="mt-4 text-center text-xs text-muted-foreground">
          {timetable.pendingCount - timetable.scheduledCount} more lesson
          {timetable.pendingCount - timetable.scheduledCount === 1 ? "" : "s"} roll
          over to tomorrow&apos;s block.
        </p>
      )}
    </div>
  );
}
