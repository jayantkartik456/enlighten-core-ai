import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { PlayerCosmetics } from "@/lib/player-cosmetics";
import { EMPTY_COSMETICS } from "@/lib/player-cosmetics";

export type ClassroomParticipant = {
  id: string;
  user_id: string;
  role: string;
  approved: boolean;
  house: string | null;
  class_xp: number;
  display_name: string;
  photo_url: string | null;
  xp: number;
  cosmetics: PlayerCosmetics;
};

/**
 * Returns the roster (approved and pending) plus equipped cosmetics for a
 * classroom. Profile rows are only readable by their owner under RLS, so the
 * server verifies the caller belongs to the classroom before resolving the
 * members' public display names and looks with the admin client.
 */
export const getClassroomParticipants = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { classroomId: string }) => {
    if (!data?.classroomId) throw new Error("classroomId required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { loadPlayerProfiles } = await import("@/lib/player-cosmetics.server");

    const { data: classroom } = await supabaseAdmin
      .from("classrooms")
      .select("id, owner_id")
      .eq("id", data.classroomId)
      .maybeSingle();
    if (!classroom) throw new Error("Classroom not found");

    const { data: members } = await supabaseAdmin
      .from("classroom_members")
      .select("id, user_id, role, approved, house, class_xp, joined_at")
      .eq("classroom_id", data.classroomId)
      .order("joined_at");
    const rows = members ?? [];

    const isOwner = classroom.owner_id === userId;
    const myMembership = rows.find((m) => m.user_id === userId);
    if (!isOwner && !myMembership) throw new Error("You are not a member of this classroom");

    const userIds = rows.map((m) => m.user_id);
    if (!userIds.includes(classroom.owner_id)) userIds.push(classroom.owner_id);
    const resolved = await loadPlayerProfiles(supabaseAdmin as never, userIds);

    const participants: ClassroomParticipant[] = [];
    let ownerIncluded = false;
    for (const m of rows) {
      if (m.user_id === classroom.owner_id) ownerIncluded = true;
      const player = resolved.get(m.user_id);
      participants.push({
        id: m.id,
        user_id: m.user_id,
        role: m.user_id === classroom.owner_id ? "teacher" : m.role,
        approved: m.user_id === classroom.owner_id ? true : m.approved,
        house: m.house ?? null,
        class_xp: m.class_xp ?? 0,
        display_name: player?.displayName ?? "Learner",
        photo_url: player?.photoUrl ?? null,
        xp: player?.xp ?? 0,
        cosmetics: player?.cosmetics ?? EMPTY_COSMETICS,
      });
    }
    if (!ownerIncluded) {
      const owner = resolved.get(classroom.owner_id);
      participants.unshift({
        id: `owner:${classroom.owner_id}`,
        user_id: classroom.owner_id,
        role: "teacher",
        approved: true,
        house: null,
        class_xp: 0,
        display_name: owner?.displayName ?? "Teacher",
        photo_url: owner?.photoUrl ?? null,
        xp: owner?.xp ?? 0,
        cosmetics: owner?.cosmetics ?? EMPTY_COSMETICS,
      });
    }

    return { classroom, participants };
  });
