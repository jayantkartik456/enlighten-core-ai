import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { PlayerAvatar, PlayerNameplate } from "@/components/PlayerAvatar";
import { useAvatar } from "@/hooks/useAvatar";
import { cosmeticsFrom } from "@/lib/player-cosmetics";
import { useI18n } from "@/lib/i18n";
import {
  LayoutDashboard,
  BookOpen,
  Sparkles,
  Gift,
  Trophy,
  Flame,
  Coins,
  Zap,
  Bell,
  LogOut,
  ChevronsUpDown,
  Rocket,
  BookMarked,
  PenSquare,
  Wand2,
  GraduationCap,
  Library,
  CalendarDays,
  ScanLine,
  Layers,
  Brain,
  LibraryBig,
  Baby,
  Clapperboard,
  Settings as SettingsIcon,
  Book,
  FileText,
} from "lucide-react";

import { LogoMark } from "./LogoMark";

const nav = [
  { to: "/dashboard", key: "nav.dashboard", icon: LayoutDashboard },
  { to: "/interactive-studio", key: "nav.customLessons", icon: Brain },
  { to: "/courses", key: "nav.courses", icon: BookOpen },
  { to: "/ebooks", key: "nav.ebooks", icon: Book },
  { to: "/ebook-reader", key: "nav.ebookReader", icon: FileText },
  { to: "/create", key: "nav.create", icon: Wand2 },
  { to: "/planner", key: "nav.planner", icon: CalendarDays },
  { to: "/homework", key: "nav.homework", icon: ScanLine },
  { to: "/shorts", key: "nav.shorts", icon: Clapperboard },
  { to: "/flashcards", key: "nav.flashcards", icon: Layers },
  { to: "/school", key: "nav.school", icon: GraduationCap },
  { to: "/school/subjects", key: "nav.subjects", icon: LibraryBig },
  { to: "/library", key: "nav.library", icon: Library },
  { to: "/notebook", key: "nav.notebook", icon: BookMarked },
  { to: "/whiteboard", key: "nav.whiteboard", icon: PenSquare },
  { to: "/twin", key: "nav.twin", icon: Brain },
  { to: "/ai-tutor", key: "nav.tutor", icon: Sparkles },
  { to: "/rewards", key: "nav.rewards", icon: Gift },
  { to: "/leaderboard", key: "nav.leaderboard", icon: Trophy },
  { to: "/parent", key: "nav.parent", icon: Baby },
  { to: "/settings", key: "nav.settings", icon: SettingsIcon },
] as const;




export function AppSidebar() {
  const { state, isMobile, setOpenMobile } = useSidebar();
  const collapsed = state === "collapsed";
  const { t } = useI18n();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // Close the mobile drawer after any navigation so it never sits over the new page.
  useEffect(() => {
    setOpenMobile(false);
  }, [pathname, setOpenMobile]);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState<string>("");
  const [name, setName] = useState<string>("");
  const [avatar, setAvatar] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUserId(data.user?.id ?? null);
      setEmail(data.user?.email ?? "");
      setName(
        (data.user?.user_metadata?.full_name as string) ||
          (data.user?.email as string)?.split("@")[0] ||
          "Learner",
      );
      setAvatar((data.user?.user_metadata?.avatar_url as string) ?? null);
    });
  }, []);

  const { data: profile } = useQuery({
    queryKey: ["profile-sidebar", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("xp, coins, streak")
        .eq("id", userId!)
        .maybeSingle();
      return data;
    },
    refetchInterval: 30000,
  });

  const xp = profile?.xp ?? 0;
  const coins = profile?.coins ?? 0;
  const streak = profile?.streak ?? 0;
  const level = Math.floor(xp / 100) + 1;
  const xpInLevel = xp % 100;

  // Notifications = unfinished lessons across enrollments (real signal)
  const { data: notifCount } = useQuery({
    queryKey: ["notif-count", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { count } = await supabase
        .from("enrollments")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId!)
        .lt("progress_percent", 100);
      return count ?? 0;
    },
    refetchInterval: 60000,
  });

  const { data: myAvatar } = useAvatar();
  const cosmetics = cosmeticsFrom(myAvatar ?? undefined);
  const displayName = myAvatar?.displayName || name;

  const isActive = (to: string) => pathname === to || pathname.startsWith(to + "/");

  const signOut = async () => {
    await supabase.auth.signOut();
    // Don't leak the previous learner's cached look / economy to the next login.
    queryClient.clear();
    try {
      document.documentElement.dataset.theme = "navy";
      localStorage.removeItem("edunova-theme");
    } catch {
      /* storage unavailable */
    }
    navigate({ to: "/" });
  };

  return (
    <Sidebar collapsible="icon" className="border-r border-border/60">
      <SidebarHeader className="border-b border-border/60 px-3 py-4">
        {collapsed ? (
          <Link to="/dashboard" className="mx-auto">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-nova text-white shadow-glow">
              <Rocket className="h-4 w-4" />
            </div>
          </Link>
        ) : (
          <LogoMark />
        )}
      </SidebarHeader>

      <SidebarContent className="px-2">
        {/* XP + level card */}
        {!collapsed && (
          <div className="mx-1 mt-3 rounded-2xl bg-gradient-nova p-4 text-white shadow-glow">
            <div className="flex items-center justify-between text-xs opacity-90">
              <span className="font-semibold uppercase tracking-wider">Level {level}</span>
              <span>{xpInLevel}/100 XP</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-white transition-all duration-500"
                style={{ width: `${xpInLevel}%` }}
              />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
              <div className="rounded-lg bg-white/15 py-1.5">
                <Zap className="mx-auto h-3.5 w-3.5" />
                <div className="mt-0.5 font-bold">{xp}</div>
              </div>
              <div className="rounded-lg bg-white/15 py-1.5">
                <Coins className="mx-auto h-3.5 w-3.5" />
                <div className="mt-0.5 font-bold">{coins}</div>
              </div>
              <div className="rounded-lg bg-white/15 py-1.5">
                <Flame className="mx-auto h-3.5 w-3.5" />
                <div className="mt-0.5 font-bold">{streak}d</div>
              </div>
            </div>
          </div>
        )}

        {/* Nav */}
        <SidebarGroup>
          {!collapsed && <SidebarGroupLabel>{t("nav.learn")}</SidebarGroupLabel>}
          <SidebarGroupContent>
            <SidebarMenu>
              {nav.map((item) => {
                const active = isActive(item.to);
                const label = t(item.key);
                return (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      tooltip={label}
                      className={
                        "group/nav relative h-10 rounded-xl transition-all data-[active=true]:bg-gradient-to-r data-[active=true]:from-primary data-[active=true]:to-accent data-[active=true]:text-white data-[active=true]:shadow-glow hover:bg-hover"
                      }
                    >
                      <Link to={item.to} className="flex items-center gap-3">
                        {active && !collapsed && (
                          <span className="absolute -left-2 top-1/2 h-6 w-1 -translate-y-1/2 rounded-full bg-white/90" />
                        )}
                        <item.icon
                          className={`h-4 w-4 shrink-0 transition-transform group-hover/nav:scale-110 ${
                            active ? "" : "text-muted-foreground"
                          }`}
                        />
                        <span>{label}</span>
                        {item.to === "/courses" && (notifCount ?? 0) > 0 && !collapsed && (
                          <span
                            className={`ml-auto grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[10px] font-bold ${
                              active ? "bg-white/25 text-white" : "bg-accent/15 text-accent"
                            }`}
                          >
                            {notifCount}
                          </span>
                        )}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <div className="flex-1" />
      </SidebarContent>

      <SidebarFooter className="border-t border-border/60 px-2 py-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton className="h-auto min-h-12 rounded-xl py-2">
              <PlayerAvatar
                cosmetics={cosmetics}
                name={displayName}
                photoUrl={myAvatar?.photoUrl ?? avatar}
                size="sm"
              />
              {!collapsed && (
                <div className="ml-1 flex min-w-0 flex-1 flex-col items-start gap-0.5">
                  <span className="truncate text-sm font-semibold">{displayName}</span>
                  <PlayerNameplate cosmetics={cosmetics} />
                  <span className="truncate text-[11px] text-muted-foreground">{email}</span>
                </div>
              )}
              {!collapsed && (
                <div className="relative shrink-0">
                  <Bell className="h-4 w-4 text-muted-foreground" />
                  {(notifCount ?? 0) > 0 && (
                    <span className="absolute -right-1 -top-1 grid h-3.5 w-3.5 place-items-center rounded-full bg-destructive text-[9px] font-bold text-white">
                      {notifCount}
                    </span>
                  )}
                </div>
              )}
              {!collapsed && <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-50" />}
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={signOut}
              tooltip={t("nav.signOut")}
              className="h-9 rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="h-4 w-4" />
              {!collapsed && <span>{t("nav.signOut")}</span>}
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
