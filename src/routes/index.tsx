import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "motion/react";
import { Sparkles, Brain, Trophy, BookOpen, Zap, Bot, ArrowRight, Play, Star } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import heroBg from "@/assets/hero-bg.jpg";
import aiTutor from "@/assets/ai-tutor.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "EduNova AI — Learn anything with your personal AI tutor" },
      { name: "description", content: "AI-powered courses, personal tutor, quizzes, streaks and XP. Master coding, AI, math and more in one gorgeous learning experience." },
      { property: "og:title", content: "EduNova AI — Learn anything with your personal AI tutor" },
      { property: "og:description", content: "AI-powered courses, personal tutor, quizzes, streaks and XP." },
    ],
  }),
  component: Landing,
});

const features = [
  { icon: Bot, title: "Personal AI Tutor", desc: "Ask anything, any time. Get instant, streaming answers with code, diagrams, and worked examples." },
  { icon: BookOpen, title: "Real Courses", desc: "Curated learning paths across coding, AI, sciences, math, and more — with lessons that actually teach." },
  { icon: Brain, title: "AI Quizzes", desc: "Every course ships with generated quizzes that adapt to what you know and what you don't." },
  { icon: Trophy, title: "XP • Streaks • Coins", desc: "Duolingo-style gamification that keeps you coming back and turns learning into a habit." },
  { icon: Zap, title: "Blazing Fast", desc: "Built on TanStack Start with edge SSR — instant navigation, no loading spinners." },
  { icon: Sparkles, title: "Made to feel great", desc: "Every animation, gradient, and pixel tuned to make studying something you look forward to." },
];

const stats = [
  { value: "12+", label: "Courses" },
  { value: "40+", label: "Lessons" },
  { value: "24/7", label: "AI Tutor" },
  { value: "∞",   label: "Curiosity" },
];

const testimonials = [
  { name: "Priya S.", role: "CS Student", text: "The AI Tutor explains things three ways until I get it. I actually enjoy studying now." },
  { name: "Marcus T.", role: "Career Switcher", text: "Finished the Python track in two weeks. The gamification is dangerously addictive." },
  { name: "Aiko N.", role: "Data Scientist", text: "Best learning UI I've used. It doesn't feel like an ed-tech app — it feels like a game." },
];

function Landing() {
  return (
    <div className="min-h-screen">
      <Navbar />

      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10">
          <img src={heroBg} alt="" className="h-full w-full object-cover opacity-40" />
          <div className="absolute inset-0 bg-gradient-to-b from-background/60 via-background/70 to-background" />
        </div>

        <div className="mx-auto max-w-7xl px-6 pt-20 pb-28 md:pt-28 md:pb-40">
          <div className="grid items-center gap-16 md:grid-cols-2">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7 }}
              className="space-y-8"
            >
              <div className="glass inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium">
                <Sparkles className="h-3.5 w-3.5 text-nova" />
                <span className="text-shimmer">The future of learning is here</span>
              </div>

              <h1 className="font-display text-5xl font-bold leading-[1.05] tracking-tight md:text-7xl">
                Learn anything with your{" "}
                <span className="text-gradient-nova">personal AI tutor</span>
              </h1>

              <p className="max-w-xl text-lg text-muted-foreground md:text-xl">
                EduNova AI blends interactive courses, an on-demand AI tutor, and gamified progress
                into one gorgeous, immersive learning experience.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <Link
                  to="/auth"
                  className="group inline-flex items-center gap-2 rounded-2xl bg-gradient-nova px-7 py-4 text-base font-semibold text-nova-foreground glow-nova animate-glow-pulse transition hover:scale-105"
                >
                  Start learning free
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/courses"
                  className="glass inline-flex items-center gap-2 rounded-2xl px-6 py-4 text-base font-medium transition hover:bg-white/10"
                >
                  <Play className="h-4 w-4" /> Browse courses
                </Link>
              </div>

              <div className="flex items-center gap-6 pt-2">
                <div className="flex -space-x-2">
                  {["A","B","C","D"].map((c, i) => (
                    <div key={c} className={`h-8 w-8 rounded-full border-2 border-background bg-gradient-to-br ${["from-nova to-magenta","from-cyber to-nova","from-magenta to-cyber","from-nova to-cyber"][i]}`} />
                  ))}
                </div>
                <div className="text-sm">
                  <div className="flex items-center gap-1">
                    {[...Array(5)].map((_,i)=><Star key={i} className="h-3.5 w-3.5 fill-nova text-nova" />)}
                  </div>
                  <div className="text-muted-foreground">Loved by early learners</div>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.9, delay: 0.2 }}
              className="relative"
            >
              <div className="absolute -inset-10 -z-10 rounded-full bg-nova/30 blur-3xl animate-aurora" />
              <img
                src={aiTutor}
                alt="EduNova AI Tutor mascot"
                width={640}
                height={640}
                className="mx-auto w-full max-w-md animate-float-slow drop-shadow-[0_30px_60px_oklch(0.68_0.24_295/.5)]"
              />
              <div className="glass-strong absolute bottom-4 left-4 rounded-2xl p-4 shadow-elevated animate-fade-up">
                <div className="flex items-center gap-3">
                  <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  <div className="text-xs">AI Tutor is <span className="font-semibold">online</span></div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* STATS */}
      <section className="border-y border-border/50 bg-background/40 backdrop-blur">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-6 py-10 md:grid-cols-4">
          {stats.map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="text-center"
            >
              <div className="text-gradient-nova font-display text-4xl font-bold md:text-5xl">{s.value}</div>
              <div className="mt-1 text-sm text-muted-foreground">{s.label}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* FEATURES */}
      <section id="about" className="mx-auto max-w-7xl px-6 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <div className="glass mx-auto inline-flex rounded-full px-4 py-1.5 text-xs font-medium">Why EduNova</div>
          <h2 className="mt-4 font-display text-4xl font-bold md:text-5xl">
            Built for the way <span className="text-gradient-nova">you</span> actually learn
          </h2>
          <p className="mt-4 text-muted-foreground">
            Every feature exists to keep you curious, unblock you fast, and turn effort into momentum.
          </p>
        </div>

        <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              whileHover={{ y: -6 }}
              className="glass shadow-card group relative overflow-hidden rounded-2xl p-6 transition"
            >
              <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-nova/20 opacity-0 blur-2xl transition group-hover:opacity-100" />
              <div className="relative">
                <div className="bg-gradient-nova mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl glow-nova">
                  <f.icon className="h-6 w-6 text-nova-foreground" />
                </div>
                <h3 className="font-display text-xl font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* AI TUTOR PREVIEW */}
      <section className="mx-auto max-w-7xl px-6 py-24">
        <div className="glass-strong shadow-elevated overflow-hidden rounded-3xl">
          <div className="grid gap-10 p-10 md:grid-cols-2 md:p-16">
            <div className="space-y-6">
              <div className="glass inline-flex rounded-full px-4 py-1.5 text-xs font-medium">
                <Bot className="mr-2 h-3.5 w-3.5 text-nova" /> AI Workspace
              </div>
              <h2 className="font-display text-4xl font-bold md:text-5xl">
                Your <span className="text-gradient-nova">always-on</span> study partner
              </h2>
              <p className="text-muted-foreground">
                Ask questions in plain English. Get streamed answers with code, math, and clear
                explanations. The tutor knows what you're studying and adapts to your level.
              </p>
              <Link
                to="/ai-tutor"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-5 py-3 text-sm font-semibold text-nova-foreground glow-nova"
              >
                Talk to the AI Tutor <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="glass rounded-2xl p-5 text-sm">
              <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
                <div className="h-2 w-2 rounded-full bg-emerald-400" /> Live conversation
              </div>
              <div className="space-y-3">
                <div className="rounded-2xl bg-secondary/70 p-3">Can you explain recursion with a simple example?</div>
                <div className="rounded-2xl bg-nova/15 border border-nova/25 p-3">
                  Sure! Recursion is when a function calls itself with a smaller version of the problem. Classic example — factorial:
                  <pre className="mt-2 overflow-x-auto rounded-lg bg-background/60 p-3 text-xs"><code>{`def fact(n):
  if n <= 1: return 1
  return n * fact(n - 1)`}</code></pre>
                  Every call reduces <code>n</code> until it hits the base case. Want me to walk through the call stack?
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="mx-auto max-w-7xl px-6 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-4xl font-bold md:text-5xl">Loved by learners</h2>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {testimonials.map((t) => (
            <div key={t.name} className="glass shadow-card rounded-2xl p-6">
              <div className="mb-2 flex gap-1">
                {[...Array(5)].map((_,i)=><Star key={i} className="h-4 w-4 fill-nova text-nova" />)}
              </div>
              <p className="text-sm text-foreground/90">"{t.text}"</p>
              <div className="mt-4 text-sm">
                <div className="font-semibold">{t.name}</div>
                <div className="text-muted-foreground">{t.role}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section id="pricing" className="mx-auto max-w-5xl px-6 py-24">
        <div className="glass-strong shadow-elevated relative overflow-hidden rounded-3xl p-14 text-center">
          <div className="absolute -left-20 -top-20 h-64 w-64 rounded-full bg-nova/30 blur-3xl animate-aurora" />
          <div className="absolute -bottom-20 -right-20 h-64 w-64 rounded-full bg-cyber/30 blur-3xl animate-aurora" />
          <div className="relative">
            <h2 className="font-display text-4xl font-bold md:text-5xl">
              Ready to <span className="text-gradient-nova">level up</span>?
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-muted-foreground">
              Join EduNova AI — free to start, no card required.
            </p>
            <Link
              to="/auth"
              className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-gradient-nova px-8 py-4 text-base font-semibold text-nova-foreground glow-nova transition hover:scale-105"
            >
              Create your free account <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
