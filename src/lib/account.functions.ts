import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Permanently deletes the signed-in learner's account and their data.
 *
 * Most tables cascade from `auth.users`, and a few nullable references are set
 * to NULL. Schools have no FK to auth.users, so any school the learner owns is
 * removed explicitly (with its school-scoped library items) before the auth
 * user is deleted, leaving no orphaned rows behind.
 */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: ownedSchools, error: schoolsErr } = await supabaseAdmin
      .from("schools")
      .select("id")
      .eq("owner_id", userId);
    if (schoolsErr) throw new Error(schoolsErr.message);

    const schoolIds = (ownedSchools ?? []).map((s) => s.id);
    if (schoolIds.length) {
      const { error: libErr } = await supabaseAdmin
        .from("library_items")
        .delete()
        .in("school_id", schoolIds);
      if (libErr) throw new Error(libErr.message);

      const { error: schoolDelErr } = await supabaseAdmin.from("schools").delete().in("id", schoolIds);
      if (schoolDelErr) throw new Error(schoolDelErr.message);
    }

    const { error: deleteErr } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (deleteErr) throw new Error(deleteErr.message);

    return { deleted: true as const };
  });
