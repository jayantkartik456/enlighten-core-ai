import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { LogoMark } from "./LogoMark";
import { Menu, X, LogOut, LayoutDashboard, BookOpen, Sparkles, User, Trophy } from "lucide-react";

const links = [
  { to: "/courses", label: "Courses", icon: BookOpen },
  { to: "/ai-tutor", label: "AI Tutor", icon: Sparkles },
  { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState<boolean | null>(null);
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(!!s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border/50 bg-background/60 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <LogoMark />

        <nav className="hidden items-center gap-1 md:flex">
          {links.map((l) => {
            const active = pathname.startsWith(l.to);
            return (
              <Link
                key={l.to}
                to={l.to}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                  active ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {session ? (
            <button
              onClick={signOut}
              className="flex items-center gap-2 rounded-xl border border-border bg-secondary px-4 py-2 text-sm font-medium hover:bg-secondary/70"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          ) : (
            <>
              <Link to="/auth" className="rounded-xl px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground">
                Sign in
              </Link>
              <Link to="/auth" className="rounded-xl bg-gradient-nova px-4 py-2 text-sm font-semibold text-nova-foreground glow-nova transition hover:scale-105">
                Get started
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setOpen(!open)}
          className="rounded-lg p-2 md:hidden"
          aria-label="Toggle menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-border/50 bg-background/95 backdrop-blur-xl md:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-4">
            {links.map((l) => (
              <Link key={l.to} to={l.to} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary/60">
                <l.icon className="h-4 w-4" /> {l.label}
              </Link>
            ))}
            {session ? (
              <button onClick={signOut} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium hover:bg-secondary/60">
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            ) : (
              <Link to="/auth" className="mt-2 flex items-center justify-center gap-2 rounded-xl bg-gradient-nova px-4 py-2.5 text-sm font-semibold text-nova-foreground">
                <User className="h-4 w-4" /> Get started
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
