import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Record lesson completion, insert progress, then award through the
// gamification engine (30 XP, badge and challenge progress). Idempotent per lesson.
export const awardLessonComplete = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { lessonId: string; courseId: string }) => {
    if (!data?.lessonId || !data?.courseId) throw new Error("lessonId and courseId required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Insert progress row; if already present, do not award again.
    const { data: existing } = await supabaseAdmin
      .from("lesson_progress")
      .select("id")
      .eq("user_id", userId)
      .eq("lesson_id", data.lessonId)
      .maybeSingle();

    if (existing) {
      return { alreadyCompleted: true, xpAwarded: 0 };
    }

    const { error: insErr } = await supabaseAdmin
      .from("lesson_progress")
      .insert({ user_id: userId, lesson_id: data.lessonId });
    if (insErr) throw new Error(insErr.message);

    // Award through the gamification engine: 30 XP, first-lesson badge and challenge progress.
    const { awardAction } = await import("@/lib/gamify.server");
    const award = await awardAction(supabaseAdmin, userId, "lesson", { ref: data.lessonId });

    // Recompute course progress
    const { data: lessons } = await supabaseAdmin
      .from("lessons")
      .select("id")
      .eq("course_id", data.courseId);
    const total = lessons?.length ?? 0;
    if (total > 0) {
      const { count } = await supabaseAdmin
        .from("lesson_progress")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .in("lesson_id", (lessons ?? []).map((l) => l.id));
      const pct = Math.round(((count ?? 0) / total) * 100);
      await supabaseAdmin
        .from("enrollments")
        .update({ progress_percent: pct })
        .eq("user_id", userId)
        .eq("course_id", data.courseId);
    }

    return { alreadyCompleted: false, xpAwarded: award.xp };
  });

// Award +25 XP and +10 coins for a completed 25-minute focus session and
// progress the "study minutes" daily challenge. Rate-limited to at most one
// award per 24 minutes per user, tracked in the database (not app memory).
export const awardFocusSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: lastEvent } = await supabaseAdmin
      .from("reward_events")
      .select("created_at")
      .eq("user_id", userId)
      .eq("action", "focus_session")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const last = lastEvent?.created_at ? new Date(lastEvent.created_at).getTime() : 0;
    const now = Date.now();
    if (last && now - last < 24 * 60 * 1000) return { awarded: false };

    const { addCurrency, bumpMetric } = await import("@/lib/gamify.server");
    const { error } = await supabaseAdmin.from("reward_events").insert({
      user_id: userId,
      action: "focus_session",
      xp: 25,
      coins: 10,
      meta: { label: "25-minute focus session" },
    });
    if (error) return { awarded: false };
    await addCurrency(supabaseAdmin, userId, 25, 10);
    await bumpMetric(supabaseAdmin, userId, "study_minutes", 25);
    return { awarded: true, xp: 25, coins: 10 };
  });
