import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import {
  CheckCircle2, Circle, BookOpen, Sparkles, Trophy, Loader2,
  Play, Pause, Bookmark, StickyNote, ChevronLeft, ChevronRight,
  Clock, Award, Users, GraduationCap, ListChecks, FileText,
  MessageSquare, Download, Layers, Trash2, Volume2, Maximize2, Network,
} from "lucide-react";
import { readAiTextStream } from "@/lib/ai-stream";
import { MindMapPanel } from "@/components/MindMap";
import { useServerFn } from "@tanstack/react-start";
import { awardLessonComplete } from "@/lib/rewards.functions";


export const Route = createFileRoute("/_authenticated/courses/$slug")({
  head: ({ params }) => ({
    meta: [
      { name: "description", content: "Study course lessons and track your learning progress." },
      { property: "og:title", content: "Course — EduNova AI" },
      { property: "og:description", content: "Study course lessons and track your learning progress." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },{ title: `${params.slug} — EduNova AI` }],
  }),
  component: CourseDetail,
});

type Tab = "lesson" | "chapters" | "notes" | "bookmarks" | "mindmap" | "outcomes" | "resources" | "discussion";

function fmtTime(s: number) {
  if (!isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

function CourseDetail() {
  const { slug } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const awardLessonCompleteFn = useServerFn(awardLessonComplete);

  const [userId, setUserId] = useState<string | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("lesson");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [pinTimestamp, setPinTimestamp] = useState(true);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAnswer, setAiAnswer] = useState("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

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
      const { data } = await supabase.from("lessons").select("*")
        .eq("course_id", course!.id).order("sort_order");
      return data ?? [];
    },
  });

  const { data: quizzes } = useQuery({
    queryKey: ["quizzes", course?.id],
    enabled: !!course?.id,
    queryFn: async () => {
      const { data } = await supabase.from("quizzes").select("*")
        .eq("course_id", course!.id).order("sort_order");
      return data ?? [];
    },
  });

  const { data: progress } = useQuery({
    queryKey: ["lesson_progress", userId, course?.id],
    enabled: !!userId && !!lessons,
    queryFn: async () => {
      const ids = (lessons ?? []).map((l) => l.id);
      if (!ids.length) return [];
      const { data } = await supabase.from("lesson_progress").select("*")
        .eq("user_id", userId!).in("lesson_id", ids);
      return data ?? [];
    },
  });

  const { data: bookmarks } = useQuery({
    queryKey: ["bookmarks", userId, activeLessonId],
    enabled: !!userId && !!activeLessonId,
    queryFn: async () => {
      const { data } = await supabase.from("lesson_bookmarks").select("*")
        .eq("user_id", userId!).eq("lesson_id", activeLessonId!)
        .order("time_seconds");
      return data ?? [];
    },
  });

  const { data: notes } = useQuery({
    queryKey: ["notes", userId, activeLessonId],
    enabled: !!userId && !!activeLessonId,
    queryFn: async () => {
      const { data } = await supabase.from("lesson_notes").select("*")
        .eq("user_id", userId!).eq("lesson_id", activeLessonId!)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  useEffect(() => {
    if (lessons && lessons.length && !activeLessonId) setActiveLessonId(lessons[0].id);
  }, [lessons, activeLessonId]);

  useEffect(() => {
    if (!userId || !course?.id) return;
    supabase.from("enrollments")
      .upsert({ user_id: userId, course_id: course.id }, { onConflict: "user_id,course_id" })
      .then(() => {});
  }, [userId, course?.id]);

  // Reset player state on lesson change
  useEffect(() => {
    setCurrentTime(0);
    setDuration(0);
    setPlaying(false);
    setAiAnswer("");
  }, [activeLessonId]);

  const active = lessons?.find((l) => l.id === activeLessonId);
  const activeIndex = lessons?.findIndex((l) => l.id === activeLessonId) ?? -1;
  const completedIds = new Set(progress?.map((p) => p.lesson_id) ?? []);
  const progressPct = lessons?.length ? Math.round((completedIds.size / lessons.length) * 100) : 0;

  const outcomes = useMemo(() => {
    if (!course) return [];
    const base = [
      `Master the fundamentals of ${course.title}`,
      `Apply ${course.category.toLowerCase()} concepts to real problems`,
      `Build a portfolio-ready project by the end of the course`,
      `Pass every quiz with confidence and earn a certificate`,
    ];
    return base;
  }, [course]);

  const skills = useMemo(() => {
    if (!course) return [];
    return [course.category, course.level, "Problem solving", "Critical thinking", "Practice"];
  }, [course]);

  async function markComplete() {
    if (!userId || !active || !course) return;
    if (completedIds.has(active.id)) return toast.info("Already completed");
    try {
      const res = await awardLessonCompleteFn({
        data: { lessonId: active.id, courseId: course.id },
      });
      qc.invalidateQueries({ queryKey: ["lesson_progress"] });
      qc.invalidateQueries({ queryKey: ["profile"] });
      qc.invalidateQueries({ queryKey: ["enrollment"] });
      if (res.alreadyCompleted) toast.info("Already completed");
      else toast.success(`+${res.xpAwarded} XP earned!`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not mark complete");
    }
  }


  async function addBookmark() {
    if (!userId || !active) return;
    const t = videoRef.current?.currentTime ?? currentTime ?? 0;
    const label = prompt("Bookmark label (optional):", `Bookmark at ${fmtTime(t)}`) ?? "";
    const { error } = await supabase.from("lesson_bookmarks")
      .insert({ user_id: userId, lesson_id: active.id, time_seconds: t, label });
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["bookmarks", userId, active.id] });
    toast.success(`Bookmarked at ${fmtTime(t)}`);
  }

  async function deleteBookmark(id: string) {
    const { error } = await supabase.from("lesson_bookmarks").delete().eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["bookmarks", userId, active?.id] });
  }

  function seekTo(t: number) {
    if (videoRef.current) {
      videoRef.current.currentTime = t;
      videoRef.current.play().catch(() => {});
    } else {
      setCurrentTime(t);
    }
  }

  async function saveNote() {
    if (!userId || !active || !noteDraft.trim()) return;
    const t = pinTimestamp ? (videoRef.current?.currentTime ?? currentTime) : null;
    const { error } = await supabase.from("lesson_notes")
      .insert({ user_id: userId, lesson_id: active.id, time_seconds: t, content: noteDraft.trim() });
    if (error) return toast.error(error.message);
    setNoteDraft("");
    qc.invalidateQueries({ queryKey: ["notes", userId, active.id] });
    toast.success("Note saved");
  }

  async function deleteNote(id: string) {
    const { error } = await supabase.from("lesson_notes").delete().eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["notes", userId, active?.id] });
  }

  async function askAiExplain() {
    if (!active) return;
    setAiOpen(true);
    setAiLoading(true);
    setAiAnswer("");
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      const stamp = videoRef.current?.currentTime ?? currentTime ?? 0;
      const prompt = `Explain this part of the lesson "${active.title}" from the "${course?.title}" course${
        stamp > 0 ? ` around timestamp ${fmtTime(stamp)}` : ""
      }. Use the lesson content as context:\n\n---\n${active.content?.slice(0, 3000) ?? ""}\n---\n\nGive a clear, concise explanation with an example.`;
      const res = await fetch("/api/ai-tutor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: JSON.stringify({ messages: [{ role: "user", content: prompt }] }),
      });
      if (!res.ok || !res.body) throw new Error(`AI request failed (${res.status})`);
      await readAiTextStream(res.body, (text) => setAiAnswer(text));
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to get explanation";
      toast.error(msg);
    } finally {
      setAiLoading(false);
    }
  }

  function goPrev() {
    if (!lessons || activeIndex <= 0) return;
    setActiveLessonId(lessons[activeIndex - 1].id);
    setTab("lesson");
  }
  function goNext() {
    if (!lessons || activeIndex < 0 || activeIndex >= lessons.length - 1) return;
    setActiveLessonId(lessons[activeIndex + 1].id);
    setTab("lesson");
  }

  if (!course) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const ringCirc = 2 * Math.PI * 42;
  const ringOffset = ringCirc - (progressPct / 100) * ringCirc;

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-navy text-white shadow-elevated">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-accent/30 blur-3xl" />
        <div className="relative grid gap-6 p-8 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur">{course.category}</span>
              <span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur">{course.level}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 backdrop-blur">
                <Clock className="h-3 w-3" /> {course.duration_hours ?? 10}h
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 backdrop-blur">
                <Award className="h-3 w-3" /> Certificate
              </span>
            </div>
            <div className="mt-4 flex items-center gap-4">
              <div className="grid h-16 w-16 place-items-center rounded-2xl bg-white/15 text-4xl backdrop-blur">
                {course.emoji ?? "📘"}
              </div>
              <div>
                <h1 className="font-display text-3xl font-bold md:text-4xl">{course.title}</h1>
                <p className="mt-1 max-w-2xl text-white/80">{course.description}</p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 backdrop-blur">
                <GraduationCap className="h-4 w-4" /> EduNova AI Faculty
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 backdrop-blur">
                <Users className="h-4 w-4" /> Self-paced
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 backdrop-blur">
                <ListChecks className="h-4 w-4" /> {lessons?.length ?? 0} lessons
              </div>
            </div>
          </div>

          {/* Progress ring */}
          <div className="flex items-center justify-center">
            <div className="relative">
              <svg width="120" height="120" viewBox="0 0 100 100" className="-rotate-90">
                <circle cx="50" cy="50" r="42" strokeWidth="8" className="fill-none stroke-white/15" />
                <circle
                  cx="50" cy="50" r="42" strokeWidth="8" strokeLinecap="round"
                  className="fill-none stroke-white transition-[stroke-dashoffset] duration-700"
                  strokeDasharray={ringCirc} strokeDashoffset={ringOffset}
                />
              </svg>
              <div className="absolute inset-0 grid place-items-center">
                <div className="text-center">
                  <div className="font-display text-2xl font-bold">{progressPct}%</div>
                  <div className="text-[10px] uppercase tracking-widest text-white/70">progress</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[320px_1fr]">
        {/* Chapters sidebar */}
        <aside className="glass rounded-2xl p-3 shadow-card lg:sticky lg:top-20 lg:self-start">
          <div className="mb-2 flex items-center gap-2 px-2 pt-1 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            <BookOpen className="h-3.5 w-3.5" /> Chapters
          </div>
          <div className="max-h-[60vh] space-y-1 overflow-y-auto pr-1">
            {lessons?.map((l, i) => {
              const done = completedIds.has(l.id);
              const isActive = l.id === activeLessonId;
              return (
                <button
                  key={l.id}
                  onClick={() => { setActiveLessonId(l.id); setTab("lesson"); }}
                  className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-all ${
                    isActive
                      ? "bg-gradient-navy text-white shadow-card"
                      : "hover:bg-[color:var(--hover)] text-foreground"
                  }`}
                >
                  {done
                    ? <CheckCircle2 className={`h-4 w-4 shrink-0 ${isActive ? "text-white" : "text-[color:var(--success)]"}`} />
                    : <Circle className={`h-4 w-4 shrink-0 ${isActive ? "text-white/70" : "text-muted-foreground"}`} />}
                  <span className={`min-w-4 text-xs ${isActive ? "text-white/70" : "text-muted-foreground"}`}>{String(i + 1).padStart(2, "0")}</span>
                  <span className="line-clamp-1 flex-1 font-medium">{l.title}</span>
                  <span className={`text-[10px] ${isActive ? "text-white/70" : "text-muted-foreground"}`}>{l.duration_minutes}m</span>
                </button>
              );
            })}
          </div>

          {quizzes && quizzes.length > 0 && (
            <>
              <div className="mt-3 mb-2 flex items-center gap-2 px-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                <Trophy className="h-3.5 w-3.5" /> Quizzes
              </div>
              <div className="space-y-1">
                {quizzes.map((q) => (
                  <button
                    key={q.id}
                    onClick={() => navigate({ to: "/quiz/$id", params: { id: q.id } })}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition hover:bg-[color:var(--hover)]"
                  >
                    <Trophy className="h-4 w-4 shrink-0 text-primary" />
                    <span className="line-clamp-1 flex-1 font-medium">{q.title}</span>
                    <span className="text-[10px] text-muted-foreground">+{q.xp_reward} XP</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </aside>

        {/* Main pane */}
        <section className="min-w-0">
          {/* Tabs */}
          <div className="mb-4 flex flex-wrap gap-1 rounded-2xl bg-card p-1 shadow-card">
            {([
              ["lesson", "Lesson", BookOpen],
              ["chapters", "Chapters", Layers],
              ["notes", "Notes", StickyNote],
              ["bookmarks", "Bookmarks", Bookmark],
              ["mindmap", "Mind Map", Network],
              ["outcomes", "Outcomes", ListChecks],
              ["resources", "Resources", Download],
              ["discussion", "Discussion", MessageSquare],
            ] as const).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition ${
                  tab === id
                    ? "bg-gradient-navy text-white shadow-card"
                    : "text-muted-foreground hover:bg-[color:var(--hover)] hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>

          {tab === "lesson" && active && (
            <article className="rounded-2xl bg-card p-6 shadow-card md:p-8">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs uppercase tracking-widest text-muted-foreground">
                    Lesson {activeIndex + 1} of {lessons?.length}
                  </div>
                  <h2 className="mt-1 font-display text-2xl font-bold">{active.title}</h2>
                </div>
                <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" /> ~{active.duration_minutes} min
                </div>
              </div>

              {/* Video / reader */}
              {active.video_url ? (
                <div className="group relative overflow-hidden rounded-2xl bg-black">
                  <video
                    ref={videoRef}
                    src={active.video_url}
                    className="aspect-video w-full"
                    controls
                    onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                    onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
                    onPlay={() => setPlaying(true)}
                    onPause={() => setPlaying(false)}
                  />
                  <div className="pointer-events-none absolute left-3 top-3 rounded-md bg-black/60 px-2 py-1 text-[11px] font-medium text-white backdrop-blur">
                    {fmtTime(currentTime)} / {fmtTime(duration)}
                  </div>
                </div>
              ) : (
                <div className="relative overflow-hidden rounded-2xl bg-gradient-navy p-8 text-white shadow-card">
                  <div className="pointer-events-none absolute inset-0 opacity-30" style={{ background: "radial-gradient(circle at 30% 20%, rgba(255,255,255,0.4), transparent 60%)" }} />
                  <div className="relative flex items-center gap-4">
                    <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white/15 backdrop-blur">
                      <FileText className="h-7 w-7" />
                    </div>
                    <div>
                      <div className="text-xs uppercase tracking-widest text-white/70">Reading lesson</div>
                      <div className="font-display text-lg font-semibold">Interactive text lesson</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Player controls: bookmark / AI explain */}
              <div className="mt-4 flex flex-wrap gap-2">
                {active.video_url && (
                  <>
                    <button
                      onClick={() => {
                        const v = videoRef.current; if (!v) return;
                        v.paused ? v.play() : v.pause();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-3 py-2 text-sm font-medium hover:bg-[color:var(--hover)]"
                    >
                      {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      {playing ? "Pause" : "Play"}
                    </button>
                    <button
                      onClick={() => { if (videoRef.current) videoRef.current.currentTime = Math.max(0, currentTime - 10); }}
                      className="rounded-xl bg-secondary px-3 py-2 text-sm font-medium hover:bg-[color:var(--hover)]"
                    >-10s</button>
                    <button
                      onClick={() => { if (videoRef.current) videoRef.current.currentTime = Math.min(duration, currentTime + 10); }}
                      className="rounded-xl bg-secondary px-3 py-2 text-sm font-medium hover:bg-[color:var(--hover)]"
                    >+10s</button>
                  </>
                )}
                <button
                  onClick={addBookmark}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-3 py-2 text-sm font-medium hover:bg-[color:var(--hover)]"
                >
                  <Bookmark className="h-4 w-4 text-primary" /> Bookmark {active.video_url && <>at {fmtTime(currentTime)}</>}
                </button>
                <button
                  onClick={askAiExplain}
                  disabled={aiLoading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-navy px-3 py-2 text-sm font-semibold text-white glow-nova transition hover:opacity-90 disabled:opacity-60"
                >
                  {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  AI Explain{active.video_url && currentTime > 0 ? ` @ ${fmtTime(currentTime)}` : ""}
                </button>
              </div>

              {/* Streaming AI answer */}
              {aiOpen && (
                <div className="mt-4 rounded-2xl border border-border bg-[color:var(--hover)]/50 p-5">
                  <div className="mb-2 flex items-center justify-between">
                    <div className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
                      <Sparkles className="h-4 w-4" /> EduNova AI Tutor
                    </div>
                    <button onClick={() => setAiOpen(false)} className="text-xs text-muted-foreground hover:text-foreground">Close</button>
                  </div>
                  <div className="prose prose-sm max-w-none prose-headings:font-display">
                    {aiAnswer
                      ? <ReactMarkdown>{aiAnswer}</ReactMarkdown>
                      : <div className="text-sm text-muted-foreground">Thinking…</div>}
                  </div>
                </div>
              )}

              {/* Lesson content */}
              <div className="prose mt-8 max-w-none prose-headings:font-display prose-code:rounded prose-code:bg-secondary prose-code:px-1.5 prose-code:py-0.5 prose-pre:rounded-xl prose-pre:bg-[oklch(0.96_0.01_250)] prose-pre:border prose-pre:border-border prose-a:text-primary">
                <ReactMarkdown>{active.content}</ReactMarkdown>
              </div>

              {/* Nav + complete */}
              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
                <button
                  onClick={goPrev} disabled={activeIndex <= 0}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-4 py-2.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40 hover:bg-[color:var(--hover)]"
                >
                  <ChevronLeft className="h-4 w-4" /> Previous
                </button>
                <button
                  onClick={markComplete}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-navy px-5 py-2.5 text-sm font-semibold text-white shadow-card transition hover:scale-[1.02] hover:opacity-95"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {completedIds.has(active.id) ? "Completed" : "Mark complete · +10 XP"}
                </button>
                <button
                  onClick={goNext} disabled={!lessons || activeIndex >= lessons.length - 1}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-4 py-2.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40 hover:bg-[color:var(--hover)]"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </article>
          )}

          {tab === "chapters" && (
            <div className="rounded-2xl bg-card p-6 shadow-card">
              <h3 className="mb-4 font-display text-xl font-bold">Interactive timeline</h3>
              <ol className="relative space-y-4 border-l-2 border-border pl-6">
                {lessons?.map((l, i) => {
                  const done = completedIds.has(l.id);
                  return (
                    <li key={l.id} className="relative">
                      <span className={`absolute -left-[31px] top-1 grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold ${
                        done ? "bg-[color:var(--success)] text-white" : "bg-gradient-navy text-white"
                      }`}>{done ? "✓" : i + 1}</span>
                      <button
                        onClick={() => { setActiveLessonId(l.id); setTab("lesson"); }}
                        className="group block w-full rounded-xl p-3 text-left transition hover:bg-[color:var(--hover)]"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="font-medium">{l.title}</div>
                          <div className="text-xs text-muted-foreground">{l.duration_minutes} min</div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {tab === "notes" && (
            <div className="rounded-2xl bg-card p-6 shadow-card">
              <h3 className="mb-4 font-display text-xl font-bold">Notes for “{active?.title}”</h3>
              <div className="mb-4 rounded-xl border border-border p-3">
                <textarea
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Type a note… it saves against this lesson."
                  className="w-full resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                  rows={3}
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={pinTimestamp}
                      onChange={(e) => setPinTimestamp(e.target.checked)}
                      className="accent-[color:var(--primary)]"
                    />
                    Pin to timestamp {active?.video_url && <>({fmtTime(currentTime)})</>}
                  </label>
                  <button
                    onClick={saveNote}
                    disabled={!noteDraft.trim()}
                    className="rounded-lg bg-gradient-navy px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-40"
                  >
                    Save note
                  </button>
                </div>
              </div>
              <div className="space-y-3">
                {(notes ?? []).length === 0 && (
                  <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                    No notes yet — write your first thought above.
                  </div>
                )}
                {notes?.map((n) => (
                  <div key={n.id} className="group rounded-xl border border-border bg-white p-3 shadow-card">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        {n.time_seconds != null && (
                          <button
                            onClick={() => seekTo(Number(n.time_seconds))}
                            className="mb-1 inline-flex items-center gap-1 rounded-md bg-[color:var(--hover)] px-2 py-0.5 text-[11px] font-medium text-primary"
                          >
                            <Play className="h-3 w-3" /> {fmtTime(Number(n.time_seconds))}
                          </button>
                        )}
                        <div className="whitespace-pre-wrap text-sm">{n.content}</div>
                      </div>
                      <button
                        onClick={() => deleteNote(n.id)}
                        className="rounded-md p-1.5 text-muted-foreground opacity-0 transition group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "bookmarks" && (
            <div className="rounded-2xl bg-card p-6 shadow-card">
              <h3 className="mb-4 font-display text-xl font-bold">Bookmarks in “{active?.title}”</h3>
              {(bookmarks ?? []).length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  Add a bookmark from the lesson to jump back to key moments.
                </div>
              ) : (
                <ul className="space-y-2">
                  {bookmarks?.map((b) => (
                    <li key={b.id} className="group flex items-center gap-3 rounded-xl border border-border bg-white p-3 shadow-card">
                      <button
                        onClick={() => seekTo(Number(b.time_seconds))}
                        className="inline-flex items-center gap-1 rounded-lg bg-gradient-navy px-2.5 py-1 text-xs font-semibold text-white"
                      >
                        <Play className="h-3 w-3" /> {fmtTime(Number(b.time_seconds))}
                      </button>
                      <div className="flex-1 text-sm">{b.label || "Bookmark"}</div>
                      <button
                        onClick={() => deleteBookmark(b.id)}
                        className="rounded-md p-1.5 text-muted-foreground opacity-0 transition group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {tab === "outcomes" && (
            <div className="rounded-2xl bg-card p-6 shadow-card">
              <h3 className="mb-4 font-display text-xl font-bold">What you'll learn</h3>
              <div className="grid gap-3 md:grid-cols-2">
                {outcomes.map((o, i) => (
                  <div key={i} className="flex items-start gap-3 rounded-xl border border-border p-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[color:var(--success)]" />
                    <div className="text-sm">{o}</div>
                  </div>
                ))}
              </div>
              <h3 className="mb-3 mt-8 font-display text-xl font-bold">Skills you'll gain</h3>
              <div className="flex flex-wrap gap-2">
                {skills.map((s) => (
                  <span key={s} className="rounded-full border border-border bg-[color:var(--hover)] px-3 py-1 text-xs font-medium text-primary">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          {tab === "mindmap" && (
            <MindMapPanel
              userId={userId}
              courseId={course.id}
              lessonId={active?.id ?? null}
              defaultTopic={active?.title ?? course.title}
            />
          )}

          {tab === "resources" && (
            <div className="rounded-2xl bg-card p-6 shadow-card">
              <h3 className="mb-4 font-display text-xl font-bold">Resources</h3>
              <div className="text-sm text-muted-foreground">
                Downloadable resources will appear here as your instructor uploads them.
              </div>
            </div>
          )}

          {tab === "discussion" && (
            <div className="rounded-2xl bg-card p-6 shadow-card">
              <h3 className="mb-4 font-display text-xl font-bold">Discussion</h3>
              <div className="text-sm text-muted-foreground">
                Community discussion for this course is coming with the community module. Use the AI Tutor for now.
              </div>
              <Link
                to="/ai-tutor"
                search={{ q: `I'm learning ${course.title}. Can you help me?` }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-gradient-navy px-4 py-2 text-sm font-semibold text-white"
              >
                <Sparkles className="h-4 w-4" /> Ask AI Tutor
              </Link>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
