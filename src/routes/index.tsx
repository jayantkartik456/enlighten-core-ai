import { createFileRoute, Link } from "@tanstack/react-router";
import { MotionConfig, motion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bot,
  Brain,
  CalendarDays,
  Check,
  CheckCircle2,
  Code2,
  Coins,
  Compass,
  Flame,
  Globe,
  GraduationCap,
  Layers,
  LayoutGrid,
  Library,
  PenLine,
  Play,
  Send,
  Sparkles,
  Trophy,
  Zap,
  type LucideIcon,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import aiTutor from "@/assets/ai-tutor.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { property: "og:title", content: "EduNova AI — Learn anything with your personal AI tutor" },
      { property: "og:description", content: "AI-powered courses, a personal tutor, quizzes, streaks and XP. Master coding, AI, math and more in one gorgeous learning experience." },
      { property: "og:image", content: "/og-image.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "EduNova AI — Learn anything with your personal AI tutor" },
      { name: "twitter:description", content: "AI-powered courses, personal tutor, quizzes, streaks and XP." },
      { title: "EduNova AI — Learn anything with your personal AI tutor" },
      { name: "description", content: "AI-powered courses, personal tutor, quizzes, streaks and XP. Master coding, AI, math and more in one gorgeous learning experience." },
    ],
  }),
  component: Landing,
});

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/* ------------------------------------------------------------------ */
/*  Content                                                            */
/* ------------------------------------------------------------------ */

type StatItem =
  | { icon: LucideIcon; to: number; suffix: string; label: string; caption: string }
  | { icon: LucideIcon; display: string; label: string; caption: string };

const stats: StatItem[] = [
  { icon: BookOpen, to: 12, suffix: "", label: "Courses", caption: "Coding, AI, sciences & more" },
  { icon: Layers, to: 40, suffix: "+", label: "Lessons", caption: "Deep, practical chapters" },
  { icon: Bot, display: "24/7", label: "AI Tutor", caption: "Always awake with you" },
  { icon: Sparkles, display: "∞", label: "Curiosity", caption: "Questions never run out" },
];

const courseChips = [
  { emoji: "🐍", title: "Python Mastery" },
  { emoji: "⚡", title: "Modern JavaScript" },
  { emoji: "⚛️", title: "React & TanStack" },
  { emoji: "🧠", title: "AI & Machine Learning" },
  { emoji: "📊", title: "Data Science" },
  { emoji: "🛡️", title: "Cyber Security" },
  { emoji: "➗", title: "Mathematics" },
  { emoji: "🧬", title: "Biology" },
];
const TOTAL_COURSES = 12;

const themeDots = [
  { name: "Ocean", swatch: "bg-gradient-to-br from-blue-700 to-sky-400" },
  { name: "Midnight", swatch: "bg-gradient-to-br from-slate-800 to-slate-950" },
  { name: "Neon", swatch: "bg-gradient-to-br from-cyan-400 to-fuchsia-500" },
  { name: "Amethyst", swatch: "bg-gradient-to-br from-violet-600 to-purple-400" },
];

const workspacePoints = [
  { icon: Sparkles, label: "Streaming, step-by-step answers" },
  { icon: Code2, label: "Code, math & worked examples" },
  { icon: BookOpen, label: "Chapter-aware context" },
  { icon: Globe, label: "Live web research" },
];

const included = [
  {
    icon: Bot,
    title: "Streaming AI tutor",
    text: "Ask anything and watch the answer arrive as it's written, with code and worked examples.",
  },
  {
    icon: GraduationCap,
    title: "Full school LMS",
    text: "Grades, subjects, chapters, attendance, homework, exams, houses and a parent portal.",
  },
  {
    icon: Layers,
    title: "Study tools that save time",
    text: "Flashcards with spaced repetition, mind maps, notebook, whiteboard and revision notes.",
  },
];

const toolLinks = [
  { to: "/flashcards", label: "Flashcards", icon: Layers },
  { to: "/notebook", label: "Notebook", icon: PenLine },
  { to: "/whiteboard", label: "Whiteboard", icon: LayoutGrid },
  { to: "/planner", label: "Study Planner", icon: CalendarDays },
  { to: "/ebook-reader", label: "E-Book Reader", icon: Library },
  { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { to: "/rewards", label: "Rewards", icon: Coins },
  { to: "/library", label: "Library", icon: BookOpen },
] as const;

const steps = [
  {
    icon: Compass,
    step: "01",
    title: "Pick your path",
    text: "Choose from coding, AI, sciences, math and more — or simply follow your curiosity.",
  },
  {
    icon: Bot,
    step: "02",
    title: "Learn with your AI tutor",
    text: "Read bite-sized lessons, ask anything, and get unstuck in seconds.",
  },
  {
    icon: Trophy,
    step: "03",
    title: "Level up",
    text: "Pass quizzes, keep your streak alive, earn XP and coins, and climb the leaderboard.",
  },
];

/* ------------------------------------------------------------------ */
/*  Primitives                                                         */
/* ------------------------------------------------------------------ */

function Reveal({
  children,
  className,
  delay = 0,
  y = 26,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-70px" }}
      transition={{ duration: 0.65, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Tasteful 3D tilt + cursor spotlight. Only active for fine-pointer devices
 * and never when the visitor prefers reduced motion.
 */
function TiltCard({
  children,
  className = "",
  maxTilt = 4,
}: {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const handleMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const el = ref.current;
    if (!el) return;
    if (typeof window === "undefined") return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const rect = el.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
    el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    if (maxTilt > 0) {
      el.style.setProperty("--ry", `${((px - 0.5) * maxTilt * 2).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${((0.5 - py) * maxTilt * 2).toFixed(2)}deg`);
    }
  };

  const handleLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    el.style.setProperty("--mx", "50%");
    el.style.setProperty("--my", "0%");
  };

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`tilt-card ${className}`}
    >
      {children}
    </div>
  );
}

function CountUp({ to, suffix = "" }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(to);
      return;
    }
    let raf = 0;
    let started = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || started) return;
        started = true;
        const t0 = performance.now();
        const duration = 1400;
        const tick = (t: number) => {
          const p = Math.min(1, (t - t0) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          setValue(Math.round(to * eased));
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        io.disconnect();
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to]);

  return (
    <span ref={ref}>
      {value}
      {suffix}
    </span>
  );
}

function IconTile({
  icon: Icon,
  className = "",
}: {
  icon: LucideIcon;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-nova text-white shadow-glow ${className}`}
    >
      <Icon className="h-5 w-5" />
    </span>
  );
}

function Eyebrow({
  icon: Icon,
  children,
  dark = false,
}: {
  icon: LucideIcon;
  children: ReactNode;
  dark?: boolean;
}) {
  return (
    <span
      className={
        dark
          ? "inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-sky-200 backdrop-blur"
          : "glass inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-primary"
      }
    >
      <Icon className="h-3.5 w-3.5" />
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Sections                                                           */
/* ------------------------------------------------------------------ */

function Backdrop() {
  return (
    <div className="landing-canvas" aria-hidden="true">
      <div className="landing-grid" />
      <div className="landing-blob landing-blob-a left-[-14%] top-[-200px] h-[520px] w-[520px] bg-[oklch(0.8_0.11_262)] opacity-50" />
      <div
        className="landing-blob landing-blob-b right-[-12%] top-[-140px] h-[560px] w-[560px] bg-[oklch(0.84_0.09_225)] opacity-45"
        style={{ animationDelay: "-6s" }}
      />
      <div
        className="landing-blob landing-blob-c left-[26%] top-[340px] h-[420px] w-[420px] bg-[oklch(0.84_0.09_295)] opacity-35"
        style={{ animationDelay: "-11s" }}
      />
      <div className="landing-particles landing-particles-a" />
      <div className="landing-particles landing-particles-b" />
    </div>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="mx-auto max-w-7xl px-5 pb-6 pt-10 sm:px-6 sm:pt-14 lg:pb-12 lg:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-8 xl:gap-12">
          {/* ---------- Copy ---------- */}
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE }}
            className="relative z-10 mx-auto max-w-2xl text-center lg:mx-0 lg:max-w-none lg:text-left"
          >
            <Link
              to="/ai-tutor"
              className="glass group inline-flex items-center gap-2 rounded-full py-1.5 pl-2 pr-4 text-xs font-medium text-foreground shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
            >
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-nova px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white sm:text-[11px]">
                <Sparkles className="h-3 w-3" /> AI Tutor
              </span>
              Web research built in
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform duration-300 group-hover:translate-x-0.5" />
            </Link>

            <h1 className="mt-6 font-display text-[2.5rem] font-bold leading-[1.03] tracking-[-0.035em] text-foreground sm:text-[3.2rem] lg:text-[3.2rem] xl:text-[4.05rem]">
              Learn anything <span className="whitespace-nowrap">with your</span>{" "}
              <span className="relative inline-block">
                <span className="text-gradient-nova">personal AI tutor</span>
                <svg
                  className="pointer-events-none absolute -bottom-1 left-0 hidden h-2.5 w-full overflow-visible text-accent/45 sm:block xl:-bottom-2 xl:h-3.5"
                  viewBox="0 0 300 14"
                  preserveAspectRatio="none"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    className="landing-underline"
                    d="M3 9.5C52 3.5 112 2.5 168 6.5C212 9.5 256 10 297 5.5"
                    pathLength={1}
                    stroke="currentColor"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg lg:mx-0">
              EduNova AI blends <span className="font-medium text-foreground">interactive courses</span>, an{" "}
              <span className="font-medium text-foreground">on-demand AI tutor</span>, and{" "}
              <span className="font-medium text-foreground">gamified progress</span> into one gorgeous
              learning experience.
            </p>

            <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center lg:justify-start">
              <Link
                to="/auth"
                className="landing-shine group inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-nova px-7 py-4 text-base font-semibold text-nova-foreground glow-nova transition-transform duration-300 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                Start learning free
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
              <Link
                to="/courses"
                className="glass group inline-flex items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-base font-medium text-foreground shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <span className="grid h-6 w-6 place-items-center rounded-full bg-secondary text-primary transition-colors duration-300 group-hover:bg-primary group-hover:text-primary-foreground">
                  <Play className="h-3 w-3 translate-x-px" fill="currentColor" />
                </span>
                Explore courses
              </Link>
            </div>

            <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground sm:text-sm lg:justify-start">
              {["Free to start", "No credit card", "Learn at your own pace"].map((item) => (
                <li key={item} className="inline-flex items-center gap-1.5">
                  <span className="grid h-4 w-4 place-items-center rounded-full bg-emerald-500/10 text-emerald-600">
                    <Check className="h-2.5 w-2.5" strokeWidth={3} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </motion.div>

          {/* ---------- Mascot stage ---------- */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.15, ease: EASE }}
            className="relative mx-auto w-full max-w-[560px] lg:max-w-none"
          >
            <TiltCard maxTilt={4} className="landing-border shadow-elevated rounded-[2.25rem]">
              <div className="relative overflow-hidden rounded-[calc(2.25rem-2px)] bg-[radial-gradient(circle_at_50%_38%,#ffffff_0%,#f3f6ff_46%,#e3ecff_100%)]">
                <div className="landing-stage-grid pointer-events-none absolute inset-0" aria-hidden="true" />
                <div
                  className="pointer-events-none absolute left-1/2 top-1/2 h-[74%] w-[74%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,oklch(0.72_0.14_262/0.35)_0%,transparent_68%)] blur-2xl"
                  aria-hidden="true"
                />
                <div
                  className="landing-ring left-1/2 top-1/2 h-[290px] w-[290px] sm:h-[370px] sm:w-[370px] lg:h-[400px] lg:w-[400px]"
                  aria-hidden="true"
                />
                <div
                  className="landing-ring landing-ring-orbit left-1/2 top-1/2 h-[350px] w-[350px] sm:h-[450px] sm:w-[450px] lg:h-[480px] lg:w-[480px]"
                  aria-hidden="true"
                />

                <div className="relative flex h-[300px] items-center justify-center sm:h-[385px] lg:h-[430px] xl:h-[470px]">
                  <div
                    className="pointer-events-none absolute bottom-7 left-1/2 h-8 w-48 -translate-x-1/2 rounded-[100%] bg-primary/25 blur-2xl sm:bottom-10 sm:w-60"
                    aria-hidden="true"
                  />
                  <img
                    src={aiTutor}
                    alt="EduNova AI tutor mascot reading a book"
                    width={640}
                    height={640}
                    draggable={false}
                    className="landing-float relative z-10 w-[215px] select-none mix-blend-multiply sm:w-[280px] lg:w-[315px] xl:w-[350px]"
                  />

                  {/* AI tutor chip */}
                  <div className="landing-float absolute left-3 top-3 z-20 flex items-center gap-2.5 rounded-2xl border border-white/80 bg-white/90 px-3 py-2 shadow-elevated backdrop-blur-md sm:left-5 sm:top-5 sm:px-3.5 sm:py-2.5">
                    <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-nova text-white shadow-glow">
                      <Bot className="h-4 w-4" />
                    </span>
                    <span className="text-left leading-tight">
                      <span className="block text-[11px] font-semibold text-foreground sm:text-xs">
                        AI Tutor
                      </span>
                      <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground sm:text-[11px]">
                        <span className="relative flex h-1.5 w-1.5">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        </span>
                        Online now
                      </span>
                    </span>
                  </div>

                  {/* Streak chip */}
                  <div
                    className="landing-float absolute right-4 top-8 z-20 hidden items-center gap-2.5 rounded-2xl border border-white/80 bg-white/90 px-3.5 py-2.5 shadow-elevated backdrop-blur-md sm:flex sm:right-5"
                    style={{ animationDelay: "1.1s" }}
                  >
                    <span className="grid h-8 w-8 place-items-center rounded-xl bg-orange-500/10 text-orange-500">
                      <Flame className="h-4 w-4" />
                    </span>
                    <span className="text-left leading-tight">
                      <span className="block text-[11px] font-semibold text-foreground">12-day streak</span>
                      <span className="block text-[10px] text-muted-foreground">Keep the fire going</span>
                    </span>
                  </div>

                  {/* XP chip */}
                  <div
                    className="landing-float absolute bottom-6 left-5 z-20 hidden items-center gap-2.5 rounded-2xl border border-white/80 bg-white/90 px-3.5 py-2.5 shadow-elevated backdrop-blur-md sm:flex"
                    style={{ animationDelay: "2s" }}
                  >
                    <span className="grid h-8 w-8 place-items-center rounded-xl bg-primary/10 text-primary">
                      <Zap className="h-4 w-4" />
                    </span>
                    <span className="text-left leading-tight">
                      <span className="block text-[11px] font-semibold text-foreground">+120 XP earned</span>
                      <span className="block text-[10px] text-muted-foreground">Level 7 · Rising star</span>
                    </span>
                  </div>

                  {/* Quiz chip */}
                  <div
                    className="landing-float absolute bottom-3 right-3 z-20 flex items-center gap-2.5 rounded-2xl border border-white/80 bg-white/90 px-3 py-2 shadow-elevated backdrop-blur-md sm:bottom-6 sm:right-5 sm:px-3.5 sm:py-2.5"
                    style={{ animationDelay: "1.5s" }}
                  >
                    <span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-500/10 text-emerald-600">
                      <CheckCircle2 className="h-4 w-4" />
                    </span>
                    <span className="text-left leading-tight">
                      <span className="block text-[11px] font-semibold text-foreground">Quiz passed</span>
                      <span className="block text-[10px] text-muted-foreground">92% · +50 XP</span>
                    </span>
                  </div>
                </div>
              </div>
            </TiltCard>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function StatsRibbon() {
  return (
    <section aria-label="EduNova in numbers" className="relative z-10 mx-auto max-w-7xl px-5 pt-4 sm:px-6 lg:pt-8">
      <Reveal className="glass-strong grid grid-cols-2 gap-px overflow-hidden rounded-3xl border-border/70 bg-border/60 shadow-elevated sm:rounded-[2rem] lg:grid-cols-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="group flex flex-col items-center gap-1 bg-card px-4 py-6 text-center transition-colors duration-300 hover:bg-secondary/40 sm:px-6 sm:py-7"
          >
            <span className="mb-2 grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-105">
              <s.icon className="h-5 w-5" />
            </span>
            <span className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
              {"to" in s ? (
                <span className="text-gradient-nova">
                  <CountUp to={s.to} suffix={s.suffix} />
                </span>
              ) : (
                <span className="text-gradient-nova">{s.display}</span>
              )}
            </span>
            <span className="text-sm font-semibold text-foreground">{s.label}</span>
            <span className="text-xs text-muted-foreground">{s.caption}</span>
          </div>
        ))}
      </Reveal>
    </section>
  );
}

function Features() {
  return (
    <section id="about" className="relative mx-auto max-w-7xl scroll-mt-24 px-5 py-20 sm:px-6 sm:py-24">
      <Reveal className="mx-auto max-w-3xl text-center">
        <Eyebrow icon={Sparkles}>Why EduNova</Eyebrow>
        <h2 className="mt-5 font-display text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
          Built for the way <span className="text-gradient-nova">you</span> actually learn
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
          Every feature exists to keep you curious, unblock you fast, and turn effort into momentum.
        </p>
      </Reveal>

      <div className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* -------- Personal AI Tutor (large) -------- */}
        <Reveal className="lg:col-span-7">
          <TiltCard className="bento-card flex h-full flex-col p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-3">
                  <IconTile icon={Bot} />
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                    Personal AI Tutor
                  </span>
                </div>
                <h3 className="mt-4 font-display text-2xl font-bold tracking-tight sm:text-[1.7rem]">
                  Ask anything. Understand everything.
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                  Instant, streaming answers with code, diagrams and worked examples — tuned to the
                  chapter you're studying.
                </p>
              </div>
              <span className="hidden shrink-0 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-semibold text-primary sm:inline-flex">
                24/7
              </span>
            </div>

            <div
              className="mt-6 space-y-3 rounded-2xl border border-border/70 bg-secondary/50 p-3 sm:p-4"
              aria-hidden="true"
            >
              <div className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-gradient-nova px-3.5 py-2.5 text-sm font-medium text-white shadow-glow">
                Can you explain recursion with a simple example?
              </div>
              <div className="max-w-[94%] rounded-2xl rounded-bl-md border border-border/70 bg-card px-3.5 py-3 text-sm shadow-card">
                <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                  <Bot className="h-3.5 w-3.5" /> EduNova AI Tutor
                </div>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                  Sure! Recursion is when a function calls itself with a smaller version of the
                  problem:
                </p>
                <pre className="mt-2 overflow-x-auto rounded-xl bg-slate-950 px-3 py-2.5 text-left text-xs leading-relaxed text-sky-100">
                  <code>{`def fact(n):\n    if n <= 1:\n        return 1\n    return n * fact(n - 1)`}</code>
                </pre>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-600">
                    <CheckCircle2 className="h-3 w-3" /> Step-by-step
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary">
                    <Code2 className="h-3 w-3" /> Code included
                  </span>
                </div>
              </div>
            </div>
          </TiltCard>
        </Reveal>

        {/* -------- Real Courses -------- */}
        <Reveal className="lg:col-span-5" delay={0.08}>
          <TiltCard className="bento-card flex h-full flex-col p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <IconTile icon={BookOpen} />
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                Real Courses
              </span>
            </div>
            <h3 className="mt-4 font-display text-2xl font-bold tracking-tight sm:text-[1.7rem]">
              Paths that actually teach.
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
              Curated learning paths across coding, AI, sciences, math and more — with lessons that
              earn their place.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {courseChips.map((c) => (
                <Link
                  key={c.title}
                  to="/courses"
                  className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span aria-hidden="true">{c.emoji}</span>
                  {c.title}
                </Link>
              ))}
              <Link
                to="/courses"
                className="group inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-primary transition-all hover:gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                +{TOTAL_COURSES - courseChips.length} more
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <p className="mt-5 text-xs text-muted-foreground">
              Beginner to intermediate · self-paced · progress saved automatically
            </p>
          </TiltCard>
        </Reveal>

        {/* -------- AI Quizzes -------- */}
        <Reveal className="lg:col-span-4">
          <TiltCard className="bento-card flex h-full flex-col p-6 sm:p-7">
            <div className="flex items-center gap-3">
              <IconTile icon={Brain} />
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                AI Quizzes
              </span>
            </div>
            <h3 className="mt-4 font-display text-xl font-bold tracking-tight sm:text-2xl">
              Practice that adapts to you.
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Every course ships with generated quizzes that meet you at your level.
            </p>
            <div
              className="mt-5 rounded-2xl border border-border/70 bg-secondary/40 p-3.5"
              aria-hidden="true"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
                <span>Question 3 of 5</span>
                <span className="text-primary">Python · Basics</span>
              </div>
              <p className="mt-2 text-sm font-semibold text-foreground">
                What does{" "}
                <code className="rounded bg-card px-1 py-0.5 text-[12px] font-semibold text-primary">
                  len([1, 2, 3])
                </code>{" "}
                return?
              </p>
              <div className="mt-3 space-y-1.5 text-[13px]">
                <div className="flex items-center justify-between rounded-xl border border-border/70 bg-card px-3 py-2 text-muted-foreground">
                  <span>A. 2</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 font-semibold text-emerald-700">
                  <span>B. 3</span>
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <div className="flex items-center justify-between rounded-xl border border-border/70 bg-card px-3 py-2 text-muted-foreground">
                  <span>C. [1, 2, 3]</span>
                </div>
              </div>
            </div>
          </TiltCard>
        </Reveal>

        {/* -------- XP · Streaks · Coins -------- */}
        <Reveal className="lg:col-span-4" delay={0.06}>
          <TiltCard className="bento-card flex h-full flex-col p-6 sm:p-7">
            <div className="flex items-center gap-3">
              <IconTile icon={Trophy} />
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                XP · Streaks · Coins
              </span>
            </div>
            <h3 className="mt-4 font-display text-xl font-bold tracking-tight sm:text-2xl">
              Small wins. Real momentum.
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Duolingo-style gamification that turns studying into a habit you keep.
            </p>
            <div
              className="mt-5 space-y-3 rounded-2xl border border-border/70 bg-secondary/40 p-3.5"
              aria-hidden="true"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                  <span className="grid h-6 w-6 place-items-center rounded-lg bg-gradient-nova text-[10px] font-bold text-white">
                    7
                  </span>
                  Level 7
                </span>
                <span className="text-muted-foreground">2,480 / 3,000 XP</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-card">
                <div className="h-full w-[82%] rounded-full bg-gradient-nova" />
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                <div className="rounded-xl border border-border/70 bg-card px-2 py-2">
                  <Flame className="mx-auto h-4 w-4 text-orange-500" />
                  <div className="mt-1 font-semibold text-foreground">12 days</div>
                  <div className="text-muted-foreground">Streak</div>
                </div>
                <div className="rounded-xl border border-border/70 bg-card px-2 py-2">
                  <Coins className="mx-auto h-4 w-4 text-amber-500" />
                  <div className="mt-1 font-semibold text-foreground">480</div>
                  <div className="text-muted-foreground">Coins</div>
                </div>
                <div className="rounded-xl border border-border/70 bg-card px-2 py-2">
                  <Trophy className="mx-auto h-4 w-4 text-primary" />
                  <div className="mt-1 font-semibold text-foreground">#12</div>
                  <div className="text-muted-foreground">Rank</div>
                </div>
              </div>
            </div>
          </TiltCard>
        </Reveal>

        {/* -------- Blazing Fast -------- */}
        <Reveal className="lg:col-span-4" delay={0.12}>
          <TiltCard className="bento-card flex h-full flex-col p-6 sm:p-7">
            <div className="flex items-center gap-3">
              <IconTile icon={Zap} />
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                Blazing Fast
              </span>
            </div>
            <h3 className="mt-4 font-display text-xl font-bold tracking-tight sm:text-2xl">
              Instant navigation. Zero spinners.
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Built on TanStack Start with edge SSR — every page opens the moment you click.
            </p>
            <div
              className="relative mt-5 grid flex-1 place-items-center overflow-hidden rounded-2xl border border-border/70 bg-secondary/40 p-4"
              aria-hidden="true"
            >
              <div className="relative grid h-32 w-32 place-items-center">
                <span className="absolute inset-0 rounded-full border border-primary/15" />
                <span className="absolute inset-4 rounded-full border border-primary/25" />
                <span className="absolute inset-8 rounded-full border border-primary/35 bg-card shadow-card" />
                <Zap className="relative z-10 h-8 w-8 text-primary" fill="currentColor" />
                <span className="absolute -right-3 top-2 rounded-full border border-border/70 bg-card px-2 py-0.5 text-[10px] font-semibold text-primary shadow-card">
                  Edge SSR
                </span>
                <span className="absolute -left-3 bottom-3 rounded-full border border-border/70 bg-card px-2 py-0.5 text-[10px] font-semibold text-emerald-600 shadow-card">
                  Instant
                </span>
              </div>
            </div>
          </TiltCard>
        </Reveal>

        {/* -------- Made to feel great (wide strip) -------- */}
        <Reveal className="lg:col-span-12" delay={0.05}>
          <TiltCard maxTilt={1.5} className="bento-card p-6 sm:p-7">
            <div
              className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-primary/10 blur-3xl"
              aria-hidden="true"
            />
            <div className="relative flex flex-col items-start gap-5 md:flex-row md:items-center md:justify-between">
              <div className="flex items-start gap-4">
                <IconTile icon={Sparkles} />
                <div>
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                    Made to feel great
                  </span>
                  <h3 className="mt-1.5 font-display text-xl font-bold tracking-tight sm:text-2xl">
                    A workspace you actually enjoy opening.
                  </h3>
                  <p className="mt-1 max-w-xl text-sm text-muted-foreground">
                    Every animation, gradient and pixel is tuned to make studying something you look
                    forward to.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 md:justify-end">
                {themeDots.map((t) => (
                  <span
                    key={t.name}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/80 px-2.5 py-1 text-[11px] font-medium text-muted-foreground"
                  >
                    <span className={`h-2.5 w-2.5 rounded-full ${t.swatch}`} />
                    {t.name}
                  </span>
                ))}
                <Link
                  to="/rewards"
                  className="group inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition-all hover:gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Unlock themes
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </TiltCard>
        </Reveal>
      </div>
    </section>
  );
}

function AiWorkspace() {
  return (
    <section className="relative mx-auto max-w-7xl px-5 py-6 sm:px-6 sm:py-10 lg:py-14">
      <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-14">
        <Reveal>
          <Eyebrow icon={Bot}>AI Workspace</Eyebrow>
          <h2 className="mt-5 font-display text-3xl font-bold tracking-tight sm:text-4xl lg:text-[2.75rem] lg:leading-[1.08]">
            Your <span className="text-gradient-nova">always-on</span> study partner
          </h2>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Ask questions in plain English. Get streamed answers with code, math and clear
            explanations — the tutor knows what you're studying and adapts to your level.
          </p>

          <ul className="mt-7 grid gap-3 sm:grid-cols-2">
            {workspacePoints.map((p) => (
              <li
                key={p.label}
                className="glass flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-medium text-foreground shadow-card transition-transform duration-300 hover:-translate-y-0.5"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <p.icon className="h-4 w-4" />
                </span>
                {p.label}
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to="/ai-tutor"
              className="group inline-flex items-center gap-2 rounded-2xl bg-gradient-nova px-6 py-3.5 text-sm font-semibold text-nova-foreground glow-nova transition-transform duration-300 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Open the AI Tutor
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
            <Link
              to="/courses"
              className="inline-flex items-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-semibold text-primary transition-colors duration-300 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Try a course
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </Reveal>

        <Reveal delay={0.12} y={30} className="relative">
          <TiltCard
            maxTilt={3}
            className="relative rounded-[1.75rem] border border-border/70 bg-card/85 p-2 shadow-elevated backdrop-blur-xl sm:p-3"
          >
            <div className="overflow-hidden rounded-[1.35rem] border border-border/70 bg-gradient-to-b from-secondary/70 to-card">
              {/* Window bar */}
              <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-card/80 px-3.5 py-3 sm:px-4">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Bot className="h-3.5 w-3.5 text-primary" /> AI Tutor
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                  <Globe className="h-3 w-3" /> Web research
                </span>
              </div>

              {/* Conversation */}
              <div className="space-y-3 p-3.5 sm:p-5" aria-hidden="true">
                <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-gradient-nova px-4 py-2.5 text-sm text-white shadow-glow">
                  Explain recursion with a simple example.
                </div>
                <div className="max-w-[92%] rounded-2xl rounded-bl-md border border-border/70 bg-card px-4 py-3.5 text-sm shadow-card">
                  <p className="leading-relaxed text-muted-foreground">
                    Recursion is when a function calls itself on a smaller piece of the problem. The
                    classic example — factorial:
                  </p>
                  <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 px-3.5 py-3 text-xs leading-relaxed text-sky-100">
                    <code>{`def fact(n):\n    if n <= 1:\n        return 1\n    return n * fact(n - 1)`}</code>
                  </pre>
                  <p className="mt-3 leading-relaxed text-muted-foreground">
                    Each call moves{" "}
                    <code className="rounded bg-secondary px-1 py-0.5 text-[12px] text-foreground">n</code>{" "}
                    closer to the base case <span className="font-medium text-foreground">n ≤ 1</span>.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary">
                      <BookOpen className="h-3 w-3" /> Chapter 4 · Functions
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
                      <Globe className="h-3 w-3" /> 3 web sources
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-2xl border border-border/70 bg-card px-3.5 py-2.5 shadow-card">
                  <span className="flex-1 truncate text-sm text-muted-foreground/80">
                    Ask a follow-up or paste a link…
                  </span>
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gradient-nova text-white shadow-glow">
                    <Send className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </div>
          </TiltCard>

          <div
            className="landing-float absolute -bottom-5 left-4 z-10 hidden items-center gap-2 rounded-2xl border border-border/70 bg-card/95 px-3.5 py-2.5 text-xs font-semibold text-foreground shadow-elevated backdrop-blur sm:flex sm:left-8"
            style={{ animationDelay: "0.9s" }}
          >
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-500/10 text-emerald-600">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            Streams as it writes
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function PlatformPanel() {
  return (
    <section className="relative mx-auto max-w-7xl px-5 py-12 sm:px-6 sm:py-16 lg:py-20">
      <Reveal className="shadow-elevated relative overflow-hidden rounded-[2.25rem] bg-gradient-navy px-6 py-12 text-white sm:rounded-[2.75rem] sm:px-10 sm:py-14 lg:px-14 lg:py-16">
        {/* Atmosphere */}
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="landing-blob left-[-10%] top-[-24%] h-80 w-80 bg-sky-400/35 opacity-70" />
          <div
            className="landing-blob bottom-[-32%] right-[-8%] h-96 w-96 bg-indigo-400/35 opacity-70"
            style={{ animationDelay: "-7s" }}
          />
          <div className="landing-stage-grid-dark absolute inset-0" />
          <div className="absolute right-10 top-10 hidden h-44 w-44 rounded-full border border-white/10 lg:block" />
          <div className="absolute right-[5.25rem] top-[5.25rem] hidden h-24 w-24 rounded-full border border-white/15 bg-white/5 backdrop-blur lg:block" />
        </div>

        <div className="relative">
          <div className="max-w-3xl">
            <Eyebrow icon={Layers} dark>
              All-in-one platform
            </Eyebrow>
            <h2 className="mt-5 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.08]">
              Everything you need to learn, practice, and{" "}
              <span className="bg-gradient-to-r from-sky-300 via-white to-indigo-200 bg-clip-text text-transparent">
                level up
              </span>
              .
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              One workspace for your courses, AI tutor, school LMS and study tools — so nothing gets
              in the way of learning.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {included.map((f, i) => (
              <div
                key={f.title}
                className="group relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] p-6 backdrop-blur-md transition-all duration-300 hover:-translate-y-1.5 hover:border-white/25 hover:bg-white/[0.1]"
              >
                <div
                  className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-sky-400/25 opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
                  aria-hidden="true"
                />
                <div className="relative">
                  <div className="flex items-center justify-between">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl border border-white/15 bg-white/10 text-sky-200 transition-transform duration-300 group-hover:scale-105">
                      <f.icon className="h-5 w-5" />
                    </span>
                    <span className="font-display text-xs font-semibold tracking-[0.2em] text-white/35">
                      0{i + 1}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-lg font-semibold text-white">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{f.text}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-9 flex flex-col gap-3.5 border-t border-white/10 pt-7">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
              Inside the workspace
            </span>
            <div className="flex flex-wrap gap-2">
              {toolLinks.map((t) => (
                <Link
                  key={t.to}
                  to={t.to}
                  className="group inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-slate-200 transition-all duration-200 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
                >
                  <t.icon className="h-3.5 w-3.5 text-sky-300 transition-transform duration-200 group-hover:scale-110" />
                  {t.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function Steps() {
  return (
    <section className="relative mx-auto max-w-7xl px-5 py-16 sm:px-6 sm:py-20">
      <Reveal className="mx-auto max-w-2xl text-center">
        <Eyebrow icon={Compass}>How it works</Eyebrow>
        <h2 className="mt-5 font-display text-3xl font-bold tracking-tight sm:text-4xl">
          From curious to confident in{" "}
          <span className="text-gradient-nova">three steps</span>
        </h2>
      </Reveal>

      <div className="relative mt-12">
        <div
          className="pointer-events-none absolute inset-x-[18%] top-14 hidden h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent lg:block"
          aria-hidden="true"
        />
        <div className="grid gap-5 md:grid-cols-3">
          {steps.map((s, i) => (
            <Reveal key={s.step} delay={i * 0.08}>
              <div className="glass group relative flex h-full flex-col items-center overflow-hidden rounded-3xl p-7 text-center shadow-card transition-all duration-300 hover:-translate-y-1.5 hover:border-primary/30 hover:shadow-elevated">
                <span
                  className="pointer-events-none absolute right-5 top-4 font-display text-5xl font-bold text-primary/[0.07] transition-colors duration-300 group-hover:text-primary/[0.12]"
                  aria-hidden="true"
                >
                  {s.step}
                </span>
                <span className="relative grid h-14 w-14 place-items-center rounded-2xl bg-gradient-nova text-white shadow-glow transition-transform duration-300 group-hover:scale-105">
                  <s.icon className="h-6 w-6" />
                </span>
                <span className="mt-5 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
                  Step {s.step}
                </span>
                <h3 className="mt-3 font-display text-xl font-semibold tracking-tight">{s.title}</h3>
                <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section id="pricing" className="relative mx-auto max-w-7xl scroll-mt-24 px-5 pb-20 pt-4 sm:px-6 sm:pb-24 sm:pt-8">
      <Reveal className="landing-border shadow-elevated rounded-[2.25rem] sm:rounded-[2.75rem]">
        <div className="relative overflow-hidden rounded-[calc(2.25rem-2px)] bg-gradient-navy px-6 py-14 text-center text-white sm:rounded-[calc(2.75rem-2px)] sm:px-10 sm:py-16 lg:py-20">
          {/* Atmosphere */}
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="landing-blob left-[-8%] top-[-30%] h-80 w-80 bg-sky-400/35 opacity-70" />
            <div
              className="landing-blob bottom-[-36%] right-[-6%] h-96 w-96 bg-indigo-400/40 opacity-70"
              style={{ animationDelay: "-5s" }}
            />
            <div className="landing-stage-grid-dark absolute inset-0" />
            <div className="landing-float absolute left-[8%] top-1/2 hidden h-12 w-12 -translate-y-1/2 rotate-[-8deg] place-items-center rounded-2xl border border-white/15 bg-white/10 text-sky-200 backdrop-blur lg:grid">
              <Sparkles className="h-5 w-5" />
            </div>
            <div
              className="landing-float absolute right-[8%] top-[28%] hidden h-12 w-12 rotate-[10deg] place-items-center rounded-2xl border border-white/15 bg-white/10 text-amber-200 backdrop-blur lg:grid"
              style={{ animationDelay: "1.4s" }}
            >
              <Trophy className="h-5 w-5" />
            </div>
            <div
              className="landing-float absolute bottom-[18%] right-[13%] hidden h-11 w-11 rotate-[-6deg] place-items-center rounded-2xl border border-white/15 bg-white/10 text-orange-200 backdrop-blur lg:grid"
              style={{ animationDelay: "2.3s" }}
            >
              <Flame className="h-5 w-5" />
            </div>
          </div>

          <div className="relative mx-auto max-w-2xl">
            <Eyebrow icon={Sparkles} dark>
              Free to start
            </Eyebrow>
            <h2 className="mt-5 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl lg:text-[3.25rem] lg:leading-[1.05]">
              Ready to{" "}
              <span className="bg-gradient-to-r from-sky-300 via-white to-indigo-200 bg-clip-text text-transparent">
                level up
              </span>
              ?
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base text-slate-300 sm:text-lg">
              Join EduNova AI — free to start, no card required. Your progress, streaks and XP sync
              as you learn.
            </p>

            <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <Link
                to="/auth"
                className="group inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-7 py-4 text-base font-semibold text-[#0F172A] shadow-[0_18px_40px_-14px_rgba(255,255,255,0.55)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_50px_-14px_rgba(255,255,255,0.7)] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1E3A8A]"
              >
                Create your free account
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
              <Link
                to="/courses"
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/5 px-6 py-4 text-base font-medium text-white backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:border-white/35 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Browse courses
              </Link>
            </div>

            <ul className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-300 sm:text-sm">
              {["Free forever plan", "No credit card required", "Progress saved automatically"].map(
                (item) => (
                  <li key={item} className="inline-flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-sky-300" strokeWidth={3} />
                    {item}
                  </li>
                ),
              )}
            </ul>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

function Landing() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="relative isolate min-h-screen overflow-x-clip">
        <Backdrop />
        <Navbar />
        <main>
          <Hero />
          <StatsRibbon />
          <Features />
          <AiWorkspace />
          <PlatformPanel />
          <Steps />
          <FinalCta />
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}
