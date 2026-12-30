import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { LogoMark } from "@/components/LogoMark";
import { Loader2, Mail, Lock, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { property: "og:title", content: "Sign in — EduNova AI" },
      {
        property: "og:description",
        content: "Sign in or create your EduNova AI account to start learning.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Sign in — EduNova AI" },
      {
        name: "description",
        content: "Sign in or create your EduNova AI account to start learning.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  // Set when Supabase says the address still needs confirmation, either after
  // sign-up (no session returned) or when sign-in is blocked with
  // "Email not confirmed". Shows the resend panel instead of a raw toast.
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    // Surface an error if Supabase OAuth redirected back with a failure.
    const url = new URL(window.location.href);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const err =
      url.searchParams.get("error_description") ||
      hash.get("error_description") ||
      url.searchParams.get("error") ||
      hash.get("error");
    if (err) {
      toast.error(err.replace(/\+/g, " "));
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard" });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      if (s) navigate({ to: "/dashboard" });
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin + "/dashboard",
            data: { full_name: name },
          },
        });
        if (error) throw error;
        if (data.session) {
          toast.success("Welcome to EduNova AI!");
          navigate({ to: "/dashboard" });
        } else {
          // Email confirmation is on for this project: no session yet.
          setConfirmEmail(email);
          toast.success("Check your email to confirm your account, then sign in.");
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          if (/email not confirmed/i.test(error.message)) {
            setConfirmEmail(email);
            toast.error("This email isn’t confirmed yet — use the resend button below.");
            return;
          }
          throw error;
        }
        toast.success("Welcome back!");
        // Navigate explicitly instead of relying solely on the auth listener,
        // which can race the dashboard guard's initial session check.
        if (data.session) navigate({ to: "/dashboard" });
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const resendConfirmation = async () => {
    if (!confirmEmail) return;
    setResending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: confirmEmail,
        options: { emailRedirectTo: window.location.origin + "/dashboard" },
      });
      if (error) throw error;
      toast.success(`Confirmation email re-sent to ${confirmEmail}`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not resend the confirmation email");
    } finally {
      setResending(false);
    }
  };

  const google = async () => {
    setLoading(true);
    try {
      // Check whether Google OAuth is enabled on the Supabase project first,
      // so we show a clear message instead of a dead redirect.
      const check = await fetch("/api/google-oauth")
        .then((r) => r.json())
        .catch(() => null);
      if (!check?.enabled) {
        toast.error(
          check?.message ?? "Google sign-in isn't configured yet. Use email & password instead.",
          { duration: 8000 },
        );
        return;
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin + "/dashboard" },
      });
      if (error) throw error;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Google sign-in failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10 overflow-hidden">
      {/* Animated gradient background */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <svg className="absolute inset-0 w-full h-full opacity-20" viewBox="0 0 100 100">
          <circle cx="25" cy="25" r="15" fill="var(--primary)" />
          <circle cx="75" cy="75" r="12" fill="var(--accent)" />
          <circle cx="50" cy="10" r="8" fill="var(--nova)" />
        </svg>
      </div>

      <div className="relative w-full max-w-md text-center">
        <div className="mb-8 flex justify-center">
          <LogoMark size={44} />
        </div>

        <div className="glass-strong shadow-elevated rounded-3xl p-8">
          <div className="mb-6 text-center">
            <h1 className="font-display text-2xl font-bold">
              {mode === "signin" ? "Welcome back" : "Join EduNova AI"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {mode === "signin"
                ? "Sign in to continue learning"
                : "Free forever. No card required."}
            </p>
          </div>

          <button
            onClick={google}
            disabled={loading}
            className="mb-4 flex w-full items-center justify-center gap-2.5 rounded-xl border border-border bg-secondary py-3 text-sm font-medium transition hover:bg-secondary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.07H2.18C1.43 8.55 1 12 1 12s.43 3.45 1.18 4.93l3.66-2.83z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.83C6.71 7.31 9.14 5.38 12 5.38z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <div className="mb-4 flex items-center gap-3 text-xs text-muted-foreground">
            <div className="h-px flex-1 bg-border" /> or <div className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={submit} className="space-y-3">
            {mode === "signup" && (
              <input
                type="text"
                placeholder="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-border bg-input px-4 py-3 text-sm outline-none placeholder:text-muted-foreground focus:border-nova"
              />
            )}
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-border bg-input px-4 py-3 pl-10 text-sm outline-none placeholder:text-muted-foreground focus:border-nova"
              />
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Password (min. 6 chars)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-border bg-input px-4 py-3 pl-10 text-sm outline-none placeholder:text-muted-foreground focus:border-nova"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-nova py-3 text-sm font-semibold text-nova-foreground glow-nova transition hover:scale-[1.02] disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  {mode === "signin" ? "Sign in" : "Create account"}{" "}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {confirmEmail && (
            <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-left">
              <p className="text-sm font-medium">Confirm your email to sign in</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                We sent a confirmation link to{" "}
                <span className="font-semibold text-foreground">{confirmEmail}</span>. Click it,
                then come back and sign in. No email in your inbox? Resend it below — or skip email
                entirely with “Continue with Google”, which needs no confirmation.
              </p>
              <button
                type="button"
                onClick={resendConfirmation}
                disabled={resending}
                className="mt-3 inline-flex items-center gap-2 rounded-lg border border-amber-500/50 px-3 py-2 text-xs font-semibold transition hover:bg-amber-500/15 disabled:opacity-50"
              >
                {resending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Mail className="h-3.5 w-3.5" />
                )}
                Resend confirmation email
              </button>
            </div>
          )}
        </div>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {mode === "signin" ? "New to EduNova?" : "Already have an account?"}{" "}
          <button
            onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
            className="font-semibold text-nova hover:underline"
          >
            {mode === "signin" ? "Create an account" : "Sign in"}
          </button>
        </p>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground">
            ← Back to home
          </Link>
        </p>
      </div>
    </div>
  );
}
