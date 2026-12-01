import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { getLeaderboard } from "@/lib/quiz.functions";

import { motion } from "motion/react";
import {
  Flame,
  Zap,
  Coins,
  BookOpen,
  Sparkles,
  ArrowRight,
  Trophy,
  Target,
  StickyNote,
  Award,
  Calendar as CalendarIcon,
  Rocket,
  Quote,
  TrendingUp,
  CheckCircle2,
  Play,
  ExternalLink,
  Shuffle,
} from "lucide-react";
import { StudyTimer } from "@/components/StudyTimer";
import { Button } from "@/components/ui/button";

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

const QUOTES = [
  { q: "The expert in anything was once a beginner.", a: "Helen Hayes" },
  { q: "Learning never exhausts the mind.", a: "Leonardo da Vinci" },
  { q: "Live as if you were to die tomorrow. Learn as if you were to live forever.", a: "Mahatma Gandhi" },
  { q: "The beautiful thing about learning is that no one can take it away from you.", a: "B.B. King" },
  { q: "Education is the passport to the future.", a: "Malcolm X" },
  { q: "Tell me and I forget. Teach me and I remember. Involve me and I learn.", a: "Benjamin Franklin" },
  { q: "An investment in knowledge pays the best interest.", a: "Benjamin Franklin" },
];

const CURIOSITY_FACTS = [
  {
    title: "A Venus day outlasts its year",
    fact: "Venus takes about 243 Earth days to rotate once, but only about 225 Earth days to orbit the Sun.",
    source: "NASA · Venus facts",
    url: "https://science.nasa.gov/venus/venus-facts/",
  },
  {
    title: "The Moon is slowly moving away",
    fact: "Laser measurements show the Moon is receding from Earth by roughly 3.8 centimetres each year.",
    source: "NASA · Moon facts",
    url: "https://science.nasa.gov/moon/facts/",
  },
  {
    title: "Saturn would float in water",
    fact: "Saturn's average density is lower than water's. The comparison is theoretical: no ocean could hold a planet-sized Saturn.",
    source: "NASA · Saturn facts",
    url: "https://science.nasa.gov/saturn/facts/",
  },
  {
    title: "Mars has a giant volcano",
    fact: "Olympus Mons rises about 22 kilometres above the surrounding plains, making it the tallest volcano in the Solar System we know of.",
    source: "NASA · Mars facts",
    url: "https://science.nasa.gov/mars/facts/",
  },
  {
    title: "Neptune has supersonic winds",
    fact: "Some winds on Neptune reach around 2,000 kilometres per hour—faster than the speed of sound in Earth's atmosphere.",
    source: "NASA · Neptune facts",
    url: "https://science.nasa.gov/neptune/facts/",
  },
];

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Still up";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 22) return "Good evening";
  return "Good night";
}

function Dashboard() {
  const queryClient = useQueryClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string>("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [curiosityIndex, setCuriosityIndex] = useState(0);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data, error }) => {
      if (error) setAuthError(`Your account could not be verified: ${error.message}`);
      setUserId(data.user?.id ?? null);
      setDisplayName(
        (data.user?.user_metadata?.full_name as string) ||
          (data.user?.email as string)?.split("@")[0] ||
          "Learner",
      );
      setAvatarUrl((data.user?.user_metadata?.avatar_url as string) ?? null);
      setAuthReady(true);
    }).catch((error: unknown) => {
      setAuthError(error instanceof Error ? `Your account could not be verified: ${error.message}` : "Your account could not be verified.");
      setAuthReady(true);
    });
  }, []);

  const quote = useMemo(() => {
    const idx = Math.floor(Date.now() / (1000 * 60 * 60 * 24)) % QUOTES.length;
    return QUOTES[idx];
  }, []);
  const curiosity = CURIOSITY_FACTS[curiosityIndex];

  const { data: profile } = useQuery({
    queryKey: ["profile", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId ?? "")
        .maybeSingle();
      if (error) throw new Error(`Profile could not be loaded: ${error.message}`);
      return data;
    },
  });

  const { data: enrollments } = useQuery({
    queryKey: ["enrollments", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("enrollments")
        .select("id, course_id, progress_percent, enrolled_at, courses!inner(id, slug, title, emoji, category, deleted_at)")
        .eq("user_id", userId ?? "")
        .is("courses.deleted_at", null)
        .order("enrolled_at", { ascending: false });
      if (error) throw new Error(`Enrolled courses could not be loaded: ${error.message}`);
      return data ?? [];
    },
  });

  const { data: featured } = useQuery({
    queryKey: ["featured-courses"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("*")
        .eq("is_featured", true)
        .is("deleted_at", null)
        .order("sort_order");
      if (error) throw new Error(`Featured courses could not be loaded: ${error.message}`);
      return data ?? [];
    },
  });

  // Today's lessons = next incomplete lessons across enrolled courses
  const { data: todaysLessons } = useQuery({
    queryKey: ["todays-lessons", userId, enrollments?.length],
    enabled: !!userId && !!enrollments,
    queryFn: async () => {
      if (!enrollments || enrollments.length === 0) return [];
      const courseIds = enrollments.map((e) => e.course_id);
      const { data: lessons, error: lessonsError } = await supabase
        .from("lessons")
        .select("id, title, course_id, sort_order")
        .in("course_id", courseIds)
        .order("sort_order");
      if (lessonsError) throw new Error(`Today's lessons could not be loaded: ${lessonsError.message}`);
      const { data: done, error: doneError } = await supabase
        .from("lesson_progress")
        .select("lesson_id")
        .eq("user_id", userId ?? "");
      if (doneError) throw new Error(`Lesson progress could not be loaded: ${doneError.message}`);
      const doneSet = new Set((done ?? []).map((d) => d.lesson_id));
      const byCourse = new Map<string, { id: string; title: string; course_id: string }>();
      for (const l of lessons ?? []) {
        if (doneSet.has(l.id)) continue;
        if (!byCourse.has(l.course_id)) byCourse.set(l.course_id, l);
      }
      const courseMap = new Map(enrollments.map((e) => [e.course_id, e.courses]));
      return Array.from(byCourse.values())
        .slice(0, 4)
        .map((l) => ({ ...l, course: courseMap.get(l.course_id) }))
        .filter((l) => l.course);
    },
  });

  const { data: recentNotes } = useQuery({
    queryKey: ["recent-notes", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lesson_notes")
        .select("id, content, updated_at, lesson_id, lessons(title, course_id, courses(slug, title))")
        .eq("user_id", userId ?? "")
        .order("updated_at", { ascending: false })
        .limit(4);
      if (error) throw new Error(`Recent notes could not be loaded: ${error.message}`);
      return data ?? [];
    },
  });

  const getLeaderboardFn = useServerFn(getLeaderboard);
  const { data: leaderboard } = useQuery({
    queryKey: ["dashboard-leaderboard"],
    queryFn: async () => {
      const rows = await getLeaderboardFn({ data: { limit: 5 } });
      return rows ?? [];
    },
  });


  const { data: quizStats } = useQuery({
    queryKey: ["quiz-stats", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_attempts")
        .select("score, total, created_at")
        .eq("user_id", userId ?? "")
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw new Error(`Quiz results could not be loaded: ${error.message}`);
      return data ?? [];
    },
  });

  const xp = profile?.xp ?? 0;
  const coins = profile?.coins ?? 0;
  const streak = profile?.streak ?? 0;
  const level = Math.floor(xp / 100) + 1;
  const xpInLevel = xp % 100;

  const completedCourses = (enrollments ?? []).filter((e) => e.progress_percent === 100).length;
  const totalLessonsDone = (enrollments ?? []).reduce((sum, e) => sum + (e.progress_percent ?? 0), 0);
  const avgQuiz =
    quizStats && quizStats.length > 0
      ? Math.round(
          (quizStats.reduce((s, a) => s + (a.total ? a.score / a.total : 0), 0) /
            quizStats.length) *
            100,
        )
      : 0;

  // Achievements from real data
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

  // Learning week (last 7 days) — real data from lesson_progress + quiz_attempts
  const { data: weekActivity } = useQuery({
    queryKey: ["week-activity", userId],
    enabled: !!userId,
    queryFn: async () => {
      const since = new Date();
      since.setDate(since.getDate() - 6);
      since.setHours(0, 0, 0, 0);
      const [{ data: lp }, { data: qa }] = await Promise.all([
        supabase
          .from("lesson_progress")
          .select("completed_at")
          .eq("user_id", userId ?? "")
          .gte("completed_at", since.toISOString()),
        supabase
          .from("quiz_attempts")
          .select("created_at")
          .eq("user_id", userId ?? "")
          .gte("created_at", since.toISOString()),
      ]);
      if (!lp && !qa) throw new Error("Learning activity could not be loaded from your account.");
      const buckets = Array(7).fill(0);
      const key = (d: string) => {
        const dt = new Date(d);
        const diff = Math.floor((dt.getTime() - since.getTime()) / 86400000);
        return Math.max(0, Math.min(6, diff));
      };
      (lp ?? []).forEach((r) => r.completed_at && buckets[key(r.completed_at)]++);
      (qa ?? []).forEach((r) => r.created_at && buckets[key(r.created_at)]++);
      return buckets;
    },
  });

  const weekLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const today = new Date();
  const todayIdx = (today.getDay() + 6) % 7;
  const maxAct = Math.max(1, ...(weekActivity ?? [1]));

  const loading = !authReady || (!!userId && (
    profile === undefined || enrollments === undefined || featured === undefined ||
    quizStats === undefined || weekActivity === undefined
  ));
  const dashboardError = authError ?? [
    profileQueryError(["profile", userId]),
    profileQueryError(["enrollments", userId]),
    profileQueryError(["featured-courses"]),
    profileQueryError(["quiz-stats", userId]),
    profileQueryError(["week-activity", userId]),
  ].find(Boolean) ?? null;
  function profileQueryError(key: (string | null)[]) {
    const query = queryClient.getQueryState(key);
    return query?.status === "error" ? (query.error instanceof Error ? query.error.message : `${key[0]} request failed`) : null;
  }

  if (loading) return <main className="mx-auto grid min-h-[60vh] max-w-7xl place-items-center px-4"><div className="text-center"><div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" /><p className="mt-3 text-sm text-muted-foreground">Loading your learning dashboard…</p></div></main>;
  if (dashboardError) return <main className="mx-auto max-w-3xl px-4 py-16"><section role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-6"><h1 className="font-display text-xl font-bold">Dashboard data could not be loaded</h1><p className="mt-2 text-sm text-muted-foreground">{dashboardError}</p><button onClick={() => window.location.reload()} className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Try again</button></section></main>;
  if (!userId) return <main className="mx-auto max-w-3xl px-4 py-16"><section role="alert" className="rounded-xl border border-border p-6"><h1 className="font-display text-xl font-bold">No signed-in learner found</h1><p className="mt-2 text-sm text-muted-foreground">Sign in again to view your learning dashboard.</p></section></main>;

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Hero greeting */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-strong shadow-elevated relative overflow-hidden rounded-3xl p-6 sm:p-8"
      >
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent/20 blur-3xl animate-aurora" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-72 w-72 rounded-full bg-primary/20 blur-3xl animate-aurora" />
        <div className="relative grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <div className="flex min-w-0 items-start gap-4">
            <div className="relative shrink-0">
              <div className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-nova text-xl font-bold text-white shadow-glow ring-4 ring-white">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={displayName} className="h-full w-full rounded-2xl object-cover" />
                ) : (
                  displayName.slice(0, 1).toUpperCase()
                )}
              </div>
              <div className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full bg-accent text-[10px] font-bold text-white ring-2 ring-white">
                {level}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-accent">
                {greeting()}
              </div>
              <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl md:text-4xl">
                <span className="text-shimmer">{displayName}</span>
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {streak > 0 ? (
                  <>
                    <Flame className="mr-1 inline h-3.5 w-3.5 text-orange-500" />
                    {streak}-day streak · keep it going!
                  </>
                ) : (
                  "Ready to start a new streak?"
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/ai-tutor"
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-nova px-5 py-3 text-sm font-semibold text-white shadow-glow transition hover:scale-105"
            >
              <Sparkles className="h-4 w-4" /> Ask AI Tutor
            </Link>
            <Link
              to="/courses"
              className="inline-flex items-center gap-2 rounded-2xl border border-border bg-white px-5 py-3 text-sm font-semibold text-primary transition hover:bg-hover"
            >
              <BookOpen className="h-4 w-4" /> Browse courses
            </Link>
          </div>
        </div>

        {/* Daily quote strip */}
        <div className="relative mt-6 flex items-start gap-3 rounded-2xl border border-accent/20 bg-accent/5 p-4">
          <Quote className="h-4 w-4 shrink-0 text-accent" />
          <div className="min-w-0">
            <div className="text-sm italic text-foreground/85">"{quote.q}"</div>
            <div className="mt-0.5 text-xs text-muted-foreground">— {quote.a}</div>
          </div>
        </div>
      </motion.section>

      {curiosity && (
        <section className="glass shadow-card mt-4 flex flex-col gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between" aria-label="Curiosity surprise">
          <div className="flex min-w-0 items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase text-accent">Curiosity · surprise me</p>
              <h2 className="mt-1 font-display text-base font-bold">{curiosity.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{curiosity.fact}</p>
              <a className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline" href={curiosity.url} target="_blank" rel="noreferrer">
                {curiosity.source}<ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
          <Button
            variant="outline"
            className="shrink-0 self-start sm:self-center"
            onClick={() => setCuriosityIndex((current) => {
              const count = CURIOSITY_FACTS.length;
              if (count < 2) return 0;
              const offset = Math.floor(Math.random() * (count - 1)) + 1;
              return (current + offset) % count;
            })}
          >
            <Shuffle className="mr-2 h-4 w-4" />Surprise me
          </Button>
        </section>
      )}

      {/* Stats */}
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { icon: Zap, label: "XP", value: xp, sub: `Lvl ${level} · ${xpInLevel}/100`, tone: "from-blue-500 to-indigo-600" },
          { icon: Coins, label: "Coins", value: coins, sub: "Currency", tone: "from-amber-400 to-orange-500" },
          { icon: Flame, label: "Streak", value: `${streak}d`, sub: streak > 0 ? "Keep going!" : "Start today", tone: "from-orange-500 to-rose-500" },
          { icon: Target, label: "Quiz avg", value: `${avgQuiz}%`, sub: `${quizStats?.length ?? 0} attempts`, tone: "from-emerald-500 to-teal-600" },
        ].map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 * i }}
            className="glass shadow-card group rounded-2xl p-4 transition hover:-translate-y-1"
          >
            <div className={`inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${s.tone} text-white shadow-glow`}>
              <s.icon className="h-4 w-4" />
            </div>
            <div className="mt-3 font-display text-2xl font-bold tabular-nums">{s.value}</div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{s.label}</div>
            <div className="text-[10px] text-muted-foreground/80">{s.sub}</div>
          </motion.div>
        ))}
      </div>

      {/* Main grid */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Left column */}
        <div className="space-y-6 lg:col-span-2">
          {/* Continue learning */}
          {enrollments && enrollments.length > 0 && (
            <section className="glass shadow-card rounded-3xl p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold">Continue learning</h2>
                  <p className="text-xs text-muted-foreground">Pick up where you left off</p>
                </div>
                <Link to="/courses" className="text-xs font-semibold text-accent hover:underline">
                  View all →
                </Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {enrollments.slice(0, 4).map((e) => (
                  <Link
                    key={e.id}
                    to="/courses/$slug"
                    params={{ slug: e.courses.slug }}
                    className="group relative overflow-hidden rounded-2xl border border-border bg-white p-4 transition hover:border-accent/50 hover:shadow-glow"
                  >
                    <div className="flex items-start gap-3">
                      <div className="text-3xl">{e.courses.emoji}</div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold">{e.courses.title}</div>
                        <div className="text-[11px] text-muted-foreground">{e.courses.category}</div>
                      </div>
                      <Play className="h-4 w-4 shrink-0 text-accent opacity-0 transition group-hover:opacity-100" />
                    </div>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all"
                        style={{ width: `${e.progress_percent}%` }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px]">
                      <span className="font-medium text-muted-foreground">{e.progress_percent}% complete</span>
                      {e.progress_percent === 100 && (
                        <span className="inline-flex items-center gap-1 text-success">
                          <CheckCircle2 className="h-3 w-3" /> Done
                        </span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Today's lessons */}
          {todaysLessons && todaysLessons.length > 0 && (
            <section className="glass shadow-card rounded-3xl p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold">Today's lessons</h2>
                  <p className="text-xs text-muted-foreground">Suggested next steps</p>
                </div>
              </div>
              <div className="space-y-2">
                {todaysLessons.map((l, i) => (
                  <Link
                    key={l.id}
                    to="/courses/$slug"
                    params={{ slug: (l.course as { slug?: string })?.slug ?? "" }}
                    className="group flex items-center gap-3 rounded-xl border border-border bg-white p-3 transition hover:border-accent/50 hover:bg-hover"
                  >
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gradient-nova text-xs font-bold text-white">
                      {i + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{l.title}</div>
                      <div className="truncate text-[11px] text-muted-foreground">
                        {(l.course as { title?: string })?.title}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-1 group-hover:text-accent" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Featured courses */}
          {featured && featured.length > 0 && (
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-lg font-bold">Explore new</h2>
                <Link to="/courses" className="text-xs font-semibold text-accent hover:underline">
                  Browse all →
                </Link>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {featured.slice(0, 3).map((c) => (
                  <Link
                    key={c.id}
                    to="/courses/$slug"
                    params={{ slug: c.slug }}
                    className="glass shadow-card group relative overflow-hidden rounded-2xl p-5 transition hover:-translate-y-1"
                  >
                    <div
                      className="absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-30 blur-2xl transition group-hover:opacity-50"
                      style={{ background: c.color ?? "var(--accent)" }}
                    />
                    <div className="relative">
                      <div className="text-3xl">{c.emoji}</div>
                      <h3 className="mt-3 font-display text-base font-bold">{c.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{c.description}</p>
                      <div className="mt-4 flex items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="rounded-md bg-secondary px-2 py-0.5 font-medium">{c.level}</span>
                        <span className="flex items-center gap-1">
                          <BookOpen className="h-3 w-3" /> {c.duration_hours}h
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Recent notes */}
          {recentNotes && recentNotes.length > 0 && (
            <section className="glass shadow-card rounded-3xl p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold">Recent notes</h2>
                  <p className="text-xs text-muted-foreground">Your latest thoughts</p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {recentNotes.map((n) => {
                  const lesson = n.lessons as { title?: string; courses?: { slug?: string; title?: string } } | null;
                  const slug = lesson?.courses?.slug;
                  return (
                    <Link
                      key={n.id}
                      to={slug ? "/courses/$slug" : "/dashboard"}
                      params={slug ? { slug } : undefined}
                      className="group rounded-2xl border border-border bg-gradient-to-br from-yellow-50 to-amber-50 p-4 transition hover:shadow-glow"
                    >
                      <div className="flex items-center gap-2 text-[11px] font-semibold text-amber-700">
                        <StickyNote className="h-3 w-3" />
                        {lesson?.title ?? "Note"}
                      </div>
                      <p className="mt-2 line-clamp-3 text-sm text-foreground/85">{n.content}</p>
                      <div className="mt-2 text-[10px] text-muted-foreground">
                        {new Date(n.updated_at as string).toLocaleDateString()}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Right column */}
        <div className="space-y-6">
          <StudyTimer userId={userId} />

          {/* Weekly activity */}
          <section className="glass shadow-card rounded-3xl p-6">
            <div className="mb-4 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-accent" />
              <h2 className="font-display text-sm font-bold">This week</h2>
            </div>
            <div className="flex items-end justify-between gap-1.5">
              {weekLabels.map((lbl, i) => {
                const val = weekActivity?.[i] ?? 0;
                const h = 10 + (val / maxAct) * 70;
                const isToday = i === todayIdx;
                return (
                  <div key={lbl} className="flex flex-1 flex-col items-center gap-1.5">
                    <div className="relative flex h-24 w-full items-end">
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${h}%` }}
                        transition={{ delay: i * 0.05 }}
                        className={`w-full rounded-md ${
                          val > 0
                            ? "bg-gradient-to-t from-primary to-accent"
                            : "bg-secondary"
                        } ${isToday ? "ring-2 ring-accent ring-offset-2 ring-offset-white" : ""}`}
                      />
                    </div>
                    <div className={`text-[10px] font-medium ${isToday ? "text-accent" : "text-muted-foreground"}`}>
                      {lbl}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-[11px]">
              <span className="text-muted-foreground">Total activity</span>
              <span className="font-bold tabular-nums">
                {(weekActivity ?? []).reduce((a, b) => a + b, 0)}
              </span>
            </div>
          </section>

          {/* Achievements */}
          <section className="glass shadow-card rounded-3xl p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-accent" />
                <h2 className="font-display text-sm font-bold">Achievements</h2>
              </div>
              <span className="text-xs font-semibold text-muted-foreground">
                {unlockedCount}/{achievements.length}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {achievements.map((a) => (
                <div
                  key={a.id}
                  title={`${a.label} — ${a.desc}`}
                  className={`group relative aspect-square rounded-xl border p-2 transition ${
                    a.unlocked
                      ? "border-accent/40 bg-gradient-to-br from-primary/10 to-accent/10 text-primary hover:scale-105"
                      : "border-border bg-secondary/40 text-muted-foreground/40"
                  }`}
                >
                  <a.icon className={`mx-auto h-5 w-5 ${a.unlocked ? "" : "opacity-40"}`} />
                  <div className="mt-1 truncate text-center text-[9px] font-semibold">
                    {a.label}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Leaderboard preview */}
          {leaderboard && leaderboard.length > 0 && (
            <section className="glass shadow-card rounded-3xl p-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-amber-500" />
                  <h2 className="font-display text-sm font-bold">Leaderboard</h2>
                </div>
                <Link to="/leaderboard" className="text-xs font-semibold text-accent hover:underline">
                  Full →
                </Link>
              </div>
              <ol className="space-y-2">
                {leaderboard.map((row: { user_id: string; display_name: string | null; total_xp: number }, i: number) => {
                  const isMe = row.user_id === userId;
                  const medals = ["🥇", "🥈", "🥉"];
                  return (
                    <li
                      key={row.user_id}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm ${
                        isMe ? "bg-gradient-to-r from-primary/10 to-accent/10 ring-1 ring-accent/30" : ""
                      }`}
                    >
                      <span className="w-6 text-center text-base">{medals[i] ?? `${i + 1}`}</span>
                      <span className="min-w-0 flex-1 truncate font-medium">
                        {row.display_name ?? "Learner"}
                        {isMe && <span className="ml-1 text-[10px] font-bold text-accent">YOU</span>}
                      </span>
                      <span className="text-xs font-bold tabular-nums text-accent">{row.total_xp} XP</span>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          {/* Calendar (this week) */}
          <section className="glass shadow-card rounded-3xl p-6">
            <div className="mb-3 flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 text-accent" />
              <h2 className="font-display text-sm font-bold">
                {today.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
              </h2>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center">
              {weekLabels.map((d) => (
                <div key={d} className="text-[10px] font-semibold text-muted-foreground">
                  {d[0]}
                </div>
              ))}
              {Array.from({ length: 7 }).map((_, i) => {
                const d = new Date();
                d.setDate(d.getDate() - todayIdx + i);
                const isToday = i === todayIdx;
                const active = (weekActivity?.[i] ?? 0) > 0;
                return (
                  <div
                    key={i}
                    className={`grid aspect-square place-items-center rounded-lg text-xs font-medium ${
                      isToday
                        ? "bg-gradient-nova text-white shadow-glow"
                        : active
                          ? "bg-accent/15 text-accent"
                          : "bg-secondary/60 text-muted-foreground"
                    }`}
                  >
                    {d.getDate()}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Progress ring */}
          <section className="glass shadow-card relative overflow-hidden rounded-3xl p-6 text-center">
            <h2 className="font-display text-sm font-bold">Overall progress</h2>
            <div className="relative mx-auto mt-3 h-32 w-32">
              <svg className="h-full w-full -rotate-90">
                <circle cx="64" cy="64" r="54" strokeWidth="10" className="fill-none stroke-secondary" />
                <motion.circle
                  cx="64"
                  cy="64"
                  r="54"
                  strokeWidth="10"
                  strokeLinecap="round"
                  className="fill-none stroke-accent"
                  initial={{ strokeDasharray: "0 340" }}
                  animate={{
                    strokeDasharray: `${Math.min(340, (totalLessonsDone / Math.max(1, (enrollments?.length ?? 1) * 100)) * 340)} 340`,
                  }}
                  transition={{ duration: 1.2, ease: "easeOut" }}
                />
              </svg>
              <div className="absolute inset-0 grid place-items-center">
                <div>
                  <div className="font-display text-2xl font-bold">
                    {Math.round(totalLessonsDone / Math.max(1, enrollments?.length ?? 1))}%
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">avg</div>
                </div>
              </div>
            </div>
            <div className="mt-3 text-xs text-muted-foreground">
              {completedCourses} of {enrollments?.length ?? 0} courses completed
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
