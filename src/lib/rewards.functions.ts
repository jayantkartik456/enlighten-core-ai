import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Award +10 XP for completing a lesson. Idempotent per (user, lesson).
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

    const { data: prof } = await supabaseAdmin
      .from("profiles")
      .select("xp")
      .eq("id", userId)
      .maybeSingle();
    await supabaseAdmin
      .from("profiles")
      .update({ xp: (prof?.xp ?? 0) + 10, updated_at: new Date().toISOString() })
      .eq("id", userId);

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

    return { alreadyCompleted: false, xpAwarded: 10 };
  });

// Award +25 XP and +10 coins for a completed 25-minute focus session.
// Rate-limited to at most one award per 24 minutes per user.
const focusAwardCache = new Map<string, number>();

export const awardFocusSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context;
    const now = Date.now();
    const last = focusAwardCache.get(userId) ?? 0;
    if (now - last < 24 * 60 * 1000) {
      return { awarded: false };
    }
    focusAwardCache.set(userId, now);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: prof } = await supabaseAdmin
      .from("profiles")
      .select("xp, coins")
      .eq("id", userId)
      .maybeSingle();
    await supabaseAdmin
      .from("profiles")
      .update({
        xp: (prof?.xp ?? 0) + 25,
        coins: (prof?.coins ?? 0) + 10,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);
    return { awarded: true, xp: 25, coins: 10 };
  });
