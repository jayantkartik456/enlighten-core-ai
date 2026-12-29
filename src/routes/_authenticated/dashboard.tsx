import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { MotionConfig, Reorder, motion, useDragControls, useSpring } from "motion/react";
import type { User } from "@supabase/supabase-js";
import {
  ArrowRight,
  Award,
  Brain,
  BookOpen,
  CheckCircle2,
  Clock,
  Coins,
  ExternalLink,
  Flame,
  GripVertical,
  Lightbulb,
  Play,
  Quote,
  Rocket,
  Shuffle,
  Sparkles,
  StickyNote,
  Target,
  TrendingUp,
  Trophy,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAvatar } from "@/hooks/useAvatar";
import { cosmeticsFrom } from "@/lib/player-cosmetics";
import { PlayerAvatar, PlayerNameplate } from "@/components/PlayerAvatar";
import { StudyTimer } from "@/components/StudyTimer";
import { Button } from "@/components/ui/button";
import { getLeaderboard, type LeaderboardRow } from "@/lib/quiz.functions";
import { getGameState, setThemePreference } from "@/lib/gamify.functions";
import { curiosityBank } from "@/lib/curiosity-facts";
import type { Fact } from "@/lib/curiosity-facts";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { name: "description", content: "Your learning progress, courses, and study activity." },
      { property: "og:title", content: "Dashboard — EduNova AI" },
      { property: "og:description", content: "Your learning progress, courses, and study activity." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Dashboard — EduNova AI" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Dashboard,
});

type ThemePreference =
  | "navy"
  | "midnight"
  | "amoled"
  | "neon"
  | "purple"
  | "green"
  | "sakura"
  | "sunset"
  | "ocean";

const THEME_OPTIONS: { code: string; theme: ThemePreference; label: string; swatch: string }[] = [
  { code: "theme-navy", theme: "navy", label: "Navy Classic", swatch: "linear-gradient(135deg,#1e3a8a,#3b82f6)" },
  { code: "theme-midnight", theme: "midnight", label: "Midnight", swatch: "linear-gradient(135deg,#0b1226,#334155)" },
  { code: "theme-amoled", theme: "amoled", label: "AMOLED", swatch: "linear-gradient(135deg,#000000,#404040)" },
  { code: "theme-neon", theme: "neon", label: "Neon", swatch: "linear-gradient(135deg,#06b6d4,#d946ef)" },
  { code: "theme-purple", theme: "purple", label: "Purple Haze", swatch: "linear-gradient(135deg,#7c3aed,#c084fc)" },
  { code: "theme-green", theme: "green", label: "Forest", swatch: "linear-gradient(135deg,#15803d,#86efac)" },
  { code: "theme-sakura", theme: "sakura", label: "Sakura", swatch: "linear-gradient(135deg,#f472b6,#fce7f3)" },
  { code: "theme-sunset", theme: "sunset", label: "Sunset", swatch: "linear-gradient(135deg,#f97316,#fbbf24)" },
  { code: "theme-ocean", theme: "ocean", label: "Ocean", swatch: "linear-gradient(135deg,#0e7490,#7dd3fc)" },
];

const QUOTES = [
  { q: "The expert in anything was once a beginner.", a: "Helen Hayes" },
  { q: "Learning never exhausts the mind.", a: "Leonardo da Vinci" },
  { q: "Live as if you were to die tomorrow. Learn as if you were to live forever.", a: "Mahatma Gandhi" },
  { q: "The beautiful thing about learning is that no one can take it away from you.", a: "B.B. King" },
  { q: "Education is the passport to the future.", a: "Malcolm X" },
  { q: "Tell me and I forget. Teach me and I remember. Involve me and I learn.", a: "Benjamin Franklin" },
  { q: "An investment in knowledge pays the best interest.", a: "Benjamin Franklin" },
];

type EnrolledCourse = {
  id: string;
  courseId: string;
  slug: string;
  title: string;
  emoji: string | null;
  category: string;
  progress: number;
};

type NextLesson = {
  id: string;
  title: string;
  courseSlug: string;
  courseTitle: string;
  emoji: string | null;
};

type RecentNote = {
  id: string;
  content: string;
  updatedAt: string;
  lessonTitle: string;
  courseSlug: string | null;
};

type FeaturedCourse = {
  id: string;
  slug: string;
  title: string;
  description: string;
  emoji: string | null;
  level: string;
  category: string;
  duration_hours: number | null;
  color: string | null;
};

type QuizAttempt = { score: number; total: number; created_at: string };

type StatItem = {
  icon: LucideIcon;
  label: string;
  value: number;
  suffix?: string;
  sub: string;
  tone: string;
};

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduced;
}

/** Right-rail study widgets that can be reordered by drag and drop. */
const RAIL_WIDGET_IDS = ["timer", "week", "progress", "achievements", "leaderboard"] as const;
type RailWidgetId = (typeof RAIL_WIDGET_IDS)[number];
const RAIL_WIDGETS_STORAGE_KEY = "edunova-dashboard-widgets";

function normalizeWidgetOrder(saved: unknown): RailWidgetId[] {
  if (!Array.isArray(saved)) return [...RAIL_WIDGET_IDS];
  const valid = saved.filter((id): id is RailWidgetId =>
    RAIL_WIDGET_IDS.includes(id as RailWidgetId),
  );
  const unique = Array.from(new Set(valid));
  return [...unique, ...RAIL_WIDGET_IDS.filter((id) => !unique.includes(id))];
}

/** Lightweight canvas particle field used behind the dashboard hero. */
function ParticleField({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    type Particle = { x: number; y: number; vx: number; vy: number; r: number; hue: number };
    let width = 0;
    let height = 0;
    let raf = 0;
    let particles: Particle[] = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const parent = canvas.parentElement;
      width = parent?.clientWidth || window.innerWidth;
      height = parent?.clientHeight || window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(64, Math.max(16, Math.round((width * height) / 28000)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        r: 0.8 + Math.random() * 1.8,
        hue: 195 + Math.random() * 85,
      }));
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        if (!reduced) {
          p.x += p.vx;
          p.y += p.vy;
        }
        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;
        if (p.y < -12) p.y = height + 12;
        if (p.y > height + 12) p.y = -12;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 90%, 72%, 0.55)`;
        ctx.fill();
      }
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < 110) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `hsla(${(a.hue + b.hue) / 2}, 90%, 72%, ${0.16 * (1 - dist / 110)})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      if (!reduced) raf = requestAnimationFrame(draw);
    };

    resize();
    draw();
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            resize();
            if (reduced) draw();
          })
        : null;
    observer?.observe(canvas.parentElement ?? canvas);
    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
    };
  }, [reduced]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}

/** Reorderable widget wrapper — drag only from the grip handle so inner controls stay usable. */
function DraggableWidget({ id, children }: { id: string; children: ReactNode }) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={id}
      dragListener={false}
      dragControls={controls}
      layout
      whileDrag={{ scale: 1.02, zIndex: 30 }}
      className="relative"
    >
      <button
        type="button"
        aria-label="Drag to reorder widget"
        title="Drag to reorder"
        onPointerDown={(event) => controls.start(event)}
        className="absolute -top-2.5 right-6 z-20 flex h-5 w-10 cursor-grab touch-none items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-card transition-colors hover:border-primary/40 hover:text-primary active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <GripVertical className="h-3 w-3" />
      </button>
      {children}
    </Reorder.Item>
  );
}

/** Card wrapper with a springy 3D tilt that follows the pointer. */
function TiltCard({ children, className, ...rest }: ComponentProps<typeof motion.div>) {
  const reduced = usePrefersReducedMotion();
  const rotateX = useSpring(0, { stiffness: 280, damping: 24, mass: 0.6 });
  const rotateY = useSpring(0, { stiffness: 280, damping: 24, mass: 0.6 });
  const style = (rest.style ?? {}) as unknown as Record<string, unknown>;

  return (
    <motion.div
      {...rest}
      className={className}
      style={{ transformPerspective: 900, ...style, rotateX, rotateY }}
      onMouseMove={(event) => {
        if (reduced) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const px = (event.clientX - rect.left) / rect.width - 0.5;
        const py = (event.clientY - rect.top) / rect.height - 0.5;
        rotateY.set(px * 14);
        rotateX.set(-py * 14);
      }}
      onMouseLeave={(event) => {
        rotateX.set(0);
        rotateY.set(0);
        rest.onMouseLeave?.(event);
      }}
    >
      {children}
    </motion.div>
  );
}

/** Counts up smoothly to `value`; jumps straight there when reduced motion is preferred. */
function AnimatedNumber({ value, suffix = "" }: { value: number; suffix?: string }) {
  const reduced = usePrefersReducedMotion();
  const [display, setDisplay] = useState(0);
  const fromRef = useRef(0);

  useEffect(() => {
    if (reduced) {
      fromRef.current = value;
      setDisplay(value);
      return;
    }
    const from = fromRef.current;
    const start = performance.now();
    const duration = 700;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (t < 1) {
        raf = requestAnimationFrame(step);
      } else {
        fromRef.current = value;
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced]);

  return (
    <>
      {display}
      {suffix}
    </>
  );
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function DashboardSkeleton() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8" aria-busy="true" aria-label="Loading dashboard">
      <div className="glass-strong shadow-card h-48 animate-pulse rounded-3xl" />
      <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="glass shadow-card h-32 animate-pulse rounded-2xl" />
        ))}
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div className="glass shadow-card h-40 animate-pulse rounded-2xl" />
        <div className="glass shadow-card h-40 animate-pulse rounded-2xl" />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <div className="glass shadow-card h-64 animate-pulse rounded-3xl" />
          <div className="glass shadow-card h-52 animate-pulse rounded-3xl" />
        </div>
        <div className="space-y-6">
          <div className="glass shadow-card h-72 animate-pulse rounded-3xl" />
          <div className="glass shadow-card h-56 animate-pulse rounded-3xl" />
        </div>
      </div>
    </main>
  );
}

function Dashboard() {
  const getLeaderboardFn = useServerFn(getLeaderboard);
  const { data: myAvatar } = useAvatar();

  // ---- Session / account ----
  const [userId, setUserId] = useState<string | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [accountName, setAccountName] = useState("");
  const [accountPhoto, setAccountPhoto] = useState<string | null>(null);
  const [uiBusy, setUiBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const apply = (user: User | null | undefined) => {
      if (!active) return;
      setUserId(user?.id ?? null);
      const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
      const fullName =
        typeof meta.full_name === "string"
          ? meta.full_name
          : typeof meta.name === "string"
            ? meta.name
            : "";
      setAccountName(fullName || (user?.email ? user.email.split("@")[0] : ""));
      setAccountPhoto(typeof meta.avatar_url === "string" ? meta.avatar_url : null);
      setSessionChecked(true);
    };
    supabase.auth.getSession().then(({ data }) => apply(data.session?.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => apply(session?.user));
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // ---- Theme customization (persisted in Supabase via user_loadout.theme) ----
  const queryClient = useQueryClient();
  const getGameStateFn = useServerFn(getGameState);
  const setThemePreferenceFn = useServerFn(setThemePreference);

  const gameStateQuery = useQuery({
    queryKey: ["game-state"],
    queryFn: () => getGameStateFn({ data: undefined as never }),
    staleTime: 60_000,
  });

  const rawEquippedTheme = gameStateQuery.data?.loadout?.theme ?? "navy";
  const equippedTheme = rawEquippedTheme.startsWith("theme-") ? rawEquippedTheme : `theme-${rawEquippedTheme}`;

  const [themeBusy, setThemeBusy] = useState<string | null>(null);
  const [optimisticTheme, setOptimisticTheme] = useState<string | null>(null);
  const activeTheme = optimisticTheme ?? equippedTheme;

  async function changeTheme(code: string) {
    if (themeBusy || code === activeTheme) return;
    const previous = optimisticTheme;
    setThemeBusy(code);
    setOptimisticTheme(code);
    // Apply immediately so the picker always responds; revert only on failure.
    const bare = code.replace(/^theme-/, "");
    document.documentElement.dataset.theme = bare;
    try {
      localStorage.setItem("edunova-theme", bare);
    } catch {
      /* storage unavailable */
    }
    try {
      await setThemePreferenceFn({ data: { code } });
      await queryClient.invalidateQueries({ queryKey: ["game-state"] });
      const label = THEME_OPTIONS.find((o) => o.code === code)?.label ?? "Theme";
      toast.success(`${label} theme applied`);
    } catch (error) {
      setOptimisticTheme(previous);
      const previousBare = (previous ?? equippedTheme).replace(/^theme-/, "");
      document.documentElement.dataset.theme = previousBare;
      try {
        localStorage.setItem("edunova-theme", previousBare);
      } catch {
        /* storage unavailable */
      }
      toast.error(error instanceof Error ? error.message : "Could not change the theme");
    } finally {
      setThemeBusy(null);
    }
  }

  // ---- Drag-and-drop right-rail widgets (order persisted per device) ----
  const [widgetOrder, setWidgetOrder] = useState<RailWidgetId[]>(() => {
    try {
      return normalizeWidgetOrder(JSON.parse(localStorage.getItem(RAIL_WIDGETS_STORAGE_KEY) ?? "null"));
    } catch {
      return [...RAIL_WIDGET_IDS];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(RAIL_WIDGETS_STORAGE_KEY, JSON.stringify(widgetOrder));
    } catch {
      /* storage unavailable */
    }
  }, [widgetOrder]);

  // ---- Quote of the day (set after mount to avoid SSR clock drift) ----
  const [quote, setQuote] = useState<{ q: string; a: string } | null>(null);
  useEffect(() => {
    const idx = Math.floor(Date.now() / 86_400_000) % QUOTES.length;
    setQuote(QUOTES[idx]);
  }, []);

  // ---- Queries ----
  const profileQuery = useQuery({
    queryKey: ["profile", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId!)
        .maybeSingle();
      if (error) throw new Error(`Profile could not be loaded: ${error.message}`);
      return data;
    },
  });
  const profile = profileQuery.data;

  const enrollmentsQuery = useQuery({
    queryKey: ["enrollments", userId],
    enabled: !!userId,
    queryFn: async (): Promise<EnrolledCourse[]> => {
      const { data, error } = await supabase
        .from("enrollments")
        .select("id, course_id, progress_percent, enrolled_at, courses!inner(id, slug, title, emoji, category, deleted_at)")
        .eq("user_id", userId!)
        .is("courses.deleted_at", null)
        .order("enrolled_at", { ascending: false });
      if (error) throw new Error(`Enrolled courses could not be loaded: ${error.message}`);
      const rows = (data ?? []) as unknown as Array<{
        id: string;
        course_id: string;
        progress_percent: number | null;
        courses: { slug: string; title: string; emoji: string | null; category: string };
      }>;
      return rows.map((row) => ({
        id: row.id,
        courseId: row.course_id,
        slug: row.courses.slug,
        title: row.courses.title,
        emoji: row.courses.emoji,
        category: row.courses.category,
        progress: row.progress_percent ?? 0,
      }));
    },
  });
  const enrollments = enrollmentsQuery.data;

  const featuredQuery = useQuery({
    queryKey: ["featured-courses"],
    enabled: !!userId,
    queryFn: async (): Promise<FeaturedCourse[]> => {
      const { data, error } = await supabase
        .from("courses")
        .select("id, slug, title, description, emoji, level, category, duration_hours, color")
        .eq("is_featured", true)
        .is("deleted_at", null)
        .order("sort_order");
      if (error) throw new Error(`Featured courses could not be loaded: ${error.message}`);
      return (data ?? []) as FeaturedCourse[];
    },
  });
  const featured = featuredQuery.data;

  const courseKey = (enrollments ?? []).map((e) => e.courseId).join(",");

  const todaysLessonsQuery = useQuery({
    queryKey: ["todays-lessons", userId, courseKey],
    enabled: !!userId && !!enrollments && enrollments.length > 0,
    queryFn: async (): Promise<NextLesson[]> => {
      const list = enrollments ?? [];
      if (!list.length) return [];
      const courseIds = list.map((e) => e.courseId);
      const { data: lessons, error: lessonsError } = await supabase
        .from("lessons")
        .select("id, title, course_id, sort_order")
        .in("course_id", courseIds)
        .order("sort_order");
      if (lessonsError) throw new Error(`Lessons could not be loaded: ${lessonsError.message}`);
      const { data: done, error: doneError } = await supabase
        .from("lesson_progress")
        .select("lesson_id")
        .eq("user_id", userId!);
      if (doneError) throw new Error(`Lesson progress could not be loaded: ${doneError.message}`);
      const doneSet = new Set((done ?? []).map((d) => d.lesson_id));
      const courseMap = new Map(list.map((e) => [e.courseId, e]));
      const nextByCourse = new Map<string, NextLesson>();
      for (const lesson of lessons ?? []) {
        if (doneSet.has(lesson.id) || nextByCourse.has(lesson.course_id)) continue;
        const course = courseMap.get(lesson.course_id);
        if (!course) continue;
        nextByCourse.set(lesson.course_id, {
          id: lesson.id,
          title: lesson.title,
          courseSlug: course.slug,
          courseTitle: course.title,
          emoji: course.emoji,
        });
      }
      return Array.from(nextByCourse.values()).slice(0, 4);
    },
  });
  const todaysLessons = todaysLessonsQuery.data;

  const recentNotesQuery = useQuery({
    queryKey: ["recent-notes", userId],
    enabled: !!userId,
    queryFn: async (): Promise<RecentNote[]> => {
      const { data, error } = await supabase
        .from("lesson_notes")
        .select("id, content, updated_at, lesson_id, lessons(title, course_id, courses(slug, title))")
        .eq("user_id", userId!)
        .order("updated_at", { ascending: false })
        .limit(4);
      if (error) throw new Error(`Recent notes could not be loaded: ${error.message}`);
      const rows = (data ?? []) as unknown as Array<{
        id: string;
        content: string;
        updated_at: string;
        lessons:
          | {
              title?: string | null;
              courses?: { slug?: string | null } | Array<{ slug?: string | null }> | null;
            }
          | null;
      }>;
      return rows.map((row) => {
        const lesson = row.lessons;
        const course = Array.isArray(lesson?.courses) ? lesson?.courses[0] : lesson?.courses;
        return {
          id: row.id,
          content: row.content,
          updatedAt: row.updated_at,
          lessonTitle: lesson?.title ?? "Note",
          courseSlug: course?.slug ?? null,
        };
      });
    },
  });
  const recentNotes = recentNotesQuery.data;

  const quizStatsQuery = useQuery({
    queryKey: ["quiz-stats", userId],
    enabled: !!userId,
    queryFn: async (): Promise<QuizAttempt[]> => {
      const { data, error } = await supabase
        .from("quiz_attempts")
        .select("score, total, created_at")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw new Error(`Quiz results could not be loaded: ${error.message}`);
      return (data ?? []) as QuizAttempt[];
    },
  });
  const quizStats = quizStatsQuery.data;

  const weekActivityQuery = useQuery({
    queryKey: ["week-activity", userId],
    enabled: !!userId,
    queryFn: async (): Promise<number[]> => {
      const since = new Date();
      since.setDate(since.getDate() - 6);
      since.setHours(0, 0, 0, 0);
      const [{ data: lp }, { data: qa }] = await Promise.all([
        supabase
          .from("lesson_progress")
          .select("completed_at")
          .eq("user_id", userId!)
          .gte("completed_at", since.toISOString()),
        supabase
          .from("quiz_attempts")
          .select("created_at")
          .eq("user_id", userId!)
          .gte("created_at", since.toISOString()),
      ]);
      const buckets = [0, 0, 0, 0, 0, 0, 0];
      const bucketFor = (iso: string) => {
        const diff = Math.floor((new Date(iso).getTime() - since.getTime()) / 86_400_000);
        return Math.max(0, Math.min(6, diff));
      };
      (lp ?? []).forEach((r) => {
        if (r.completed_at) buckets[bucketFor(r.completed_at)] += 1;
      });
      (qa ?? []).forEach((r) => {
        if (r.created_at) buckets[bucketFor(r.created_at)] += 1;
      });
      return buckets;
    },
  });
  const weekActivity = weekActivityQuery.data;

  const leaderboardQuery = useQuery({
    queryKey: ["leaderboard-preview", userId],
    enabled: !!userId,
    queryFn: async (): Promise<LeaderboardRow[]> =>
      (await getLeaderboardFn({ data: { limit: 5 } })) as unknown as LeaderboardRow[],
  });
  const leaderboard = leaderboardQuery.data;

  // ---- Curiosity corner (real fact bank, no repeats this session) ----
  const [fact, setFact] = useState<Fact | null>(null);
  const [factBusy, setFactBusy] = useState(false);
  const factRequested = useRef(false);

  async function showNextFact() {
    if (factBusy) return;
    setFactBusy(true);
    try {
      await curiosityBank.initUser();
      const next = await curiosityBank.getRandomFact();
      if (next) {
        setFact(next);
        void curiosityBank.markShown(next.id);
      }
    } catch {
      // The curiosity corner is optional — never block the dashboard on it.
    } finally {
      setFactBusy(false);
    }
  }

  useEffect(() => {
    if (!userId || factRequested.current) return;
    factRequested.current = true;
    void showNextFact();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // ---- Derived values ----
  const xp = profile?.xp ?? 0;
  const coins = profile?.coins ?? 0;
  const streak = profile?.streak ?? 0;
  const level = Math.floor(xp / 100) + 1;
  const xpInLevel = xp % 100;

  const completedCourses = (enrollments ?? []).filter((e) => e.progress >= 100).length;
  const avgProgress =
    enrollments && enrollments.length > 0
      ? Math.round(enrollments.reduce((sum, e) => sum + e.progress, 0) / enrollments.length)
      : 0;
  const avgQuiz =
    quizStats && quizStats.length > 0
      ? Math.round(
          (quizStats.reduce((sum, a) => sum + (a.total ? a.score / a.total : 0), 0) / quizStats.length) * 100,
        )
      : 0;

  const stats: StatItem[] = [
    {
      icon: Zap,
      label: "Total XP",
      value: xp,
      sub: `Level ${level} · ${xpInLevel}/100 to next`,
      tone: "from-primary to-accent",
    },
    {
      icon: Coins,
      label: "Coins",
      value: coins,
      sub: "Spend them in Rewards",
      tone: "from-amber-400 to-orange-500",
    },
    {
      icon: Flame,
      label: "Day streak",
      value: streak,
      suffix: "d",
      sub: streak > 0 ? "Keep it going!" : "Answer a quiz to start",
      tone: "from-orange-500 to-rose-500",
    },
    {
      icon: Target,
      label: "Quiz average",
      value: avgQuiz,
      suffix: "%",
      sub: `${quizStats?.length ?? 0} recent ${quizStats?.length === 1 ? "attempt" : "attempts"}`,
      tone: "from-emerald-500 to-teal-600",
    },
  ];

  const achievements = [
    { id: "first-step", label: "First Steps", desc: "Enrolled in a course", icon: Rocket, unlocked: (enrollments?.length ?? 0) > 0 },
    { id: "streak-3", label: "On Fire", desc: "3-day streak", icon: Flame, unlocked: streak >= 3 },
    { id: "streak-7", label: "Week Warrior", desc: "7-day streak", icon: Flame, unlocked: streak >= 7 },
    { id: "xp-100", label: "Century", desc: "Earn 100 XP", icon: Zap, unlocked: xp >= 100 },
    { id: "xp-500", label: "Half-K", desc: "Earn 500 XP", icon: Trophy, unlocked: xp >= 500 },
    { id: "course-1", label: "Graduate", desc: "Complete a course", icon: Award, unlocked: completedCourses > 0 },
    { id: "quiz-80", label: "Sharp Mind", desc: "80%+ quiz average", icon: Target, unlocked: avgQuiz >= 80 },
    { id: "coins-100", label: "Collector", desc: "100 coins earned", icon: Coins, unlocked: coins >= 100 },
  ];
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  // ---- Dynamic recommendations: surface courses that match enrolled categories ----
  const enrolledCategories = useMemo(
    () => new Set((enrollments ?? []).map((e) => e.category)),
    [enrollments],
  );
  const recommendedCourses = useMemo(() => {
    const list = featured ?? [];
    if (enrolledCategories.size === 0) return list;
    return [...list].sort((a, b) => {
      const aMatch = enrolledCategories.has(a.category) ? 1 : 0;
      const bMatch = enrolledCategories.has(b.category) ? 1 : 0;
      return bMatch - aMatch;
    });
  }, [featured, enrolledCategories]);

  // Last 7 days (oldest → today) powers both the activity chart and the mini calendar.
  const weekDays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - 6 + i);
        return {
          key: `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`,
          weekday: d.toLocaleDateString(undefined, { weekday: "short" }),
          dayNum: d.getDate(),
          dayLetter: d.toLocaleDateString(undefined, { weekday: "narrow" }),
          isToday: i === 6,
        };
      }),
    [],
  );
  const maxAct = Math.max(1, ...(weekActivity ?? [0]));
  const totalActivity = (weekActivity ?? []).reduce((a, b) => a + b, 0);

  const cosmetics = cosmeticsFrom(myAvatar ?? undefined);
  const displayName = myAvatar?.displayName || profile?.display_name || accountName || "Learner";
  const photoUrl = myAvatar?.photoUrl ?? accountPhoto ?? profile?.avatar_url ?? null;

  const profileFailed = profileQuery.isError;
  const loading = !sessionChecked || (!!userId && !profileQuery.isFetched && !profileQuery.isError);

  // ---- Achievement unlock celebration ----
  // The first settled snapshot seeds the baseline silently; only achievements
  // that flip to unlocked afterwards get the burst animation + toast.
  const unlockedKey = achievements
    .filter((a) => a.unlocked)
    .map((a) => a.id)
    .join(",");
  const seenUnlockedRef = useRef<string[] | null>(null);
  const [celebrating, setCelebrating] = useState<string[]>([]);

  useEffect(() => {
    if (loading) return;
    const current = unlockedKey ? unlockedKey.split(",") : [];
    const previous = seenUnlockedRef.current;
    seenUnlockedRef.current = current;
    if (previous === null) return;
    const fresh = current.filter((id) => !previous.includes(id));
    if (fresh.length === 0) return;
    setCelebrating(fresh);
    const first = achievements.find((a) => a.id === fresh[0]);
    toast.success(
      fresh.length === 1 && first
        ? `Achievement unlocked: ${first.label}`
        : `${fresh.length} achievements unlocked!`,
      { description: fresh.length === 1 && first ? first.desc : undefined },
    );
    const timer = window.setTimeout(() => setCelebrating([]), 2400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlockedKey, loading]);

  if (!sessionChecked) return <DashboardSkeleton />;
  if (!userId) return null;
  if (loading) return <DashboardSkeleton />;

  const ringRadius = 54;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (avgProgress / 100) * ringCirc;

  // Right-rail study widgets — reorderable by drag and drop (see DraggableWidget).
  const railWidgets: Record<RailWidgetId, ReactNode> = {
    timer: <StudyTimer userId={userId} />,

    week: (
      <section className="glass shadow-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-accent to-primary text-white shadow-card">
            <TrendingUp className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-sm font-bold">This week</h2>
            <p className="text-[11px] text-muted-foreground">Lessons completed &amp; quizzes taken</p>
          </div>
        </div>

        <div className="mt-7 flex items-end gap-1.5 sm:gap-2">
          {weekDays.map((day, i) => {
            const val = weekActivity?.[i] ?? 0;
            const height = Math.max(8, Math.round((val / maxAct) * 100));
            return (
              <div
                key={day.key}
                title={`${day.weekday}: ${val} ${val === 1 ? "activity" : "activities"}`}
                className="group flex min-w-0 flex-1 flex-col items-center gap-1.5"
              >
                <div className="relative flex h-24 w-full items-end justify-center">
                  <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 rounded-md border border-border bg-popover px-1.5 py-0.5 text-[10px] font-bold text-popover-foreground opacity-0 shadow-card transition-opacity duration-200 group-hover:opacity-100">
                    {val}
                  </span>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${height}%` }}
                    transition={{ duration: 0.6, delay: 0.05 * i, ease: "easeOut" }}
                    whileHover={{ scaleY: 1.06 }}
                    style={{ transformOrigin: "bottom" }}
                    className={`w-full max-w-7 rounded-lg ${
                      val > 0 ? "bg-gradient-nova shadow-card" : "bg-secondary"
                    } ${day.isToday ? "ring-2 ring-primary/40 ring-offset-2 ring-offset-card" : ""}`}
                  />
                </div>
                <span
                  className={`text-[10px] font-semibold ${
                    day.isToday ? "text-primary" : "text-muted-foreground"
                  }`}
                >
                  {day.weekday}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3">
          <div className="flex gap-1">
            {weekDays.map((day, i) => {
              const count = weekActivity?.[i] ?? 0;
              const active = count > 0;
              return (
                <motion.span
                  key={day.key}
                  title={`${day.weekday} ${day.dayNum} — ${count} ${count === 1 ? "activity" : "activities"}`}
                  whileHover={{ scale: 1.18, y: -2 }}
                  transition={{ type: "spring", stiffness: 400, damping: 22 }}
                  className={`grid h-7 w-7 cursor-default place-items-center rounded-full text-[10px] font-semibold transition-colors ${
                    day.isToday
                      ? "bg-gradient-nova text-white shadow-glow"
                      : active
                        ? "bg-accent/15 text-accent"
                        : "bg-secondary text-muted-foreground"
                  }`}
                >
                  {day.dayNum}
                </motion.span>
              );
            })}
          </div>
          <div className="text-right">
            <div className="font-display text-lg font-bold tabular-nums leading-none">{totalActivity}</div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">activities</div>
          </div>
        </div>
      </section>
    ),

    progress: (
      <section className="glass shadow-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-card">
            <Target className="h-4 w-4" />
          </span>
          <h2 className="font-display text-sm font-bold">Overall progress</h2>
        </div>
        <div className="relative mx-auto mt-4 h-36 w-36">
          <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90" aria-hidden="true">
            <circle cx="64" cy="64" r={ringRadius} strokeWidth="10" className="fill-none stroke-secondary" />
            <motion.circle
              cx="64"
              cy="64"
              r={ringRadius}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={ringCirc}
              initial={{ strokeDashoffset: ringCirc }}
              animate={{ strokeDashoffset: ringOffset }}
              transition={{ duration: 1.1, ease: "easeOut" }}
              className="fill-none"
              style={{ stroke: "var(--accent)" }}
            />
          </svg>
          <div className="absolute inset-0 grid place-items-center">
            <div className="text-center">
              <div className="font-display text-3xl font-bold tabular-nums">
                <AnimatedNumber value={avgProgress} suffix="%" />
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                avg progress
              </div>
            </div>
          </div>
        </div>
        <p className="mt-3 text-center text-xs text-muted-foreground">
          {completedCourses} of {enrollments?.length ?? 0}{" "}
          {enrollments?.length === 1 ? "course" : "courses"} completed
        </p>
      </section>
    ),

    achievements: (
      <section className="glass shadow-card rounded-3xl p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-card">
              <Award className="h-4 w-4" />
            </span>
            <h2 className="font-display text-sm font-bold">Achievements</h2>
          </div>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
            {unlockedCount}/{achievements.length}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {achievements.map((ach) => {
            const Icon = ach.icon;
            const isNew = celebrating.includes(ach.id);
            return (
              <motion.div
                key={ach.id}
                title={`${ach.label} — ${ach.desc}`}
                className={`relative flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition ${
                  ach.unlocked
                    ? "border-primary/25 bg-gradient-to-br from-primary/10 to-accent/10 text-primary"
                    : "border-border bg-secondary/50 text-muted-foreground/50"
                }`}
                animate={
                  isNew
                    ? { scale: [1, 1.18, 1], rotate: [0, -5, 5, 0] }
                    : { scale: 1, rotate: 0 }
                }
                transition={isNew ? { duration: 0.75, ease: "easeOut" } : { duration: 0.2 }}
              >
                {/* Unlock celebration burst */}
                {isNew && (
                  <>
                    <motion.span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-xl bg-primary/35"
                      initial={{ scale: 0.85, opacity: 0.85 }}
                      animate={{ scale: 1.8, opacity: 0 }}
                      transition={{ duration: 0.9, ease: "easeOut" }}
                    />
                    <Sparkles
                      aria-hidden="true"
                      className="absolute -right-1 -top-1 h-3.5 w-3.5 text-amber-400"
                    />
                  </>
                )}
                <Icon className="h-4 w-4" />
                <span className="w-full truncate text-[9px] font-semibold leading-tight">{ach.label}</span>
              </motion.div>
            );
          })}
        </div>
      </section>
    ),

    leaderboard:
      leaderboard && leaderboard.length > 0 ? (
        <section className="glass shadow-card rounded-3xl p-5 sm:p-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-amber-400 to-yellow-500 text-white shadow-card">
                <Trophy className="h-4 w-4" />
              </span>
              <h2 className="font-display text-sm font-bold">Leaderboard</h2>
            </div>
            <Link to="/leaderboard" className="text-xs font-semibold text-primary hover:underline">
              Full →
            </Link>
          </div>
          <ol className="space-y-1.5">
            {leaderboard.map((row, i) => {
              const isMe = row.user_id === userId;
              const medal = ["🥇", "🥈", "🥉"][i] ?? `${i + 1}`;
              return (
                <li
                  key={row.user_id}
                  className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm ${
                    isMe ? "bg-primary/10 ring-1 ring-primary/20" : ""
                  }`}
                >
                  <span className="w-6 text-center text-sm font-bold tabular-nums">{medal}</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {row.display_name || "Learner"}
                    {isMe && (
                      <span className="ml-1.5 rounded-full bg-primary/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-primary">
                        You
                      </span>
                    )}
                  </span>
                  <span className="text-xs font-bold tabular-nums text-primary">{row.total_xp} XP</span>
                </li>
              );
            })}
          </ol>
        </section>
      ) : null,
  };

  return (
    <MotionConfig reducedMotion="never">
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        
        {/* Profile failed banner */}
        {profileFailed && (
          <div
            role="alert"
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm"
          >
            <span className="text-foreground">
              Some profile details couldn&apos;t be loaded right now.
            </span>
            <Button variant="outline" size="sm" className="rounded-xl" onClick={() => void profileQuery.refetch()}>
              Try again
            </Button>
          </div>
        )}

        {/* ============================================================ HERO */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="relative glass-strong shadow-elevated rounded-3xl p-6 sm:p-8 overflow-hidden"
        >
          {/* Canvas particle field */}
          <ParticleField className="pointer-events-none absolute inset-0 h-full w-full opacity-70" />

          {/* Floating AI orb */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute right-4 top-4 h-16 w-16 rounded-full bg-gradient-to-br from-primary via-accent to-fuchsia-500 opacity-80 shadow-glow sm:right-6 sm:top-6 sm:h-20 sm:w-20"
            animate={{ y: [0, -8, 0], scale: [1, 1.06, 1] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          >
            <span className="absolute inset-1.5 rounded-full bg-white/25 blur-md" />
            <span className="absolute inset-3 rounded-full border border-white/40" />
            <Sparkles className="absolute inset-0 m-auto h-6 w-6 text-white drop-shadow sm:h-7 sm:w-7" />
            <span className="absolute -inset-3 -z-10 rounded-full bg-primary/30 blur-2xl" />
          </motion.div>

          {/* Decorative aurora orbs */}
          <div
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-nova/15 blur-3xl animate-aurora"
          />
          <div
            className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-accent/15 blur-3xl animate-aurora"
            style={{ animationDelay: "-6s" }}
          />

          <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
            <div className="flex min-w-0 items-start gap-4 sm:gap-5">
              <div className="relative shrink-0">
                <PlayerAvatar cosmetics={cosmetics} name={displayName} photoUrl={photoUrl} size="xl" />
                <span
                  className="absolute -bottom-1 -right-1 z-30 grid h-7 min-w-7 place-items-center rounded-full bg-gradient-nova px-1.5 text-[11px] font-bold text-white shadow-glow ring-2 ring-card"
                  title={`Level ${level}`}
                >
                  {level}
                </span>
              </div>
              <div className="min-w-0 pt-0.5">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-accent">{greeting()}</p>
                <h1 className="mt-1 truncate font-display text-2xl font-bold leading-tight sm:text-3xl lg:text-4xl">
                  <span className="text-gradient-nova text-gradient-reveal">{displayName}</span>
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <PlayerNameplate cosmetics={cosmetics} />
                  {streak > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-orange-600">
                      <Flame className="h-3 w-3" /> {streak}-day streak
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">Ready to start a new streak?</span>
                  )}
                </div>
                <div className="mt-3 max-w-xs">
                  <div className="mb-1 flex justify-between text-[11px] font-medium text-muted-foreground">
                    <span>Level {level}</span>
                    <span>{xpInLevel}/100 XP</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-secondary">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${xpInLevel}%` }}
                      transition={{ type: "spring", stiffness: 300, damping: 30, duration: 0.9 }}
                      className="h-full rounded-full bg-gradient-nova"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Dynamic welcome panel with magnetic buttons + theme picker */}
            <motion.div
              className="flex flex-col gap-3"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.15, ease: "easeOut" }}
            >
              <div className="flex flex-col gap-2.5 sm:flex-row lg:flex-col">
                <Link
                  to="/ai-tutor"
                  className="group inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-nova px-5 py-3 text-sm font-semibold text-nova-foreground magnetic-btn ripple transition-transform hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Sparkles className="h-4 w-4 transition-transform group-hover:rotate-12" /> Ask AI Tutor
                </Link>
                <Link
                  to="/courses"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-border bg-card px-5 py-3 text-sm font-semibold text-foreground magnetic-btn ripple transition-colors hover:border-primary/40 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <BookOpen className="h-4 w-4" /> Browse courses
                </Link>
                <Link
                  to="/study-planner"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-border bg-card px-5 py-3 text-sm font-semibold text-foreground magnetic-btn ripple transition-colors hover:border-primary/40 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Clock className="h-4 w-4" /> Study planner
                </Link>
                <Link
                  to="/interactive-studio"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-nova px-5 py-3 text-sm font-semibold text-nova-foreground magnetic-btn ripple transition-transform hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Brain className="h-4 w-4" /> Interactive Studio
                </Link>
              </div>

              {/* Theme picker — persisted to Supabase (user_loadout.theme) + applied by GameSync */}
              <div
                className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/60 bg-card/60 p-2"
                role="group"
                aria-label="Colour theme"
              >
                <span className="pl-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  Theme
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {THEME_OPTIONS.map((option) => {
                    const equipped = option.code === activeTheme;
                    const loading = themeBusy === option.code;
                    return (
                      <button
                        key={option.code}
                        type="button"
                        title={option.label}
                        aria-label={`Apply ${option.label} theme`}
                        aria-pressed={equipped}
                        disabled={themeBusy !== null && !loading}
                        onClick={() => void changeTheme(option.code)}
                        className={`relative grid h-7 w-7 place-items-center rounded-full ring-offset-2 ring-offset-card transition-all duration-200 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-60 ${
                          equipped ? "scale-110 ring-2 ring-primary" : "ring-1 ring-border/70"
                        }`}
                        style={{ background: option.swatch }}
                      >
                        {loading ? (
                          <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/80 border-t-transparent" />
                        ) : (
                          equipped && (
                            <CheckCircle2
                              aria-hidden="true"
                              className="h-3.5 w-3.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]"
                            />
                          )
                        )}
                      </button>
                    );
                  })}
                </div>
                <span className="ml-auto pr-1 text-[11px] font-semibold text-foreground/80">
                  {THEME_OPTIONS.find((o) => o.code === activeTheme)?.label ?? "Navy Classic"}
                </span>
              </div>
            </motion.div>
          </div>
        </motion.section>

        {/* =========================================================== STATS */}
        <section className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" aria-label="Your stats">
          {stats.map((stat, i) => (
            <TiltCard
              key={stat.label}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.06 * i, ease: "easeOut" }}
              className="glass shadow-card group relative overflow-hidden rounded-2xl p-4 sm:p-5"
            >
              <div
                className={`pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-gradient-to-br ${stat.tone} opacity-10 blur-2xl transition-opacity duration-300 group-hover:opacity-30`}
              />
              <span
                className={`relative grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br ${stat.tone} text-white shadow-card`}
              >
                <stat.icon className="h-5 w-5" />
              </span>
              <div className="relative mt-3 font-display text-2xl font-bold tabular-nums sm:text-3xl">
                <AnimatedNumber value={stat.value} suffix={stat.suffix} />
              </div>
              <div className="relative mt-0.5 text-xs font-semibold text-foreground/85">{stat.label}</div>
              <div className="relative truncate text-[11px] text-muted-foreground">{stat.sub}</div>
            </TiltCard>
          ))}
        </section>

        {/* ============================================== QUOTE + CURIOSITY */}
        <section className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="glass shadow-card relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-5">
            <Quote className="pointer-events-none absolute -right-1 -top-1 h-16 w-16 text-nova/10" />
            <div className="relative">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-nova">Quote of the day</p>
              <p className="mt-2 font-display text-base font-medium leading-snug text-foreground/90">
                {quote ? `“${quote.q}”` : "\u00A0"}
              </p>
            </div>
            <p className="relative mt-3 text-xs font-medium text-muted-foreground">
              — {quote?.a ?? ""}
            </p>
          </div>

          <div className="glass shadow-card relative flex h-full flex-col justify-between rounded-2xl p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
                  <Lightbulb className="h-3.5 w-3.5" /> Curiosity corner
                </p>
                {fact && (
                  <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">
                    {fact.category}
                  </span>
                )}
              </div>
              {fact ? (
                <>
                  <h2 className="mt-2 font-display text-base font-bold leading-snug">{fact.title}</h2>
                  <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{fact.content}</p>
                </>
              ) : (
                <div className="mt-3 space-y-2" aria-hidden="true">
                  <div className="h-4 w-2/3 animate-pulse rounded bg-secondary" />
                  <div className="h-3 w-full animate-pulse rounded bg-secondary" />
                  <div className="h-3 w-4/5 animate-pulse rounded bg-secondary" />
                </div>
              )}
            </div>
            <div className="mt-4 flex items-center justify-between gap-2">
              {fact?.source_url ? (
                <a
                  href={fact.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-primary"
                >
                  <ExternalLink className="h-3 w-3" /> Source
                </a>
              ) : (
                <span />
              )}
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl"
                onClick={() => void showNextFact()}
                disabled={factBusy}
              >
                <Shuffle className={`mr-1.5 h-3.5 w-3.5 ${factBusy ? "animate-spin" : ""}`} /> Surprise me
              </Button>
            </div>
          </div>
        </section>

        {/* ======================================================== MAIN GRID */}
        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* ---------------- Left column ---------------- */}
          <div className="min-w-0 space-y-6 xl:col-span-2">
            {/* Continue learning */}
            <section className="glass shadow-card rounded-3xl p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold">Continue learning</h2>
                  <p className="text-xs text-muted-foreground">Pick up where you left off</p>
                </div>
                <Link
                  to="/courses"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {enrollments && enrollments.length > 0 ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {enrollments.slice(0, 4).map((e) => (
                    <Link
                      key={e.id}
                      to="/courses/$slug"
                      params={{ slug: e.slug }}
                      className="group relative overflow-hidden rounded-2xl border border-border bg-card p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-card"
                    >
                      <div className="flex items-start gap-3">
                        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-secondary text-2xl">
                          {e.emoji ?? "📘"}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="line-clamp-2 font-semibold leading-snug">{e.title}</div>
                          <div className="mt-0.5 text-[11px] text-muted-foreground">{e.category}</div>
                        </div>
                        <Play className="mt-0.5 h-4 w-4 shrink-0 text-primary opacity-0 transition-opacity group-hover:opacity-100" />
                      </div>
                      <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${e.progress}%` }}
                          transition={{ duration: 0.8, ease: "easeOut" }}
                          className="h-full rounded-full bg-gradient-nova"
                        />
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px]">
                        <span className="font-medium text-muted-foreground">{e.progress}% complete</span>
                        {e.progress >= 100 && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[color:var(--success)]">
                            <CheckCircle2 className="h-3 w-3" /> Done
                          </span>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="mt-4 flex flex-col items-center rounded-2xl border border-dashed border-border bg-card/50 px-4 py-8 text-center">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-nova text-white shadow-glow">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <p className="mt-3 font-semibold">You haven&apos;t enrolled in a course yet</p>
                  <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                    Browse the catalog and pick something that sparks your curiosity.
                  </p>
                  <Link
                    to="/courses"
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-4 py-2.5 text-sm font-semibold text-nova-foreground shadow-glow transition-transform hover:scale-[1.03]"
                  >
                    Explore courses <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              )}
            </section>

            {/* Next up */}
            {todaysLessons && todaysLessons.length > 0 && (
              <section className="glass shadow-card rounded-3xl p-5 sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold">Next up</h2>
                    <p className="text-xs text-muted-foreground">Your next lesson from each course</p>
                  </div>
                  <Link
                    to="/courses"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    View all <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <div className="space-y-2">
                  {todaysLessons.map((lesson, i) => (
                    <Link
                      key={lesson.id}
                      to="/courses/$slug"
                      params={{ slug: lesson.courseSlug }}
                      className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-card"
                    >
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-nova text-lg text-white shadow-card">
                        {lesson.emoji ?? i + 1}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">{lesson.title}</div>
                        <div className="truncate text-[11px] text-muted-foreground">{lesson.courseTitle}</div>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-all group-hover:translate-x-0.5 group-hover:text-primary" />
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* Explore new — recommendations personalise to enrolled categories */}
            {recommendedCourses.length > 0 && (
              <section className="glass shadow-card rounded-3xl p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold">Recommended for you</h2>
                    <p className="text-xs text-muted-foreground">
                      {enrolledCategories.size > 0
                        ? `Picked from your ${[...enrolledCategories].slice(0, 2).join(" & ")} interests`
                        : "Featured courses picked to spark your curiosity"}
                    </p>
                  </div>
                  <Link
                    to="/courses"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    Browse all <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {recommendedCourses.slice(0, 6).map((c) => {
                    const forYou = enrolledCategories.has(c.category);
                    return (
                    <TiltCard key={c.id} className="h-full">
                      <Link
                        to="/courses/$slug"
                        params={{ slug: c.slug }}
                        className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card p-4 transition-colors duration-300 hover:border-primary/40 hover:shadow-card"
                      >
                        <div
                          className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-15 blur-2xl transition-opacity group-hover:opacity-35"
                          style={{ background: c.color ?? "var(--accent)" }}
                        />
                        <div className="relative flex h-full flex-col">
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-3xl">{c.emoji ?? "📘"}</div>
                            {forYou && (
                              <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-primary">
                                For you
                              </span>
                            )}
                          </div>
                          <h3 className="mt-2 line-clamp-2 font-display text-base font-bold leading-snug">
                            {c.title}
                          </h3>
                          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{c.description}</p>
                          <div className="mt-auto flex items-center gap-2 pt-3 text-[10px] text-muted-foreground">
                            <span className="rounded-md bg-secondary px-1.5 py-0.5 font-medium">{c.level}</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" /> {c.duration_hours ?? 10}h
                            </span>
                            <span className="ml-auto inline-flex items-center gap-0.5 font-semibold text-primary opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100 -translate-x-1">
                              View <ArrowRight className="h-3 w-3" />
                            </span>
                          </div>
                        </div>
                      </Link>
                    </TiltCard>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Recent notes */}
            {recentNotes && recentNotes.length > 0 && (
              <section className="glass shadow-card rounded-3xl p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold">Recent notes</h2>
                    <p className="text-xs text-muted-foreground">Your latest thoughts from lessons</p>
                  </div>
                  <Link
                    to="/notebook"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    Notebook <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {recentNotes.map((note) => {
                      const body = (
                        <>
                          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                            <StickyNote className="h-3 w-3" /> {note.lessonTitle}
                          </div>
                          <p className="mt-2 line-clamp-3 text-sm text-foreground/85">{note.content}</p>
                          <p className="mt-2 text-[10px] text-muted-foreground">
                            {new Date(note.updatedAt).toLocaleDateString()}
                          </p>
                        </>
                      );
                      const cardClass =
                        "block rounded-2xl border border-border bg-card p-4 transition-all duration-300";
                      return note.courseSlug ? (
                        <Link
                          key={note.id}
                          to="/courses/$slug"
                          params={{ slug: note.courseSlug }}
                          className={`${cardClass} hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-card`}
                        >
                          {body}
                        </Link>
                      ) : (
                        <div key={note.id} className={cardClass}>
                          {body}
                        </div>
                      );
                  })}
                </div>
              </section>
            )}
          </div>

          {/* ---------------- Right rail (drag the grip handle to reorder) ---------------- */}
          <aside aria-label="Study widgets">
            <Reorder.Group
              axis="y"
              values={widgetOrder}
              onReorder={(next) => setWidgetOrder(normalizeWidgetOrder(next))}
              className="space-y-6"
            >
              {widgetOrder.map((id) =>
                railWidgets[id] ? (
                  <DraggableWidget key={id} id={id}>
                    {railWidgets[id]}
                  </DraggableWidget>
                ) : null,
              )}
            </Reorder.Group>
          </aside>
        </div>
      </main>

      {/* Floating AI assistant shortcut */}
      <motion.div
        className="fixed bottom-5 right-5 z-40"
        initial={{ opacity: 0, scale: 0.8, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ delay: 0.4, type: "spring", stiffness: 260, damping: 20 }}
      >
        <Link
          to="/ai-tutor"
          aria-label="Open AI Tutor assistant"
          title="Ask the AI Tutor"
          className="group relative inline-flex items-center gap-2 rounded-full bg-gradient-nova px-4 py-3 text-sm font-semibold text-nova-foreground shadow-glow ring-1 ring-white/20 transition-transform duration-200 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border border-white/40"
            animate={{ scale: [1, 1.28, 1], opacity: [0.65, 0, 0.65] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: "easeOut" }}
          />
          <Sparkles className="h-4 w-4 transition-transform group-hover:rotate-12" />
          <span className="hidden sm:inline">AI Tutor</span>
        </Link>
      </motion.div>
    </MotionConfig>
  );
}