import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import { CheckCircle2, Circle, BookOpen, Sparkles, Trophy, Loader2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/courses/$slug")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.slug} — EduNova AI` },
    ],
  }),
  component: CourseDetail,
});

function CourseDetail() {
  const { slug } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);

  useEffect(() => { supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null)); }, []);

  const { data: course } = useQuery({
    queryKey: ["course", slug],
    queryFn: async () => {
      const { data } = await supabase.from("courses").select("*").eq("slug", slug).maybeSingle();
      return data;
    },
  });

  const { data: lessons } = useQuery({
    queryKey: ["lessons", course?.id],
    enabled: !!course?.id,
    queryFn: async () => {
      const { data } = await supabase.from("lessons").select("*").eq("course_id", course!.id).order("sort_order");
      return data ?? [];
    },
  });

  const { data: quizzes } = useQuery({
    queryKey: ["quizzes", course?.id],
    enabled: !!course?.id,
    queryFn: async () => {
      const { data } = await supabase.from("quizzes").select("*").eq("course_id", course!.id).order("sort_order");
      return data ?? [];
    },
  });

  const { data: progress } = useQuery({
    queryKey: ["lesson_progress", userId, course?.id],
    enabled: !!userId && !!lessons,
    queryFn: async () => {
      const ids = (lessons ?? []).map((l) => l.id);
      if (!ids.length) return [];
      const { data } = await supabase.from("lesson_progress").select("*").eq("user_id", userId!).in("lesson_id", ids);
      return data ?? [];
    },
  });

  useEffect(() => {
    if (lessons && lessons.length && !activeLessonId) setActiveLessonId(lessons[0].id);
  }, [lessons, activeLessonId]);

  // Auto-enroll
  useEffect(() => {
    if (!userId || !course?.id) return;
    (async () => {
      await supabase.from("enrollments").upsert({ user_id: userId, course_id: course.id }, { onConflict: "user_id,course_id" });
    })();
  }, [userId, course?.id]);

  const active = lessons?.find((l) => l.id === activeLessonId);
  const completedIds = new Set(progress?.map((p) => p.lesson_id) ?? []);
  const progressPct = lessons?.length ? Math.round((completedIds.size / lessons.length) * 100) : 0;

  const markComplete = async () => {
    if (!userId || !active) return;
    if (completedIds.has(active.id)) {
      toast.info("Already completed");
      return;
    }
    const { error } = await supabase.from("lesson_progress").insert({ user_id: userId, lesson_id: active.id });
    if (error) return toast.error(error.message);
    await supabase.rpc("update_updated_at_column").throwOnError().catch(() => {});
    // XP bump
    const { data: prof } = await supabase.from("profiles").select("xp").eq("id", userId).maybeSingle();
    await supabase.from("profiles").update({ xp: (prof?.xp ?? 0) + 10 }).eq("id", userId);
    // Update enrollment progress
    if (course) {
      const newPct = lessons?.length ? Math.round(((completedIds.size + 1) / lessons.length) * 100) : 0;
      await supabase.from("enrollments").update({ progress_percent: newPct }).eq("user_id", userId).eq("course_id", course.id);
    }
    qc.invalidateQueries({ queryKey: ["lesson_progress"] });
    qc.invalidateQueries({ queryKey: ["profile"] });
    toast.success("+10 XP earned!");
  };

  if (!course) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-nova" />
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* HERO */}
      <div className="glass-strong relative overflow-hidden rounded-3xl p-8 shadow-elevated">
        <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full opacity-40 blur-3xl"
          style={{ background: course.color ?? "var(--nova)" }} />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="text-6xl">{course.emoji}</div>
            <div>
              <div className="flex gap-2">
                <span className="rounded-md bg-secondary px-2 py-0.5 text-xs">{course.category}</span>
                <span className="rounded-md bg-secondary px-2 py-0.5 text-xs">{course.level}</span>
              </div>
              <h1 className="mt-2 font-display text-3xl font-bold md:text-4xl">{course.title}</h1>
              <p className="mt-1 max-w-xl text-muted-foreground">{course.description}</p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted-foreground">Your progress</div>
            <div className="text-gradient-nova font-display text-4xl font-bold">{progressPct}%</div>
            <div className="mt-2 h-2 w-40 overflow-hidden rounded-full bg-secondary">
              <div className="h-full bg-gradient-nova" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[320px_1fr]">
        {/* Sidebar */}
        <aside className="glass rounded-2xl p-4 lg:sticky lg:top-20 lg:self-start">
          <div className="mb-2 flex items-center gap-2 px-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            <BookOpen className="h-3.5 w-3.5" /> Lessons
          </div>
          <div className="space-y-1">
            {lessons?.map((l, i) => {
              const done = completedIds.has(l.id);
              const isActive = l.id === activeLessonId;
              return (
                <button key={l.id} onClick={() => setActiveLessonId(l.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                    isActive ? "bg-nova/15 border border-nova/30" : "hover:bg-secondary/60"
                  }`}>
                  {done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" /> : <Circle className="h-4 w-4 shrink-0 text-muted-foreground" />}
                  <span className="min-w-4 text-xs text-muted-foreground">{i + 1}</span>
                  <span className="line-clamp-1 font-medium">{l.title}</span>
                </button>
              );
            })}
          </div>

          {quizzes && quizzes.length > 0 && (
            <>
              <div className="mt-4 mb-2 flex items-center gap-2 px-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                <Trophy className="h-3.5 w-3.5" /> Quizzes
              </div>
              <div className="space-y-1">
                {quizzes.map((q) => (
                  <button key={q.id} onClick={() => navigate({ to: "/quiz/$id", params: { id: q.id } })}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-secondary/60">
                    <Trophy className="h-4 w-4 shrink-0 text-nova" />
                    <span className="font-medium">{q.title}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </aside>

        {/* Lesson content */}
        <article className="glass rounded-2xl p-8 shadow-card">
          {active ? (
            <>
              <div className="mb-6 flex items-center justify-between">
                <h2 className="font-display text-2xl font-bold">{active.title}</h2>
                <span className="text-xs text-muted-foreground">~{active.duration_minutes} min</span>
              </div>
              <div className="prose prose-invert max-w-none prose-headings:font-display prose-code:rounded prose-code:bg-secondary prose-code:px-1.5 prose-code:py-0.5 prose-pre:rounded-xl prose-pre:bg-background/80 prose-pre:border prose-pre:border-border">
                <ReactMarkdown>{active.content}</ReactMarkdown>
              </div>
              <div className="mt-8 flex flex-wrap gap-3">
                <button onClick={markComplete}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-5 py-2.5 text-sm font-semibold text-nova-foreground glow-nova transition hover:scale-105">
                  <CheckCircle2 className="h-4 w-4" />
                  {completedIds.has(active.id) ? "Completed" : "Mark complete (+10 XP)"}
                </button>
                <Link to="/ai-tutor" search={{ q: `Explain this lesson: ${active.title}` }}
                  className="glass inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium hover:bg-white/10">
                  <Sparkles className="h-4 w-4 text-nova" /> Ask AI Tutor
                </Link>
              </div>
            </>
          ) : (
            <div className="text-muted-foreground">Select a lesson to begin.</div>
          )}
        </article>
      </div>
    </main>
  );
}
