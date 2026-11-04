import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Purges custom courses trashed more than 30 days ago using the
 * service-role-only `purge_expired_courses` database function. Called when a
 * signed-in user opens their courses list or the Settings trash section, so
 * the 30-day cleanup runs without any external scheduler.
 */
export const purgeExpiredCourses = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("purge_expired_courses");
    if (error) throw new Error(error.message);
    return { purged: typeof data === "number" ? data : 0 };
  });

/**
 * Permanently deletes one of the caller's own trashed courses plus every
 * lesson, quiz, enrollment and progress row that points at it.
 */
export const deleteCourseForever = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { courseId: string }) => {
    if (!data?.courseId) throw new Error("courseId required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: course } = await supabaseAdmin
      .from("courses")
      .select("id")
      .eq("id", data.courseId)
      .eq("created_by", userId)
      .maybeSingle();
    if (!course) throw new Error("Course not found in your trash");

    const { data: quizIds } = await supabaseAdmin
      .from("quizzes")
      .select("id")
      .eq("course_id", course.id);
    const quizIdList = (quizIds ?? []).map((q) => q.id);

    const steps: Array<PromiseLike<{ error: { message: string } | null }>> = [];
    if (quizIdList.length) {
      steps.push(
        supabaseAdmin.from("quiz_attempts").delete().in("quiz_id", quizIdList),
        supabaseAdmin.from("quiz_questions").delete().in("quiz_id", quizIdList),
      );
    }
    steps.push(
      supabaseAdmin.from("quizzes").delete().eq("course_id", course.id),
      supabaseAdmin.from("enrollments").delete().eq("course_id", course.id),
      supabaseAdmin.from("classroom_assignments").delete().eq("course_id", course.id),
      supabaseAdmin.from("mind_maps").delete().eq("course_id", course.id),
      supabaseAdmin.from("revision_notes").delete().eq("course_id", course.id),
      supabaseAdmin.from("flashcard_decks").delete().eq("course_id", course.id),
      supabaseAdmin.from("lesson_progress").delete().in(
        "lesson_id",
        (await supabaseAdmin.from("lessons").select("id").eq("course_id", course.id)).data?.map((l) => l.id) ?? [],
      ),
      supabaseAdmin.from("lessons").delete().eq("course_id", course.id),
      supabaseAdmin.from("courses").delete().eq("id", course.id).eq("created_by", userId),
    );
    for (const step of steps) {
      const { error } = await step;
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });
