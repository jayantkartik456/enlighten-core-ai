import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { apiFetch } from "@/lib/api-client";
import { Sparkles, Wand2, Loader2, BookOpen, Target, Users, ArrowRight } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/create")({
  head: () => ({
    meta: [
      { title: "AI Course Creator — EduNova AI" },
      { name: "description", content: "Design a complete, personalized course in seconds with AI." },
      { property: "og:title", content: "AI Course Creator — EduNova AI" },
      { property: "og:description", content: "Design a complete, personalized course in seconds with AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CreateCoursePage,
});

const TEMPLATES = [
  { title: "Prompt Engineering", topic: "Prompt engineering for LLMs — patterns, examples, evaluation", emoji: "🧠" },
  { title: "Rust for Web Devs", topic: "Rust for web developers — ownership, async, and building a REST API", emoji: "🦀" },
  { title: "Financial Literacy", topic: "Personal finance fundamentals — budgeting, investing, taxes", emoji: "💰" },
  { title: "SwiftUI Basics", topic: "Building iOS apps with SwiftUI from scratch", emoji: "📱" },
  { title: "Data Viz with D3", topic: "Data visualization with D3.js — scales, axes, interactive charts", emoji: "📊" },
  { title: "Quantum Computing 101", topic: "Quantum computing intuition — qubits, gates, Grover, Shor", emoji: "⚛️" },
];

function CreateCoursePage() {
  const navigate = useNavigate();
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState<"Beginner" | "Intermediate" | "Advanced">("Beginner");
  const [numLessons, setNumLessons] = useState(8);
  const [audience, setAudience] = useState("self-learners");
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<string>("");

  const generate = async () => {
    const t = topic.trim();
    if (!t) {
      toast.error("Please enter a topic");
      return;
    }
    setBusy(true);
    setPhase("Designing curriculum…");
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error("Not signed in");

      // Simulated phase progression while server works
      const phases = [
        "Designing curriculum…",
        "Writing lessons…",
        "Building quiz…",
        "Saving your course…",
      ];
      let i = 0;
      const timer = setInterval(() => {
        i = Math.min(i + 1, phases.length - 1);
        setPhase(phases[i]);
      }, 8000);

      const res = await apiFetch("/api/course-creator", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ topic: t, level, num_lessons: numLessons, audience }),
      });
      clearInterval(timer);
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || "Course generation failed");
      }
      const { slug } = (await res.json()) as { slug: string };
      toast.success("Course created!");
      navigate({ to: "/courses/$slug", params: { slug } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
      setPhase("");
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="glass-strong relative overflow-hidden rounded-3xl p-8 shadow-elevated md:p-10">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-primary/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Sparkles className="h-3.5 w-3.5" /> AI Course Creator
          </div>
          <h1 className="mt-3 font-display text-3xl font-bold md:text-4xl">
            Turn any topic into a <span className="text-gradient-nova">complete course</span>
          </h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Describe what you want to learn. AI writes the curriculum, lessons, and a graded quiz — then saves it to your library.
          </p>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="glass rounded-3xl p-6 shadow-card md:p-8">
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            What do you want to learn?
          </label>
          <textarea
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. Modern React patterns with Server Components and Suspense"
            rows={4}
            disabled={busy}
            className="mt-2 w-full resize-none rounded-2xl border border-border bg-input px-4 py-3 text-sm outline-none focus:border-nova"
          />

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Target className="mr-1 inline h-3 w-3" /> Level
              </label>
              <div className="mt-2 flex rounded-xl border border-border bg-input p-1">
                {(["Beginner", "Intermediate", "Advanced"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLevel(l)}
                    disabled={busy}
                    className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                      level === l ? "bg-gradient-nova text-white shadow-glow" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <BookOpen className="mr-1 inline h-3 w-3" /> Lessons ({numLessons})
              </label>
              <input
                type="range" min={6} max={12} step={1}
                value={numLessons}
                onChange={(e) => setNumLessons(Number(e.target.value))}
                disabled={busy}
                className="mt-3 w-full accent-primary"
              />
            </div>
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Users className="mr-1 inline h-3 w-3" /> Audience
              </label>
              <input
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                placeholder="self-learners, students…"
                disabled={busy}
                className="mt-2 w-full rounded-xl border border-border bg-input px-3 py-2 text-sm outline-none focus:border-nova"
              />
            </div>
          </div>

          <button
            onClick={generate}
            disabled={busy}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-nova px-6 py-4 text-sm font-bold text-white shadow-glow transition hover:opacity-90 disabled:opacity-70"
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> {phase || "Generating…"}
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" /> Generate course
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>

          <p className="mt-3 text-center text-[11px] text-muted-foreground">
            Typically 15–40 seconds. You'll be auto-enrolled and taken to the course.
          </p>
        </div>

        <aside className="glass rounded-3xl p-6 shadow-card md:p-7">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Start from a template
          </div>
          <div className="mt-3 grid gap-2">
            {TEMPLATES.map((t) => (
              <button
                key={t.title}
                onClick={() => setTopic(t.topic)}
                disabled={busy}
                className="group flex items-center gap-3 rounded-2xl border border-border/60 bg-card/50 px-3 py-3 text-left transition hover:border-primary/50 hover:bg-hover"
              >
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-nova text-lg">
                  {t.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{t.title}</div>
                  <div className="truncate text-[11px] text-muted-foreground">{t.topic}</div>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
              </button>
            ))}
          </div>
        </aside>
      </div>
    </main>
  );
}
