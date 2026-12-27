import { createFileRoute } from "@tanstack/react-router";

const SUPABASE_URL = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? "";
const SUPABASE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "";

/**
 * Checks whether Google OAuth is enabled on the Supabase project.
 * `GET /auth/v1/authorize?provider=google` answers 302 -> accounts.google.com
 * when the provider is configured, and 400 "provider is not enabled" when not.
 */
export const Route = createFileRoute("/api/google-oauth")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!SUPABASE_URL || !SUPABASE_KEY) {
          return Response.json(
            { enabled: false, message: "Supabase is not configured on this server." },
            { status: 500 },
          );
        }

        const origin = new URL(request.url).origin;
        const redirectTo = `${origin}/dashboard`;
        const authorizeUrl = `${SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectTo)}`;

        try {
          const res = await fetch(authorizeUrl, {
            redirect: "manual",
            headers: { apikey: SUPABASE_KEY },
          });
          const location = res.headers.get("location") ?? "";
          const enabled =
            res.status >= 300 && res.status < 400 && location.includes("accounts.google.com");

          if (enabled) return Response.json({ enabled: true, url: authorizeUrl });

          return Response.json({
            enabled: false,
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
