import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppSidebar } from "@/components/AppSidebar";
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import { Loader2 } from "lucide-react";
import { GameSync } from "@/components/GameSync";
import { NotificationCenter } from "@/components/NotificationCenter";
import { PlayerAvatar, PlayerNameplate } from "@/components/PlayerAvatar";
import { useAvatar } from "@/hooks/useAvatar";
import { cosmeticsFrom } from "@/lib/player-cosmetics";
import { LanguageMenu } from "@/components/LanguageMenu";

function TopbarPlayer() {
  const { data: me } = useAvatar();
  const cosmetics = cosmeticsFrom(me ?? undefined);
  return (
    <div className="flex items-center gap-2 rounded-full border border-border/60 bg-card/60 py-1 pl-1 pr-3">
      <PlayerAvatar cosmetics={cosmetics} name={me?.displayName} photoUrl={me?.photoUrl} size="xs" />
      <div className="hidden min-w-0 flex-col items-start sm:flex">
        <span className="max-w-[140px] truncate text-xs font-semibold leading-tight">
          {me?.displayName || "Learner"}
        </span>
        <PlayerNameplate cosmetics={cosmetics} className="py-0 text-[9px]" />
      </div>
    </div>
  );
}


export const Route = createFileRoute("/_authenticated")({
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const navigate = useNavigate();
  const [state, setState] = useState<"loading" | "in" | "out">("loading");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      // Never downgrade "in" -> "out" from this initial snapshot: it can
      // resolve after a fresh sign-in with a stale null and bounce the user
      // back to /auth. The auth-state listener below stays authoritative.
      setState((prev) => (prev === "in" ? prev : data.session ? "in" : "out"));
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setState(s ? "in" : "out");
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (state === "out") navigate({ to: "/auth" });
  }, [state, navigate]);

  if (state !== "in") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <SidebarInset className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-card px-3 shadow-sm sm:gap-3 sm:px-4">
            <SidebarTrigger className="shrink-0 rounded-lg" />
            <div className="hidden truncate text-sm font-medium text-muted-foreground sm:block">EduNova AI</div>
            <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
              <LanguageMenu />
              <TopbarPlayer />
              <NotificationCenter />
            </div>
          </header>

          <GameSync />
          <Outlet />
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
