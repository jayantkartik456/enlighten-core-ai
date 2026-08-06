import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Stores (or refreshes) a Firebase Cloud Messaging device token for the signed-in user. */
export const registerPushToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { token: string; platform?: string; userAgent?: string }) => {
    if (!input?.token || input.token.length < 20) throw new Error("Invalid push token");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase.from("push_tokens").upsert(
      {
        user_id: userId,
        token: data.token,
        platform: data.platform ?? "web",
        user_agent: data.userAgent ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "token" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Removes a device token (sign-out or permission revoked). */
export const removePushToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { token: string }) => input)
  .handler(async ({ data, context }) => {
    await context.supabase.from("push_tokens").delete().eq("token", data.token);
    return { ok: true };
  });
