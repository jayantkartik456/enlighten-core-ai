/**
 * AI Study Planner — builds today's timetable from the learner's real
 * enrollments and unfinished lessons.
 *
 * Lessons are interleaved course-by-course (one lesson per course per
 * round, preserving each course's sort_order), then laid out sequentially
 * from the study-block start with short breaks between lessons and one
 * longer break mid-block. Only lessons that fit the block are scheduled;
 * the rest roll over to tomorrow.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type TimetableSlot = {
  label: string;
  start: string; // HH:MM
  end: string; // HH:MM
  minutes: number;
  kind: "lesson" | "break" | "free";
  lessonId?: string;
  courseId?: string;
  courseTitle?: string;
  courseSlug?: string;
};

export type DailyTimetable = {
  date: string;
  slots: TimetableSlot[];
  totalLessonMinutes: number;
  totalBreakMinutes: number;
  scheduledCount: number;
  pendingCount: number;
  summary: string;
};

type PendingLesson = {
  id: string;
  title: string;
  course_id: string;
  minutes: number;
};

// Study block: late-afternoon session after school.
const BLOCK_START_MIN = 16 * 60; // 16:00
const BLOCK_END_MIN = 19 * 60 + 30; // 19:30
const SHORT_BREAK_MIN = 10;
const LONG_BREAK_MIN = 20;
const DEFAULT_LESSON_MIN = 45;

function fmt(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function clampMinutes(value: number | null | undefined): number {
  if (!value || !Number.isFinite(value)) return DEFAULT_LESSON_MIN;
  return Math.min(90, Math.max(15, Math.round(value)));
}

/** Interleave lessons course-by-course, preserving per-course order. */
function interleave(byCourse: Map<string, PendingLesson[]>): PendingLesson[] {
  const queues = [...byCourse.values()].map((lessons) => [...lessons]);
  const out: PendingLesson[] = [];
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (const queue of queues) {
      const next = queue.shift();
      if (next) {
        out.push(next);
        progressed = true;
      }
    }
  }
  return out;
}

export const generateDailyTimetable = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ dailyTimetable: DailyTimetable }> => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const date = new Date().toISOString().slice(0, 10);

    const empty = (summary: string): { dailyTimetable: DailyTimetable } => ({
      dailyTimetable: {
        date,
        slots: [],
        totalLessonMinutes: 0,
        totalBreakMinutes: 0,
        scheduledCount: 0,
        pendingCount: 0,
        summary,
      },
    });

    // 1) Enrolled courses (real enrollments, not owned courses)
    const { data: enrollments, error: enrollError } = await supabaseAdmin
      .from("enrollments")
      .select("course_id, courses!inner(id, title, slug, deleted_at)")
      .eq("user_id", userId)
      .is("courses.deleted_at", null);
    if (enrollError) throw new Error(`Enrollments could not be loaded: ${enrollError.message}`);

    const courseIds = (enrollments ?? []).map((e) => e.course_id);
    if (courseIds.length === 0) {
      return empty("No courses enrolled yet — enroll in a course first.");
    }
    const courseById = new Map(
      (enrollments ?? []).map((e) => {
        const c = e.courses as unknown as { id: string; title: string; slug: string };
        return [c.id, c];
      }),
    );

    // 2) All lessons for those courses + which are already done
    const [{ data: lessons, error: lessonsError }, { data: done, error: doneError }] =
      await Promise.all([
        supabaseAdmin
          .from("lessons")
          .select("id, title, course_id, sort_order, duration_minutes")
          .in("course_id", courseIds)
          .order("course_id", { ascending: true })
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true }),
        supabaseAdmin.from("lesson_progress").select("lesson_id").eq("user_id", userId),
      ]);
    if (lessonsError) throw new Error(`Lessons could not be loaded: ${lessonsError.message}`);
    if (doneError) throw new Error(`Lesson progress could not be loaded: ${doneError.message}`);

    const doneSet = new Set((done ?? []).map((d) => d.lesson_id));
    const byCourse = new Map<string, PendingLesson[]>();
    for (const lesson of lessons ?? []) {
      if (doneSet.has(lesson.id)) continue;
      const list = byCourse.get(lesson.course_id) ?? [];
      list.push({
        id: lesson.id,
        title: lesson.title,
        course_id: lesson.course_id,
        minutes: clampMinutes(lesson.duration_minutes),
      });
      byCourse.set(lesson.course_id, list);
    }

    const pending = interleave(byCourse);
    if (pending.length === 0) {
      return empty("All caught up — every enrolled lesson is complete. 🎉");
    }

    // 3) Lay lessons out sequentially inside the study block
    const slots: TimetableSlot[] = [];
    let cursor = BLOCK_START_MIN;
    let scheduled = 0;

    for (const lesson of pending) {
      const breakBefore =
        scheduled === 0 ? 0 : scheduled === 2 ? LONG_BREAK_MIN : SHORT_BREAK_MIN;
      const start = cursor + (scheduled === 0 ? 0 : breakBefore);
      const end = start + lesson.minutes;
      if (end > BLOCK_END_MIN) break;

      if (scheduled > 0) {
        slots.push({
          label: breakBefore === LONG_BREAK_MIN ? "Long break" : "Short break",
          start: fmt(cursor),
          end: fmt(start),
          minutes: breakBefore,
          kind: "break",
        });
      }

      const course = courseById.get(lesson.course_id);
      slots.push({
        label: lesson.title,
        start: fmt(start),
        end: fmt(end),
        minutes: lesson.minutes,
        kind: "lesson",
        lessonId: lesson.id,
        courseId: lesson.course_id,
        courseTitle: course?.title,
        courseSlug: course?.slug,
      });
      cursor = end;
      scheduled += 1;
    }

    if (cursor < BLOCK_END_MIN) {
      slots.push({
        label: "Free time",
        start: fmt(cursor),
        end: fmt(BLOCK_END_MIN),
        minutes: BLOCK_END_MIN - cursor,
        kind: "free",
      });
    }

    const totalLessonMinutes = slots
      .filter((s) => s.kind === "lesson")
      .reduce((sum, s) => sum + s.minutes, 0);
    const totalBreakMinutes = slots
      .filter((s) => s.kind === "break")
      .reduce((sum, s) => sum + s.minutes, 0);
    const remaining = pending.length - scheduled;

    return {
      dailyTimetable: {
        date,
        slots,
        totalLessonMinutes,
        totalBreakMinutes,
        scheduledCount: scheduled,
        pendingCount: pending.length,
        summary:
          remaining > 0
            ? `${scheduled} lessons today · ${remaining} roll over to tomorrow`
            : `${scheduled} lessons today · all pending work fits today`,
      },
    };
  });
