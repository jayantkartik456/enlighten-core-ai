import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
} from "lucide-react";

import { LogoMark } from "./LogoMark";

const nav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/courses", label: "Courses", icon: BookOpen },
  { to: "/create", label: "Create Course", icon: Wand2 },
  { to: "/planner", label: "Study Planner", icon: CalendarDays },
  { to: "/homework", label: "Homework Solver", icon: ScanLine },
  { to: "/flashcards", label: "Flashcards", icon: Layers },
  { to: "/school", label: "School", icon: GraduationCap },
  { to: "/school/subjects", label: "Subjects & E-Books", icon: LibraryBig },
  { to: "/library", label: "Library", icon: Library },
  { to: "/notebook", label: "Notebook", icon: BookMarked },
  { to: "/whiteboard", label: "Whiteboard", icon: PenSquare },
  { to: "/twin", label: "AI Twin", icon: Brain },
  { to: "/ai-tutor", label: "AI Tutor", icon: Sparkles },
  { to: "/rewards", label: "Rewards & Shop", icon: Gift },
  { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
] as const;




export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();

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

  const initials = useMemo(
    () =>
      name
        .split(/\s+/)
        .map((n) => n[0])
        .filter(Boolean)
        .slice(0, 2)
        .join("")
        .toUpperCase() || "L",
    [name],
  );

  const isActive = (to: string) => pathname === to || pathname.startsWith(to + "/");

  const signOut = async () => {
    await supabase.auth.signOut();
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
          {!collapsed && <SidebarGroupLabel>Learn</SidebarGroupLabel>}
          <SidebarGroupContent>
            <SidebarMenu>
              {nav.map((item) => {
                const active = isActive(item.to);
                return (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      tooltip={item.label}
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
                        <span>{item.label}</span>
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
            <SidebarMenuButton className="h-12 rounded-xl">
              <Avatar className="h-8 w-8">
                {avatar ? <AvatarImage src={avatar} alt={name} /> : null}
                <AvatarFallback className="bg-gradient-nova text-xs font-bold text-white">
                  {initials}
                </AvatarFallback>
              </Avatar>
              {!collapsed && (
                <div className="ml-1 flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-semibold">{name}</span>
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
              tooltip="Sign out"
              className="h-9 rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="h-4 w-4" />
              {!collapsed && <span>Sign out</span>}
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
