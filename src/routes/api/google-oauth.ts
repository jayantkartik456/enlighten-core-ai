import { createFileRoute } from "@tanstack/react-router";

/**
 * Checks whether Google OAuth is enabled on the Supabase project.
 * `GET /auth/v1/authorize?provider=google` answers 302 -> accounts.google.com
 * when the provider is configured, and 400 "provider is not enabled" when not.
 *
 * Env vars are read inside the handler (not at module load): in dev the
 * route module can be evaluated before .env values are injected, which made
 * this check report "not configured" even with a valid project env.
 * The probe omits `redirect_to` — it only checks provider state, so the
 * caller's origin never influences the result.
 */
export const Route = createFileRoute("/api/google-oauth")({
  server: {
    handlers: {
      GET: async () => {
        const supabaseUrl = (
          process.env.SUPABASE_URL ??
          process.env.VITE_SUPABASE_URL ??
          ""
        ).replace(/\/$/, "");
        const supabaseKey =
          process.env.SUPABASE_PUBLISHABLE_KEY ??
          process.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
          "";
        if (!supabaseUrl || !supabaseKey) {
          return Response.json(
            { enabled: false, message: "Supabase is not configured on this server." },
            { status: 500 },
          );
        }

        const authorizeUrl = `${supabaseUrl}/auth/v1/authorize?provider=google`;

        try {
          const res = await fetch(authorizeUrl, {
            redirect: "manual",
            headers: { apikey: supabaseKey },
          });
          const location = res.headers.get("location") ?? "";
          const enabled =
            res.status >= 300 && res.status < 400 && location.includes("accounts.google.com");

          if (enabled) return Response.json({ enabled: true, url: authorizeUrl });

          return Response.json({
            enabled: false,
            upstreamStatus: res.status,
            message:
              "Google sign-in isn't configured yet. To enable it: Supabase Dashboard → Authentication → Providers → Google, then add your Google OAuth Client ID + Secret and allow your app URL as a redirect URL. Email & password sign-in works right now.",
          });
        } catch {
          return Response.json(
            { enabled: false, message: "Could not check Google sign-in configuration." },
            { status: 502 },
          );
        }
      },
    },
  },
});
