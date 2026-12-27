import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import {
  CheckCircle2,
  Circle,
  BookOpen,
  Sparkles,
  Trophy,
  Loader2,
  Play,
  Pause,
  Bookmark,
  StickyNote,
  ChevronLeft,
  ChevronRight,
  Clock,
  Award,
  Users,
  GraduationCap,
  ListChecks,
  FileText,
  MessageSquare,
  Download,
  Layers,
  Trash2,
  Network,
  RotateCcw,
  Globe,
  ExternalLink,
  Send,
  ThumbsUp,
  Reply,
  NotebookPen,
  BookMarked,
  Wand2,
  Library as LibraryIcon,
  HelpCircle,
  Mic,
  Flame,
  Target,
} from "lucide-react";
import { readAiTextStream } from "@/lib/ai-stream";
import { apiFetch } from "@/lib/api-client";
import { MindMapPanel } from "@/components/MindMap";
import { useServerFn } from "@tanstack/react-start";
import { awardLessonComplete } from "@/lib/rewards.functions";
import { resetEnrolledCourse } from "@/lib/course-redo";
import { NCERT_BY_GRADE } from "@/lib/ebooks";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/courses/$slug")({
  head: () => ({
    meta: [
      { name: "description", content: "Study course lessons with an AI tutor beside you and track your progress." },
      { property: "og:title", content: "Course — EduNova AI" },
      { property: "og:description", content: "Full lessons, notes books, AI tutor research and chapter quizzes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Course — EduNova AI" },
    ],
  }),
  component: CourseDetail,
});

type Tab =
  | "lesson"
  | "chapters"
  | "notes"
  | "bookmarks"
  | "mindmap"
  | "outcomes"
  | "resources"
  | "discussion";

type Lesson = {
  id: string;
  title: string;
  content: string | null;
  duration_minutes: number | null;
  video_url: string | null;
  sort_order: number | null;
};

type TutorMsg = { role: "user" | "assistant"; content: string };

type RevisionNote = {
  id: string;
  title: string;
  summary: string | null;
  key_points: unknown;
  formulas: unknown;
  exam_notes: string | null;
  lesson_id: string | null;
  created_at: string;
};

type DiscussionPost = {
  id: string;
  courseId: string;
  authorId: string;
  authorName: string;
  body: string;
  parentId: string | null;
  createdAt: string;
  likes: string[];

  // computed display fields
  isLiked: boolean;
  timeAgo: string;
};

type LibraryItem = {
  id: string;
  title: string;
  author: string | null;
  description: string | null;
  category: string;
  resource_type: string;
};

function fmtTime(s: number) {
  if (!isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

function timeAgo(iso: string): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const diff = Math.max(0, Date.now() - t);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

function noteToMarkdown(n: RevisionNote): string {
  const kp = Array.isArray(n.key_points)
    ? (n.key_points as Array<{ point?: string; why?: string }>)
    : [];
  const fm = Array.isArray(n.formulas)
    ? (n.formulas as Array<{ name?: string; expression?: string; when?: string }>)
    : [];
  return [
    `# ${n.title}`,
    n.summary ? `> ${n.summary}` : "",
    kp.length
      ? `## Key points\n${kp
          .filter((k) => k && (k.point || k.why))
          .map((k) => `- **${k.point ?? ""}**${k.why ? ` — ${k.why}` : ""}`)
          .join("\n")}`
      : "",
    fm.length
      ? `## Formulas\n${fm
          .filter((f) => f && (f.name || f.expression))
          .map(
            (f) =>
              `- **${f.name ?? "Formula"}**: \`${f.expression ?? ""}\`${f.when ? ` — ${f.when}` : ""}`,
          )
          .join("\n")}`
      : "",
    n.exam_notes ? `## Exam notes & recap\n${n.exam_notes}` : "",
  ]
    .filter((s) => s && s.trim())
    .join("\n\n");
}

function plainExcerpt(markdown: string | null, max = 190): string {
  const clean = String(markdown || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*`_~\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

function slugifyFilename(str: string) {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ncertForCourse(course: { title?: string | null; category?: string | null; description?: string | null }) {
  const text = `${course.title ?? ""} ${course.category ?? ""} ${course.description ?? ""}`.toLowerCase();
  const wanted: string[] = [];
  if (/math|calculus|algebra|geometry|trigonometry|jee/.test(text)) wanted.push("Mathematics");
  if (/physics|mechanics|electrodynamics|jee/.test(text)) wanted.push("Physics");
  if (/chem|organic|inorganic/.test(text)) wanted.push("Chemistry");
  if (/bio|botany|zoology|genetic/.test(text)) wanted.push("Biology");
  if (/computer|programming|javascript|python|react|ai|machine learning|data|cyber|coding/.test(text)) {
    wanted.push("Computer Science");
  }
  if (/english|grammar|writing|literature/.test(text)) wanted.push("English");
  if (/business|econom|finance|account/.test(text)) wanted.push("Accountancy", "Economics");
  const wantedSet = new Set(wanted);
  const out: Array<{ grade: number; code: string; title: string; subject: string; chapters: number; emoji: string }> = [];
  for (const grade of [11, 12, 10]) {
    for (const book of NCERT_BY_GRADE[grade] ?? []) {
      if (book.subject === "Science") continue;
      if (wantedSet.has(book.subject) && !out.some((x) => x.subject === book.subject)) {
        out.push({ grade, ...book });
      }
    }
  }
  if (wantedSet.has("Science") && !out.some((x) => x.subject === "Science")) {
    const sc = (NCERT_BY_GRADE[10] ?? []).find((b) => b.subject === "Science");
    if (sc) out.push({ grade: 10, ...sc });
  }
  return out.slice(0, 3);
}

// ---- Premium color palette ----
const colors = {
  background: "rgb(17 24 39)",
  foreground: "rgb(251 252 252)",
  card: "rgb(30 41 59)",
  border: "rgb(107 114 128)",
  primary: "rgb(139 92 246)",
  primaryForeground: "rgb(251 252 252)",
  muted: "rgb(156 163 175)",
  accent: "rgb(236 72 153)",
  success: "rgb(34 197 94)",
  warning: "rgb(251 191 36)",
  destructive: "rgb(239 68 68)",
  mutedForeground: "rgb(156 163 175)",
  secondary: "rgb(16 185 129)",
  navy: "rgb(17 24 39)",
  gradientNavy: "linear-gradient(135deg, #111827 0%, #0f172a 100%)",
  gradientNova: "linear-gradient(135deg:#{primary} 0%, #{accent} 100%)",
};

// ---- Glassmorphism helpers ----
const glass = (color?: string) => `bg-${color || "card"}/60 backdrop-blur border border-${color || "border"}/60`;
const shadowCard = "shadow-card";
const shadowElevated = "shadow-elevated";

// ---- Animated gradient keyframes ----
const gradientAnimations = {
  aurora: "aurora 8000ms ease infinite",
  nova: "nova 6000ms ease infinite",
  bounce: "bounce 2s ease-in-out infinite",
};

// Spring config for micro-interactions
const spring = {
  type: "spring",
  damping: 20,
  stiffness: 150,
  mass: 1,
};

// Color transition helper
const transition = "transition-all duration-300 ease-out";

// ---- Glow effect utility ----
const glow = (color: string) => `shadow-glow${color ? ` shadow-${color}` : ""}`;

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
  const [pinTimestamp, setPinTimestamp] = useState(false);
  const [redoBusy, setRedoBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // AI Tutor (side panel + research)
  const [tutorMessages, setTutorMessages] = useState<TutorMsg[]>([]);
  const [tutorInput, setTutorInput] = useState("");
  const [tutorBusy, setTutorBusy] = useState(false);
  const [tutorWeb, setTutorWeb] = useState(true);
  const tutorScrollRef = useRef<HTMLDivElement>(null);

  // Notes Book
  const [notesBusy, setNotesBusy] = useState<string | null>(null);
  const [openNoteId, setOpenNoteId] = useState<string | null>(null);
  const notesAutoRef = useRef<string | null>(null);

  // Bookmarks
  const [bookmarkLabel, setBookmarkLabel] = useState("");

  // Discussion
  const [threadDraft, setThreadDraft] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [discussionBusy, setDiscussionBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const { data: course } = useQuery({
    queryKey: ["course", slug],
    queryFn: async () => {
      const { data } = await supabase
        .from("courses")
        .select("*")
        .eq("slug", slug)
        .is("deleted_at", null)
        .maybeSingle();
      return data;
    },
  });

  useEffect(() => {
    if (course?.title) document.title = `${course.title} — EduNova AI`;
  }, [course?.title]);

  const courseId = course?.id ?? "";

  const { data: lessons } = useQuery({
    queryKey: ["lessons", courseId],
    enabled: !!courseId,
    queryFn: async () => {
      const { data } = await supabase
        .from("lessons")
        .select("*")
        .eq("course_id", courseId)
        .order("sort_order");
      return (data ?? []) as Lesson[];
    },
  });

  const { data: quizzes } = useQuery({
    queryKey: ["quizzes", courseId],
    enabled: !!courseId,
    queryFn: async () => {
      const { data } = await supabase
        .from("quizzes")
        .select("*")
        .eq("course_id", courseId)
        .order("sort_order");
      return data ?? [];
    },
  });

  const { data: progress } = useQuery({
    queryKey: ["lesson_progress", userId, courseId],
    enabled: !!userId && !!lessons,
    queryFn: async () => {
      const ids = (lessons ?? []).map((l) => l.id);
      if (!ids.length) return [];
      const { data } = await supabase
        .from("lesson_progress")
        .select("*")
        .eq("user_id", userId!)
        .in("lesson_id", ids);
      return data ?? [];
    },
  });

  const { data: bookmarks } = useQuery({
    queryKey: ["bookmarks", userId, activeLessonId],
    enabled: !!userId && !!activeLessonId,
    queryFn: async () => {
      const { data } = await supabase
        .from("lesson_bookmarks")
        .select("*")
        .eq("user_id", userId!)
        .eq("lesson_id", activeLessonId!)
        .order("time_seconds");
      return data ?? [];
    },
  });

  const { data: notes } = useQuery({
    queryKey: ["notes", userId, activeLessonId],
    enabled: !!userId && !!activeLessonId,
    queryFn: async () => {
      const { data } = await supabase
        .from("lesson_notes")
        .select("*")
        .eq("user_id", userId!)
        .eq("lesson_id", activeLessonId!)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const { data: revisionNotes } = useQuery({
    queryKey: ["revision-notes", userId, courseId],
    enabled: !!userId && !!courseId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("revision_notes")
        .select("id,title,summary,key_points,formulas,exam_notes,lesson_id,created_at")
        .eq("user_id", userId!)
        .eq("course_id", courseId)
        .order("created_at", { ascending: false });
      if (error) return [];
      return (data ?? []) as unknown as RevisionNote[];
    },
  });

  const { data: discussions, refetch: refetchDiscussion } = useQuery({
    queryKey: ["course-discussion", courseId],
    enabled: !!userId && !!courseId,
    queryFn: async () => {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      if (!token) return [] as DiscussionPost[];
      const res = await apiFetch(`/api/course-discussion?courseId=${encodeURIComponent(courseId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return [] as DiscussionPost[];
      const json = (await res.json().catch(() => ({}))) as { posts?: DiscussionPost[] };
      return (json.posts ?? []).map((p) => ({
        ...p,
        isLiked: p.likes?.includes(userId ?? ""),
        timeAgo: timeAgo(p.createdAt),
      }));
    },
  });

  const { data: libraryItems } = useQuery({
    queryKey: ["library-items"],
    enabled: !!courseId && tab === "resources",
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("library_items")
        .select("id,title,author,description,category,resource_type")
        .order("featured", { ascending: false })
        .limit(80);
      return (data ?? []) as LibraryItem[];
    },
  });

  useEffect(() => {
    if (lessons && lessons.length && !activeLessonId) setActiveLessonId(lessons[0].id);
  }, [lessons, activeLessonId]);

  useEffect(() => {
    if (!userId || !courseId) return;
    supabase
      .from("enrollments")
      .upsert({ user_id: userId, course_id: courseId }, { onConflict: "user_id,course_id" })
      .then(() => {});
  }, [userId, courseId]);

  // Reset player state on lesson change
  useEffect(() => {
    setCurrentTime(0);
    setDuration(0);
    setPlaying(false);
  }, [activeLessonId]);

  // Keep tutor chat scrolled to the latest message without scrolling the page.
  useEffect(() => {
    const el = tutorScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [tutorMessages, tutorBusy, tab]);

  const active = lessons?.find((l) => l.id === activeLessonId);
  const activeIndex = lessons?.findIndex((l) => l.id === activeLessonId) ?? -1;
  const completedIds = new Set(progress?.map((p) => p.lesson_id) ?? []);
  const progressPct = lessons?.length ? Math.round((completedIds.size / lessons.length) * 100) : 0;

  const outcomes = useMemo(() => {
    if (!course) return [];
    const base = [
      `Master the fundamentals of ${course.title}`,
      `Apply ${(course.category || "course").toLowerCase()} concepts to real problems`,
      `Build a portfolio-ready project by the end of the course`,
      `Pass every quiz with confidence and earn a certificate`,
    ];
    const fromLessons = (lessons ?? []).slice(0, 8).map((l) => `Explain and apply: ${l.title}`);
    return [...base.slice(0, 2), ...fromLessons, ...base.slice(2)];
  }, [course, lessons]);

  const skills = useMemo(() => {
    if (!course) return [];
    return [course.category, course.level, "Problem solving", "Critical thinking", "Research skills", "Practice"];
  }, [course]);

  function selectLesson(id: string) {
    if (id !== activeLessonId) {
      setActiveLessonId(id);
      setTutorMessages([]);
      setTutorInput("");
      setReplyTo(null);
      setReplyDraft("");
      setBookmarkLabel("");
    }
    setTab("lesson");
  }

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

  async function redoCourse() {
    if (!course) return;
    setRedoBusy(true);
    try {
      const removed = await resetEnrolledCourse(course.id, (args) =>
        supabase.rpc("reset_course_progress", args),
      );
      setActiveLessonId(lessons?.[0]?.id ?? null);
      setTutorMessages([]);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["lesson_progress"] }),
        qc.invalidateQueries({ queryKey: ["profile"] }),
        qc.invalidateQueries({ queryKey: ["enrollment"] }),
        qc.invalidateQueries({ queryKey: ["enrollments"] }),
        qc.invalidateQueries({ queryKey: ["todays-lessons"] }),
      ]);
      toast.success(
        removed > 0
          ? `Course restarted — ${removed} completed lesson${removed === 1 ? "" : "s"} cleared.`
          : "Course restarted at 0%. Your completed lessons were already clear.",
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not restart the course");
    } finally {
      setRedoBusy(false);
    }
  }

  async function archiveCourse() {
    if (!course || !userId || course.created_by !== userId) {
      toast.error("Only the course owner can delete this course.");
      return;
    }
    setDeleteBusy(true);
    const { data: updated, error } = await supabase
      .from("courses")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", course.id)
      .eq("created_by", userId)
      .select("id")
      .maybeSingle();
    setDeleteBusy(false);
    if (error) return toast.error(error.message);
    if (!updated) return toast.error("Only the course owner can delete this course.");
    toast.success("Course moved to Trash. Restore it from Settings.", {
      action: { label: "Open Settings", onClick: () => navigate({ to: "/settings" }) },
    });
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["courses"] }),
      qc.invalidateQueries({ queryKey: ["trashed-courses", userId] }),
      qc.invalidateQueries({ queryKey: ["course", slug] }),
    ]);
    navigate({ to: "/courses" });
  }

  /* ------------------------------------------------------------ bookmarks */

  async function addBookmark() {
    if (!userId || !active) return;
    const t = active.video_url ? (videoRef.current?.currentTime ?? currentTime ?? 0) : 0;
    const label =
      bookmarkLabel.trim() ||
      (active.video_url ? `Bookmark at ${fmtTime(t)}` : `Bookmark: ${active.title}`);
    const { error } = await supabase.from("lesson_bookmarks").insert({
      user_id: userId,
      lesson_id: active.id,
      time_seconds: t,
      label: label.slice(0, 160),
    });
    if (error) return toast.error(error.message);
    setBookmarkLabel("");
    qc.invalidateQueries({ queryKey: ["bookmarks", userId, active.id] });
    toast.success(active.video_url ? `Bookmarked at ${fmtTime(t)}` : "Lesson bookmarked");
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

  /* --------------------------------------------------------- lesson notes */

  async function saveNote() {
    if (!userId || !active || !noteDraft.trim()) return;
    const t = pinTimestamp ? (videoRef.current?.currentTime ?? currentTime) : null;
    const { error } = await supabase
      .from("lesson_notes")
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

  /* ------------------------------------------------------------ notes book */

  async function generateNotes(scope: "book" | "lesson", lessonOverride?: Lesson) {
    if (!course || !userId || notesBusy) return;
    const target = scope === "lesson" ? lessonOverride ?? active : undefined;
    if (scope === "lesson" && !target) return toast.error("Open a lesson first");
    const materialLessons = scope === "book" ? (lessons ?? []) : target ? [target] : [];
    if (!materialLessons.length) return toast.error("This course has no lesson content yet");
    setNotesBusy(scope === "book" ? "book" : target!.id);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error("Please sign in again to generate notes.");
      const content = materialLessons
        .map((l, i) => `## Lesson ${i + 1}: ${l.title}\n${String(l.content || "").slice(0, 3500)}`)
        .join("\n\n")
        .slice(0, 30000);
      const topic =
        scope === "book" ? `Notes Book — ${course.title}` : `${target!.title} — ${course.title}`;
      const res = await apiFetch("/api/revision-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ topic, content }),
      });
      if (!res.ok) {
        const detail = (await res.text().catch(() => "")).slice(0, 320);
        throw new Error(detail || `Notes generation failed (${res.status})`);
      }
      const data = (await res.json()) as {
        title?: string;
        summary?: string;
        key_points?: unknown;
        formulas?: unknown;
        exam_notes?: string;
      };
      const { data: row, error } = await supabase
        .from("revision_notes")
        .insert({
          user_id: userId,
          course_id: course.id,
          lesson_id: scope === "lesson" ? target!.id : null,
          title: (data.title || topic).slice(0, 200),
          summary: data.summary || "",
          key_points: (Array.isArray(data.key_points) ? data.key_points : []) as never,
          formulas: (Array.isArray(data.formulas) ? data.formulas : []) as never,
          exam_notes: data.exam_notes || "",
        })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      await qc.invalidateQueries({ queryKey: ["revision-notes", userId, course.id] });
      if (row?.id) setOpenNoteId(row.id);
      toast.success(scope === "book" ? "Notes Book generated and saved" : "Chapter notes generated and saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not generate notes");
    } finally {
      setNotesBusy(null);
    }
  }

  function openChapterNotes(lesson: Lesson) {
    const saved = (revisionNotes ?? []).find((n) => n.lesson_id === lesson.id);
    setTab("notes");
    if (saved) {
      setOpenNoteId(saved.id);
      return;
    }
    if (notesBusy) {
      toast.info("Notes are being generated — try again in a moment.");
      return;
    }
    void generateNotes("lesson", lesson);
  }

  // Auto-build a Notes Book the first time Notes is opened for a course that
  // has none saved yet, so every course gets notes without extra clicks.
  useEffect(() => {
    if (tab !== "notes" || !userId || !course || !lessons?.length || revisionNotes === undefined) return;
    if (revisionNotes.length > 0 || notesBusy) return;
    if (notesAutoRef.current === course.id) return;
    notesAutoRef.current = course.id;
    void generateNotes("book");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, userId, course?.id, lessons, revisionNotes, notesBusy]);

  useEffect(() => {
    if (tab !== "notes" || !openNoteId) return;
    const timer = setTimeout(() => {
      document.getElementById(`note-${openNoteId}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 120);
    return () => clearTimeout(timer);
  }, [tab, openNoteId]);

  async function deleteRevisionNote(n: RevisionNote) {
    if (!userId) return;
    if (!confirm(`Delete "${n.title}"?`)) return;
    const { error } = await supabase
      .from("revision_notes")
      .delete()
      .eq("id", n.id)
      .eq("user_id", userId);
    if (error) return toast.error(error.message);
    if (openNoteId === n.id) setOpenNoteId(null);
    qc.invalidateQueries({ queryKey: ["revision-notes", userId, courseId] });
    toast.success("Notes deleted");
  }

  async function sendNoteToNotebook(n: RevisionNote) {
    if (!userId) return;
    const md = noteToMarkdown(n);
    const { error } = await supabase.from("notebook_notes").insert({
      user_id: userId,
      title: n.title.slice(0, 140),
      content: md,
      tags: ["course-notes", (course?.category || "notes").toLowerCase().replace(/\s+/g, "-")],
    });
    if (error) return toast.error(error.message);
    toast.success("Saved to your Notebook", {
      action: { label: "Open Notebook", onClick: () => navigate({ to: "/notebook" }) },
    });
  }

  async function downloadCourseNotes() {
    if (!course) return;
    const parts: string[] = [`# ${course.title} — Course Notes`, course.description ? `> ${course.description}` : ""];
    const saved = revisionNotes ?? [];
    if (saved.length) {
      for (const n of saved) parts.push(noteToMarkdown(n));
    } else {
      for (const [i, l] of (lessons ?? []).entries()) {
        parts.push(`# Lesson ${i + 1}: ${l.title}\n\n${l.content ?? ""}`);
      }
    }
    downloadText(`${slugifyFilename(course.title)}-notes.md`, parts.filter(Boolean).join("\n\n---\n\n"));
    toast.success("Course notes downloaded");
  }

  /* --------------------------------------------------------------- AI Tutor */

  const researchPrompt = (lesson: Lesson, courseTitle: string) =>
    `Research and teach me this chapter: "${lesson.title}" from the course "${courseTitle}". Search the web for reliable explanations, current examples and key facts, cite your sources, then give me a clear step-by-step mini-lesson and what I should explore next.`;

  async function sendTutor(
    text: string,
    opts: { web?: boolean; lesson?: Lesson } = {},
  ) {
    const t = text.trim();
    if (!t || tutorBusy || !course) return;
    const useWeb = opts.web ?? tutorWeb;
    const targetLesson = opts.lesson ?? active;
    const switched = !!opts.lesson && opts.lesson.id !== activeLessonId;
    if (opts.web !== undefined) setTutorWeb(opts.web);
    if (switched && opts.lesson) {
      selectLesson(opts.lesson.id);
    }
    const baseMsgs = switched ? [] : tutorMessages;
    const next: TutorMsg[] = [...baseMsgs, { role: "user", content: t }];
    setTutorMessages(next);
    setTutorInput("");
    setTutorBusy(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error("Please sign in again to use the AI Tutor.");
      const lessonBlock = targetLesson
        ? `Course: "${course.title}" · Chapter: "${targetLesson.title}"\nLesson material:\n${String(targetLesson.content || "").slice(0, 6000)}`
        : `Course: "${course.title}"`;
      const apiMessages = next.map((m, i) =>
        i === next.length - 1
          ? { role: m.role, content: `[Study context: ${lessonBlock}]\n\n${m.content}` }
          : { role: m.role, content: m.content },
      );
      const res = await apiFetch("/api/ai-tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          messages: apiMessages,
          web: useWeb,
          topic: `${course.title} ${targetLesson?.title ?? ""}`.trim(),
        }),
      });
      if (!res.ok || !res.body) {
        if (res.status === 401) throw new Error("Please sign in again to use the AI Tutor.");
        if (res.status === 429) throw new Error("Rate limit hit — try again in a moment.");
        const detail = (await res.text().catch(() => "")).slice(0, 320);
        throw new Error(detail || `AI request failed (${res.status})`);
      }
      setTutorMessages((m) => [...m, { role: "assistant", content: "" }]);
      await readAiTextStream(res.body, (partial) => {
        setTutorMessages((m) => {
          const copy = [...m];
          copy[copy.length - 1] = { role: "assistant", content: partial };
          return copy;
        });
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI Tutor unavailable — try again.");
      setTutorMessages((m) => {
        const last = m[m.length - 1];
        if (last?.role === "assistant" && !last.content) return m.slice(0, -1);
        return m;
      });
    } finally {
      setTutorBusy(false);
    }
  }

  function explainLesson() {
    if (!active) return;
    const stamp = active.video_url ? (videoRef.current?.currentTime ?? currentTime ?? 0) : 0;
    const prompt = `Explain this lesson "${active.title}" step by step in simple words with a clear example${
      stamp > 0 ? `, focusing on the part around ${fmtTime(stamp)}` : ""
    }. Then list 3 key takeaways I should remember.`;
    void sendTutor(prompt, { web: false });
  }

  function researchLesson(lesson: Lesson) {
    if (!course) return;
    void sendTutor(researchPrompt(lesson, course.title), { lesson, web: true });
  }

  function goPrev() {
    if (!lessons || activeIndex <= 0) return;
    selectLesson(lessons[activeIndex - 1].id);
  }
  function goNext() {
    if (!lessons || activeIndex < 0 || activeIndex >= lessons.length - 1) return;
    selectLesson(lessons[activeIndex + 1].id);
  }

  /* ------------------------------------------------------------ discussion */

  async function authToken(): Promise<string | null> {
    const { data: sess } = await supabase.auth.getSession();
    return sess.session?.access_token ?? null;
  }

  async function postDiscussion(parentId: string | null, text: string) {
    if (!course || !text.trim() || discussionBusy) return;
    setDiscussionBusy(true);
    try {
      const token = await authToken();
      if (!token) throw new Error("Please sign in again to post.");
      const res = await apiFetch("/api/course-discussion", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ courseId: course.id, body: text.trim(), parentId }),
      });
      if (!res.ok) {
        const detail = (await res.text().catch(() => "")).slice(0, 260);
        throw new Error(detail || "Could not post");
      }
      if (parentId) {
        setReplyTo(null);
        setReplyDraft("");
      } else {
        setThreadDraft("");
      }
      await refetchDiscussion();
      toast.success(parentId ? "Reply posted" : "Posted to the course discussion");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not post");
    } finally {
      setDiscussionBusy(false);
    }
  }

  async function toggleLike(id: string) {
    try {
      const token = await authToken();
      if (!token) return toast.error("Please sign in again.");
      const res = await apiFetch("/api/course-discussion", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id, action: "like" }),
      });
      if (!res.ok) throw new Error((await res.text().catch(() => "")).slice(200) || "Could not like");
      await refetchDiscussion();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not like");
    }
  }

  async function deleteDiscussion(id: string) {
    if (!confirm("Delete this post?")) return;
    try {
      const token = await authToken();
      if (!token) return toast.error("Please sign in again.");
      const res = await apiFetch(`/api/course-discussion?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error((await res.text().catch(() => "")).slice(200) || "Could not delete");
      await refetchDiscussion();
      toast.success("Post deleted");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete");
    }
  }

  /* ------------------------------------------------------------- resources */

  const resourceLibrary = useMemo(() => {
    if (!course) return [] as LibraryItem[];
    const items = libraryItems ?? [];
    const stop = new Set([
      "course", "mastery", "fundamentals", "with", "from", "that", "this", "your", "learn",
      "using", "complete", "introduction", "advanced", "beginner", "intermediate", "and", "the",
      "for", "into", "learners",
    ]);
    const words = `${course.title} ${course.category} ${course.description ?? ""}`
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 3 && !stop.has(w));
    const cat = String(course.category || "").toLowerCase();
    return items
      .map((item) => {
        const hay = `${item.title} ${item.category} ${item.description ?? ""}`.toLowerCase();
        let score = words.reduce((n, w) => n + (hay.includes(w) ? 1 : 0), 0);
        const icat = String(item.category || "").toLowerCase();
        if (cat && (icat.includes(cat) || cat.includes(icat) || icat.split(/[^a-z]+/).some((w) => w.length > 3 && cat.includes(w)))) {
          score += 2;
        }
        return { item, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((x) => x.item);
  }, [libraryItems, course]);

  const ncertBooks = useMemo(() => (course ? ncertForCourse(course) : []), [course]);

  if (course === undefined) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  if (!course) {
    return (
      <main className="mx-auto grid min-h-[60vh] max-w-xl place-items-center px-4 text-center">
        <div className="glass rounded-2xl p-8">
          <h1 className="font-display text-2xl font-bold">Course not available</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This course was deleted, moved to Trash, or is private to its author.
          </p>
          <Link
            to="/courses"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-4 py-2.5 text-sm font-semibold text-white shadow-glow"
          >
            Browse courses
          </Link>
        </div>
      </main>
    );
  }
  const isOwner = !!userId && !!course.created_by && course.created_by === userId;

  const ringCirc = 2 * Math.PI * 42;
  const ringOffset = ringCirc - (progressPct / 100) * ringCirc;

  const threads = (discussions ?? []).filter((p) => !p.parentId);
  const repliesByParent = new Map<string, DiscussionPost[]>();
  for (const p of discussions ?? []) {
    if (!p.parentId) continue;
    const list = repliesByParent.get(p.parentId) ?? [];
    list.push(p);
    repliesByParent.set(p.parentId, list);
  }

  const tutorQuick = [
    { label: "Explain this lesson", prompt: "Explain this lesson step by step in simple words with a clear example." },
    { label: "Real-life example", prompt: "Give me a clear real-life example that makes this lesson click." },
    { label: "Quiz me", prompt: "Quiz me on this lesson with 3 questions. Give the answers at the end." },
    { label: "Research online", prompt: active ? researchPrompt(active, course.title) : "Research this course online.", web: true },
  ];

  const tabs: Array<[Tab, string, typeof BookOpen, string | null]> = [
    ["lesson", "Lesson", BookOpen, null],
    ["chapters", "Chapters", Layers, `${lessons?.length ?? 0}`],
    ["notes", "Notes", StickyNote, revisionNotes?.length ? `${revisionNotes.length}` : null],
    ["bookmarks", "Bookmarks", Bookmark, bookmarks?.length ? `${bookmarks.length}` : null],
    ["mindmap", "Mind Map", Network, null],
    ["outcomes", "Outcomes", ListChecks, null],
    ["resources", "Resources", Download, null],
    ["discussion", "Discussion", MessageSquare, threads.length ? `${threads.length}` : null],
  ];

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
              <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white/15 text-4xl backdrop-blur">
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
                <ListChecks className="h-4 w-4" /> {lessons?.length ?? 0} chapters
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {/* Redo course button */}
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <button
                    type="button"
                    disabled={redoBusy || deleteBusy}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/25 disabled:opacity-50"
                  >
                    {redoBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                    Redo course
                  </button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Restart "{course.title}" from the beginning?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This clears your completed lessons for this course and sets progress back to 0%. Quiz
                      attempts, notes, bookmarks and the XP you have already earned are kept.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={() => void redoCourse()}>Redo course</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              {isOwner && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <button
                      type="button"
                      disabled={redoBusy || deleteBusy}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-sm font-semibold text-rose-100 backdrop-blur transition:hover:bg-rose-500/40 disabled:opacity-50"
                    >
                      {deleteBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                      Delete course
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete "{course.title}"?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This custom course will be moved to Recently deleted courses in Settings, where you can
                        restore it within 30 days or delete it permanently.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        className="bg-destructive text-destructive-foreground:hover:bg-destructive/90"
                        onClick={() => void archiveCourse()}
                      >
                        Move to Trash
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </div>

          {/* Progress ring */}
          <div className="flex items-center justify-center">
            <div className="relative">
              <svg width="120" height="120" viewBox="0 0 100 100" className="-rotate-90">
                <circle cx="50" cy="50" r="42" strokeWidth="8" className="fill-none stroke-white/15" />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  strokeWidth="8"
                  strokeLinecap="round"
                  className="fill-none stroke-white transition-[stroke-dashoffset] duration-700"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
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

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[300px_minmax(0,1fr)]">

        {/* Chapters sidebar */}
        <aside className="glass rounded-2xl p-3 shadow-card xl:sticky xl:top-20 xl:self-start">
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
                  onClick={() => selectLesson(l.id)}
                  className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-all ${
                    isActive
                      ? "bg-gradient-nova text-white shadow-card"
                      : "hover:bg-[color:var(--hover)] text-foreground"
                  }`}>
                    {done ? (
                      <CheckCircle2 className={`h-4 w-4 shrink-0 ${isActive ? "text-white" : "text-[color:var(--success)]"}`} />
                    ) : (
                      <Circle className={`h-4 w-4 shrink-0 ${isActive ? "text-white/70" : "text-muted-foreground"}`} />
                    )}
                    <span className={`min-w-4 text-xs ${isActive ? "text-white/70" : "text-muted-foreground"}`}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="line-clamp-1 flex-1 font-medium">{l.title}</span>
                    <span className={`text-[10px] ${isActive ? "text-white/70" : "text-muted-foreground"}`}>
                      {l.duration_minutes ?? 10}m
                    </span>
                  </button>
              );
            })}
            {!lessons?.length && (
              <div className="px-2 py-4 text-xs text-muted-foreground">No chapters yet.</div>
            )}
          </div>

          {quizzes && quizzes.length > 0 && (
            <>
              <div className="mb-2 mt-3 flex items-center gap-2 px-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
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
            {tabs.map(([id, label, Icon, count]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition ${
                  tab === id
                    ? "bg-gradient-nova text-white shadow-card"
                    : "text-muted-foreground hover:bg-[color:var(--hover)] hover:text-foreground"
                }`}>
                  <Icon className="h-4 w-4" /> {label}
                  {count !== null && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        tab === id ? "bg-white/20 text-white" : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              ))}
          </div>

          {/* ============================================================ LESSON */}
          {tab === "lesson" && active && (
            <div className="grid grid-cols-1 gap-4 2xl:grid-cols-[minmax(0,1fr)_320px]">
              {/* LEFT 70% — lesson */}
              <article className="min-w-0 rounded-2xl bg-card p-5 shadow-card md:p-7">

                {/* Lesson header */}
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs uppercase tracking-widest text-muted-foreground">
                      Chapter {activeIndex + 1} of {lessons?.length ?? 1}
                    </div>
                    <h2 className="mt-1 font-display text-2xl font-bold">{active.title}</h2>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" /> ~{active.duration_minutes ?? 10} min
                  </div>
                </div>

                {/* Video / reader hero */}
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
                  <div className="relative overflow-hidden rounded-2xl bg-gradient-navy p-5 text-white shadow-card">
                    <div
                      className="pointer-events-none absolute inset-0 opacity-30"
                      style={{ background: "radial-gradient(circle at 30% 20%, rgba(255,255,255,0.4), transparent 60%)" }}
                    />
                    <div className="relative flex items-center gap-4">
                      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15 backdrop-blur">
                        <FileText className="h-6 w-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs uppercase tracking-widest text-white/70">Reading chapter</div>
                        <div className="truncate font-display text-lg font-semibold">
                          Full lesson · Notes Book · AI Tutor beside you
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Controls */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {active.video_url && (
                    <>
                      <button
                        onClick={() => {
                          const v = videoRef.current;
                          if (!v) return;
                          v.paused ? v.play() : v.pause();
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-3 py-2 text-sm font-medium hover:bg-[color:var(--hover)]"
                      >
                        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                        {playing ? "Pause" : "Play"}
                      </button>
                      <button
                        onClick={() => {
                          if (videoRef.current) videoRef.current.currentTime = Math.max(0, currentTime - 10);
                        }}
                        className="rounded-xl bg-secondary px-3 py-2 text-sm font-medium hover:bg-[color:var(--hover)]"
                      >
                        -10s
                      </button>
                      <button
                        onClick={() => {
                          if (videoRef.current) videoRef.current.currentTime = Math.min(duration, currentTime + 10);
                        }}
                        className="rounded-xl bg-secondary px-3 py-2 text-sm font-medium hover:bg-[color:var(--hover)]"
                      >
                        +10s
                      </button>
                    </>
                  )}

                  {/* AI Tutor explain button */}
                  <button
                    onClick={explainLesson}
                    disabled={tutorBusy}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-navy px-3 py-2 text-sm font-semibold text-white glow-nova transition hover:opacity-90 disabled:opacity-60"
                  >
                    {tutorBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    Explain with AI Tutor
                  </button>

                  {/* Bookmark button */}
                  <button
                    onClick={() => void addBookmark()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-3 py-2 text-sm font-medium hover:bg-[color:var(--hover)]"
                    title="Bookmark this chapter"
                  >
                    <Bookmark className="h-4 w-4 text-primary" /> Bookmark
                    {active.video_url ? ` · ${fmtTime(currentTime)}` : ""}
                  </button>

                  {/* Chapter notes button */}
                  <button
                    onClick={() => openChapterNotes(active)}
                    disabled={!!notesBusy && notesBusy !== "book"}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-3 py-2 text-sm font-medium hover:bg-[color:var(--hover)] disabled:opacity-60"
                    title="Read or generate revision notes for this chapter"
                  >
                    {notesBusy === active.id ? (
                      <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    ) : (
                      <StickyNote className="h-4 w-4 text-primary" />
                    )}
                    Chapter notes
                  </button>
                </div>

                {/* Lesson content */}
                <div className="prose mt-7 max-w-none prose-headings:font-display prose-h2:mt-7 prose-h2:text-xl prose-h3:text-base prose-code:rounded prose-code:bg-secondary prose-code:px-1.5 prose-code:py-0.5 prose-pre:rounded-xl prose-pre:border prose-pre:border-border prose-pre:bg-[oklch(0.96_0.01_250)] prose-a:text-primary prose-li:my-0.5">
                  <ReactMarkdown>{active.content || "_Lesson content is being prepared._"}</ReactMarkdown>
                </div>

                {/* Research & learn CTA */}
                <div className="mt-8 overflow-hidden rounded-2xl bg-gradient-navy p-5 text-white shadow-card">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0 max-w-xl">
                      <div className="text-[11px] font-semibold uppercase tracking-widest text-white/70">
                        Go deeper
                      </div>
                      <h3 className="mt-1 font-display text-lg font-bold">
                        Research &amp; learn this chapter with AI Tutor
                      </h3>
                      <p className="mt-1 text-sm text-white/80">
                        Let the tutor search the web for reliable explanations, current examples and facts
                        about “{active.title}”, or paste a website link for it to analyze. Every answer lists
                        its sources.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => researchLesson(active)}
                        disabled={tutorBusy}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 transition:hover:bg-white/90 disabled:opacity-60"
                      >
                        {tutorBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
                        Research with Tutor
                      </button>
                      <Link
                        to="/ai-tutor"
                        search={{ q: `${researchPrompt(active, course.title)} (Course: ${course.title})`, web: true }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-sm font-semibold text-white backdrop-blur transition:hover:bg-white/25"
                      >
                        <ExternalLink className="h-4 w-4" /> Open in full tutor
                      </Link>
                    </div>
                  </div>
                </div>

                {/* Nav + complete */}
                <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
                  <button
                    onClick={goPrev}
                    disabled={activeIndex <= 0}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-4 py-2.5 text-sm font-medium hover:bg-[color:var(--hover)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" /> Previous
                  </button>
                  <button
                    onClick={markComplete}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-navy px-5 py-2.5 text-sm font-semibold text-white shadow-card transition:hover:scale-[1.02]:hover:opacity-95"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {completedIds.has(active.id) ? "Completed" : "Mark complete · +30 XP"}
                  </button>
                  <button
                    onClick={goNext}
                    disabled={!lessons || activeIndex >= lessons.length - 1}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-4 py-2.5 text-sm font-medium hover:bg-[color:var(--hover)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </article>

              {/* RIGHT RAIL — AI Tutor (only beside the lesson on very wide screens) */}
              <aside className="glass flex flex-col rounded-2xl border border-border/60 border-l-4 border-l-primary p-3 shadow-elevated sm:p-4 2xl:sticky 2xl:top-20 2xl:max-h-[calc(100vh-6rem)] 2xl:self-start">
                {/* Toggler */}
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="rounded-lg bg-primary/15 p-1.5 text-primary">
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display text-base font-semibold">AI Tutor</h2>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {active ? `Chapter: ${active.title}` : "Ask about this course"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Web research toggle */}
                <button
                  type="button"
                  onClick={() => setTutorWeb((v) => !v)}
                  aria-pressed={tutorWeb}
                  className={`mb-2 inline-flex w-fit items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                    tutorWeb
                      ? "border-primary/50 bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  }`}
                  title="Web research lets the tutor search the web and read links you paste"
                >
                  <Globe className="h-3.5 w-3.5" /> Web research {tutorWeb ? "ON" : "OFF"}
                </button>

                {/* Tutor chat area */}
                <div
                  ref={tutorScrollRef}
                  className="mb-2 min-h-[220px] flex-1 space-y-2 overflow-y-auto rounded-xl border border-border/60 bg-card/60 p-2.5 text-sm 2xl:max-h-[44vh]"
                >
                  {tutorMessages.length === 0 && (
                    <div className="py-2 text-xs text-muted-foreground">
                      <p className="mb-1 font-medium text-foreground">Ask about this chapter</p>
                      <p>
                        Get a step-by-step explanation, a real-life example, a quick quiz, or let the tutor
                        research the topic online and analyze website links.
                      </p>
                      <div className="mt-3 grid gap-1.5 sm:grid-cols-2 2xl:grid-cols-1">
                        {tutorQuick.map((q) => (
                          <button
                            key={q.label}
                            onClick={() => void sendTutor(q.prompt, q.web ? { web: true } : { web: false })}
                            disabled={tutorBusy}
                            className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition hover:border-primary/50 hover:bg-[color:var(--hover)] disabled:opacity-50"
                          >
                            {q.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {tutorMessages.map((msg, i) => (
                    <div
                      key={i}
                      className={
                        msg.role === "user"
                          ? "ml-auto w-fit max-w-[92%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-gradient-nova px-3 py-2 text-xs text-nova-foreground"
                          : "mr-auto w-fit max-w-[95%] rounded-2xl rounded-bl-sm bg-muted px-3 py-2 text-xs text-foreground"
                      }
                    >
                      {msg.role === "assistant" ? (
                        <div className="leading-relaxed [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_code]:rounded [&_code]:bg-background/60 [&_code]:px-1 [&_h1]:mb-1 [&_h1]:text-sm [&_h2]:mb-1 [&_h2]:mt-2 [&_h3]:mb-1 [&_h3]:mt-2 [&_li]:my-0.5 [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-4 [&_p]:my-1 [&_pre]:my-1.5 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-background/60 [&_pre]:p-2 [&_strong]:font-semibold [&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-4">
                          <ReactMarkdown
                            components={{
                              a: ({ node: _node, ...props }) => (
                                <a {...props} target="_blank" rel="noopener noreferrer" />
                              ),
                            }}
                          >
                            {msg.content || "…"}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        msg.content
                      )}
                    </div>
                  ))}

                  {tutorBusy && tutorMessages[tutorMessages.length - 1]?.role === "user" && (
                    <div className="mr-auto flex w-fit items-center gap-1.5 rounded-2xl rounded-bl-sm bg-muted px-3 py-2 text-xs text-muted-foreground">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      {tutorWeb ? "Researching & thinking…" : "Thinking…"}
                    </div>
                  )}

                  {/* Tutor input form */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void sendTutor(tutorInput);
                    }}
                    className="flex items-center gap-2 rounded-xl border border-border bg-card p-1.5"
                  >
                    <input
                      value={tutorInput}
                      onChange={(e) => setTutorInput(e.target.value)}
                      placeholder={tutorWeb ? "Ask or paste a link…" : "Ask about this lesson…"}
                      disabled={tutorBusy}
                      className="min-w-0 flex-1 bg-transparent px-2 py-2 text-xs outline-none placeholder:text-muted-foreground"
                    />
                    <button
                      type="submit"
                      disabled={tutorBusy || !tutorInput.trim()}
                      aria-label="Send to AI Tutor"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-nova text-nova-foreground transition hover:opacity-90 disabled:opacity-40"
                    >
                      {tutorBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </form>
                </div>

                {/* Full tutor link */}
                <Link
                  to="/ai-tutor"
                  search={{
                    q: active ? `I'm studying "${active.title}" from "${course.title}".` : `Help me with "${course.title}".`,
                    web: tutorWeb,
                  }}
                  className="mt-2 inline-flex items-center justify-center gap-1 text-[11px] font-medium text-primary hover:underline"
                >
                  Open full AI Tutor <ExternalLink className="h-3 w-3" />
                </Link>
              </aside>
            </div>
          )}

          {tab === "lesson" && !active && (
            <div className="rounded-2xl bg-card p-10 text-center text-sm text-muted-foreground shadow-card">
              {lessons === undefined ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading chapter…
                </span>
              ) : (
                "This course has no chapters yet."
              )}
            </div>
          )}

          {/* ========================================================== CHAPTERS */}
          {tab === "chapters" && (
            <div className="rounded-2xl bg-card p-6 shadow-card">
              <h3 className="font-display text-xl font-bold">Course chapters</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Open any chapter to read the full lesson, or send it to the AI Tutor to research and learn
                it in depth with web sources.
              </p>
              <ol className="relative mt-5 space-y-4 border-l-2 border-border pl-6">
                {lessons?.map((l, i) => {
                  const done = completedIds.has(l.id);
                  const isActive = l.id === activeLessonId;
                  return (
                    <li key={l.id} className="relative">
                      <span
                        className={`absolute -left-[31px] top-1 grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold ${
                          done ? "bg-[color:var(--success)] text-white" : "bg-gradient-navy text-white"
                        }`}
                      >
                        {done ? "✓" : i + 1}
                      </span>
                      <div
                        className={`rounded-xl border p-4 transition ${
                          isActive ? "border-primary/50 bg-primary/5" : "border-border bg-card"
                        }`}
                      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold">{l.title}</div>
          <div className="text-xs text-muted-foreground">
            {l.duration_minutes ?? 10} min · {done ? "Completed" : "Not completed"}
          </div>
        </div>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {plainExcerpt(l.content) || "No chapter content yet."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            onClick={() => selectLesson(l.id)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-navy px-3 py-1.5 text-xs font-semibold text-white"
          >
            <BookOpen className="h-3.5 w-3.5" /> Open chapter
          </button>
          <button
            onClick={() => researchLesson(l)}
            disabled={tutorBusy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/20 disabled:opacity-50"
          >
            <Globe className="h-3.5 w-3.5" /> Research with AI Tutor
          </button>
          <Link
            to="/ai-tutor"
            search={{ q: researchPrompt(l, course.title), web: true }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Full tutor
          </Link>
          <button
            onClick={() => openChapterNotes(l)}
            disabled={!!notesBusy && notesBusy !== "book"}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground transition:hover:bg-[color:var(--hover)] disabled:opacity-50"
          >
            <StickyNote className="h-3.5 w-3.5 text-primary" />{" "}
            {(revisionNotes ?? []).some((n) => n.lesson_id === l.id)
              ? "View chapter notes"
              : "Generate chapter notes"}
          </button>
        </div>
      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {/* ============================================================= NOTES */}
          {tab === "notes" && (
            <div className="space-y-4">

              {/* Notes Book generator */}
              <div className="rounded-2xl bg-card p-6 shadow-card">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-2xl">
                    <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                      <NotebookPen className="h-3.5 w-3.5" /> Notes Book
                    </div>
                    <h3 className="mt-2 font-display text-xl font-bold">Notes Book for “{course.title}”</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Generate a complete, exam-ready notes book from every chapter: lesson-by-lesson recap,
                      key points, formulas, common traps and a 60-second revision recap. Saved to this course
                      so you can read, download or send it to your Notebook any time.
                    </p>
                  </div>
                  <button
                    onClick={() => void generateNotes("book")}
                    disabled={!!notesBusy || !lessons?.length}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-4 py-2.5 text-sm font-semibold text-nova-foreground shadow-glow transition:hover:opacity-90 disabled:opacity-50"
                  >
                    {notesBusy === "book" ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Writing notes book…
                      </>
                    ) : (
                      <>
                        <Wand2 className="h-4 w-4" /> Generate Notes Book
                      </>
                    )}
                  </button>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    onClick={() => void generateNotes("lesson")}
                    disabled={!!notesBusy || !active}
                    className="inline-flex items-center gap-2 rounded-xl border border-border bg-secondary px-3.5 py-2 text-sm font-medium transition:hover:bg-[color:var(--hover)] disabled:opacity-50"
                  >
                    {notesBusy === active?.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <FileText className="h-4 w-4" />
                    )}
                    Generate notes for this chapter{active ? `: ${active.title}` : ""}
                  </button>
                  <button
                    onClick={downloadCourseNotes}
                    className="inline-flex items-center gap-2 rounded-xl border border-border bg-secondary px-3.5 py-2 text-sm font-medium transition:hover:bg-[color:var(--hover)]"
                  >
                    <Download className="h-4 w-4" /> Download course notes (.md)
                  </button>
                  <Link
                    to="/notebook"
                    className="inline-flex items-center gap-2 rounded-xl border border-border bg-secondary px-3.5 py-2 text-sm font-medium transition:hover:bg-[color:var(--hover)]"
                  >
                    <BookOpen className="h-4 w-4" /> Open Notebook
                  </Link>
                </div>
              </div>

              {/* Chapter-by-chapter notes */}
              <div className="rounded-2xl bg-card p-6 shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold">Chapter notes</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Every chapter gets its own revision note — summary, key points, formulas and likely
                      exam questions.
                    </p>
                  </div>
                  <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                    {(revisionNotes ?? []).filter((n) => n.lesson_id).length}/{lessons?.length ?? 0} chapters
                    covered
                  </span>
                </div>
                <div className="mt-4 space-y-2">
                  {(lessons ?? []).map((l, i) => {
                    const note = (revisionNotes ?? []).find((n) => n.lesson_id === l.id);
                    const busy = notesBusy === l.id;
                    const open = !!note && openNoteId === note.id;
                    return (
                      <div
                        key={l.id}
                        className="flex flex-wrap items-center justify-between rounded-xl border border-border bg-background/40 p-3"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-secondary text-[11px] font-bold text-muted-foreground">
                            {i + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium">{l.title}</div>
                            <div className="text-[11px] text-muted-foreground">
                              {note ? `Notes ready · ${timeAgo(note.created_at)}` : "No chapter notes yet"}
                            </div>
                          </div>
                        </div>
                        {note ? (
                          <button
                            onClick={() => {
                              setOpenNoteId(open ? null : note.id);
                              if (!open) {
                                setTimeout(
                                  () =>
                                    document
                                      .getElementById(`note-${note.id}`)
                                      ?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
                                  80,
                                );
                              }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition:hover:bg-primary/20"
                          >
                            <BookOpen className="h-3.5 w-3.5" /> {open ? "Hide notes" : "Read notes"}
                          </button>
                        ) : (
                          <button
                            onClick={() => void generateNotes("lesson", l)}
                            disabled={!!notesBusy}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-navy px-3 py-1.5 text-xs font-semibold text-white transition:hover:opacity-90 disabled:opacity-40"
                          >
                            {busy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Wand2 className="h-3.5 w-3.5" />
                            )}
                            {busy ? "Writing notes…" : "Generate notes"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Saved revision notes / notes book */}
              <div className="rounded-2xl bg-card p-6 shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold">
                    Saved notes {revisionNotes?.length ? `(${revisionNotes.length})` : ""}
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    Notes Book &amp; chapter notes for this course
                  </span>
                </div>
                {(revisionNotes ?? []).length === 0 ? (
                  <div className="mt-4 rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                    No notes yet. Click{" "}
                    <span className="font-semibold text-foreground">Generate Notes Book</span> to build your
                    complete course notes — or generate notes for a single chapter.
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {(revisionNotes ?? []).map((n) => {
                      const open = openNoteId === n.id;
                      const md = noteToMarkdown(n);
                      const lessonTitle = n.lesson_id
                        ? lessons?.find((l) => l.id === n.lesson_id)?.title
                        : null;
                      return (
                        <div
                          key={n.id}
                          id={`note-${n.id}`}
                          className="scroll-mt-24 rounded-xl border border-border bg-background/40"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                                    n.lesson_id
                                      ? "bg-secondary text-muted-foreground"
                                      : "bg-primary/10 text-primary"
                                  }`}
                                >
                                  {n.lesson_id ? "Chapter notes" : "Notes Book"}
                                </span>
                                <span className="text-[11px] text-muted-foreground">
                                  {timeAgo(n.created_at)}
                                </span>
                              </div>
                              <h4 className="mt-1.5 font-display text-base font-bold">{n.title}</h4>
                              {lessonTitle && (
                                <p className="text-xs text-muted-foreground">Chapter: {lessonTitle}</p>
                              )}
                              {n.summary && (
                                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{n.summary}</p>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                onClick={() => setOpenNoteId(open ? null : n.id)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-navy px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                <BookOpen className="h-3.5 w-3.5" /> {open ? "Hide" : "Read"}
                              </button>
                              <button
                                onClick={() => downloadText(`${slugifyFilename(n.title)}.md`, md)}
                                title="Download as Markdown"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium transition:hover:bg-[color:var(--hover)]"
                              >
                                <Download className="h-3.5 w-3.5" /> .md
                              </button>
                              <button
                                onClick={() => void sendNoteToNotebook(n)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium transition:hover:bg-[color:var(--hover)]"
                              >
                                <NotebookPen className="h-3.5 w-3.5" /> Notebook
                              </button>
                              <button
                                onClick={() => void deleteRevisionNote(n)}
                                title="Delete notes"
                                className="rounded-lg p-1.5 text-muted-foreground transition:hover:bg-destructive/10:hover:text-destructive"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                          {open && (
                            <div className="border-t border-border/70 px-4 py-4">
                              <div className="prose prose-sm max-w-none prose-headings:font-display prose-h2:mt-5 prose-h2:text-lg prose-h3:text-base prose-code:rounded prose-code:bg-secondary prose-code:px-1.5 prose-pre:rounded-xl prose-pre:border prose-pre:border-border">
                                <ReactMarkdown>{md}</ReactMarkdown>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Quick lesson notes */}
              <div className="rounded-2xl bg-card p-6 shadow-card">
                <h3 className="font-display text-lg font-bold">
                  Quick notes {active ? `for “${active.title}”` : ""}
                </h3>
                <div className="mt-3 rounded-xl border border-border p-3">
                  <textarea
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Jot a thought, doubt or formula you want to remember from this chapter…"
                    className="w-full resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                    rows={3}
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={pinTimestamp}
                        onChange={(e) => setPinTimestamp(e.target.checked)}
                        disabled={!active?.video_url}
                        className="accent-[color:var(--primary)]"
                      />
                      {active?.video_url
                        ? `Pin to video timestamp (${fmtTime(currentTime)})`
                        : "Video timestamp (no video in this chapter)"}
                    </label>
                    <button
                      onClick={() => void saveNote()}
                      disabled={!noteDraft.trim()}
                      className="rounded-lg bg-gradient-navy px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-40"
                    >
                      Save quick note
                    </button>
                  </div>
                </div>
                <div className="mt-3 space-y-3">
                  {(notes ?? []).length === 0 && (
                    <div className="rounded-xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
                      No quick notes yet for this chapter — write your first thought above.
                    </div>
                  )}
                  {notes?.map((n) => (
                    <div key={n.id} className="group rounded-xl border border-border bg-background/40 p-3">
                      <div className="flex items-start justify-between gap-3">
                        {n.time_seconds != null && active?.video_url && (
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
                        onClick={() => void deleteNote(n.id)}
                        className="rounded-md p-1.5 text-muted-foreground opacity-0 transition:hover:bg-destructive/10:hover:text-destructive group-hover:opacity-100"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* =========================================================== BOOKMARKS */}
          {tab === "bookmarks" && (
            <div className="rounded-2xl bg-card p-6 shadow-card">
              <h3 className="font-display text-xl font-bold">
                Bookmarks in “{active?.title ?? "this chapter"}”
              </h3>
              <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-border p-3">
                <input
                  value={bookmarkLabel}
                  onChange={(e) => setBookmarkLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void addBookmark();
                    }
                  }}
                  placeholder={
                    active?.video_url
                      ? `Optional label (defaults to ${fmtTime(currentTime)})`
                      : "Optional label for this chapter bookmark"
                  }
                  className="min-w-[200px] flex-1 rounded-lg border border-background bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                />
                <button
                  onClick={() => void addBookmark()}
                  disabled={!active}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-navy px-3.5 py-2 text-sm font-semibold text-white disabled:opacity-40"
                >
                  <Bookmark className="h-4 w-4" /> Add bookmark
                </button>
              </div>
              {(bookmarks ?? []).length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                  No bookmarks yet. Add one above to jump back to key chapters and moments.
                </div>
              ) : (
                <ul className="mt-4 space-y-2">
                  {bookmarks?.map((b) => (
                    <li
                      key={b.id}
                      className="group flex items-center gap-3 rounded-xl border border-border bg-background/40 p-3"
                    >
                      {active?.video_url ? (
                        <button
                          onClick={() => seekTo(Number(b.time_seconds))}
                          className="inline-flex items-center gap-1 rounded-lg bg-gradient-navy px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          <Play className="h-3 w-3" /> {fmtTime(Number(b.time_seconds))}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                          <BookMarked className="h-3.5 w-3.5" /> Chapter
                        </span>
                      )}
                      <div className="flex-1 text-sm">{b.label || "Bookmark"}</div>
                      <button
                        onClick={() => void deleteBookmark(b.id)}
                        className="rounded-md p-1.5 text-muted-foreground opacity-0 transition:hover:bg-destructive/10:hover:text-destructive group-hover:opacity-100"
                        title="Delete bookmark"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* =========================================================== OUTCOMES */}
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
                  <span
                    key={s}
                    className="rounded-full border border-border bg-[color:var(--hover)] px-3 py-1 text-xs font-medium text-primary"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* ============================================================ MINDMAP */}
          {tab === "mindmap" && (
            <MindMapPanel
              userId={userId}
              courseId={course.id}
              lessonId={active?.id ?? null}
              defaultTopic={active?.title ?? course.title}
            />
          )}

          {/* ========================================================== RESOURCES */}
          {tab === "resources" && (
            <div className="space-y-4">

              <div className="rounded-2xl bg-card p-6 shadow-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-xl font-bold">Study resources</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Everything you need for “{course.title}” — in-app textbooks, notes, downloads and
                      researched links.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setTab("lesson");
                      if (active) researchLesson(active);
                    }}
                    disabled={tutorBusy || !active}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-4 py-2.5 text-sm font-semibold text-nova-foreground shadow-glow transition:hover:opacity-90 disabled:opacity-50"
                  >
                    <Globe className="h-4 w-4" /> Research this course with AI Tutor
                  </button>
                </div>
              </div>

              {/* Notes Book + downloads }}
              <div className="rounded-2xl bg-card p-6 shadow-card">
                <h4 className="flex items-center gap-2 font-display text-lg font-bold">
                  <NotebookPen className="h-5 w-5 text-primary" /> Notes &amp; downloads
                </h4>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-border p-4">
                    <div className="font-semibold">Course Notes Book</div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {revisionNotes?.length
                        ? `${revisionNotes.length} saved note${revisionNotes.length === 1 ? "" : "s"} — read or download from the Notes tab.`
                        : "Generate an exam-ready notes book covering every chapter."}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        onClick={() => setTab("notes")}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-navy px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        <StickyNote className="h-3.5 w-3.5" /> Open Notes tab
                      </button>
                      <button
                        onClick={() => void generateNotes("book")}
                        disabled={!!notesBusy || !lessons?.length}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold transition:hover:bg-[color:var(--hover)] disabled:opacity-50"
                      >
                        {notesBusy === "book" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Wand2 className="h-3.5 w-3.5" />
                        )}
                        {notesBusy === "book" ? "Writing…" : "Generate Notes Book"}
                      </button>
                    </div>
                  </div>
                  <div className="rounded-xl border border-border p-4">
                    <div className="font-semibold">Download course as Markdown</div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Save all chapters and your notes book as a single `.md` file for offline study.
                    </p>
                    <button
                      onClick={downloadCourseNotes}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-gradient-navy px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <Download className="h-3.5 w-3.5" /> Download .md
                    </button>
                  </div>
                </div>
              </div>

              {/* NCERT textbooks }}
              {ncertBooks.length > 0 && (
                <div className="rounded-2xl bg-card p-6 shadow-card">
                  <h4 className="flex items-center gap-2 font-display text-lg font-bold">
                    <BookOpen className="h-5 w-5 text-primary" /> NCERT textbooks (read in-app)
                  </h4>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Official NCERT books aligned with this subject, opening in the in-app E-Book Reader with
                    the AI Tutor beside you.
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {ncertBooks.map((b) => (
                      <Link
                        key={`${b.grade}-${b.code}`}
                        to="/ebook-reader"
                        search={{ grade: b.grade, code: b.code, chapter: 1 }}
                        className="group rounded-xl border border-border bg-background/40 p-4 transition:hover:border-primary/50:hover:bg-[color:var(--hover)]"
                      >
                        <div className="text-2xl">{b.emoji}</div>
                        <div className="mt-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Class {b.grade} · {b.subject}
                        </div>
                        <div className="mt-0.5 font-semibold leading-snug">{b.title}</div>
                        <div className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                          Read in E-Book Reader <ExternalLink className="h-3 w-3" />
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Digital Library matches }}
              <div className="rounded-2xl bg-card p-6 shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="flex items-center gap-2 font-display text-lg font-bold">
                    <LibraryIcon className="h-5 w-5 text-primary" /> From the Digital Library
                  </h4>
                  <Link to="/library" className="text-xs font-semibold text-primary hover:underline">
                    Browse all library resources →
                  </Link>
                </div>
                {resourceLibrary.length === 0 ? (
                  <p className="mt-3 rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">
                    No library matches for this course yet. Search the full library or ask the AI Tutor to
                    research this topic online.
                  </p>
                ) : (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {resourceLibrary.map((item) => (
                      <Link
                        key={item.id}
                        to="/library/$id"
                        params={{ id: item.id }}
                        className="group rounded-xl border border-border bg-background/40 p-4 transition:hover:border-primary/50:hover:bg-[color:var(--hover)]"
                      >
                        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {item.resource_type} · {item.category}
                        </div>
                        <div className="mt-0.5 font-semibold leading-snug">{item.title}</div>
                        {item.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.description}</p>
                        )}
                        <div className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                          Open resource <ExternalLink className="h-3 w-3" />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Open web research */}
              <div className="rounded-2xl bg-card p-6 shadow-card">
                <h4 className="flex items-center gap-2 font-display text-lg font-bold">
                  <Globe className="h-5 w-5 text-primary" /> Research on the open web
                </h4>
                <p className="mt-1 text-xs text-muted-foreground">
                  Open these searches in a new tab, or paste any link into the AI Tutor to have it read and
                  analyze the page for you.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {[
                    {
                      label: `Google: ${course.title}`,
                      url: `https://www.google.com/search?q=${encodeURIComponent(`${course.title} ${active?.title ?? ""} study notes`.trim())}`,
                    },
                    {
                      label: "Wikipedia overview",
                      url: `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(course.title)}`,
                    },
                    {
                      label: "YouTube lessons",
                      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${course.title} ${active?.title ?? ""}`.trim())}`,
                    },
                  ].map((l) => (
                    <a
                      key={l.label}
                      href={l.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold transition:hover:border-primary/50:hover:bg-[color:var(--hover)]"
                    >
                      {l.label}
                    </a>
                  ))}
                </div>
              </div>

            </div>
          )}

          {/* =========================================================== DISCUSSION */}
          {tab === "discussion" && (
            <div className="space-y-4">

              {/* Discussion form */}
              <div className="rounded-2xl bg-card p-6 shadow-card">
                <div className="flex flex-col gap-3">
                  <h3 className="font-display text-lg font-bold">Join the discussion</h3>

                  {/* Post new topic */}
                  <div>
                    <textarea
                      value={threadDraft}
                      onChange={(e) => setThreadDraft(e.target.value)}
                      placeholder="Start a new discussion topic…"
                      className="w-full rounded-xl border border-border p-3 text-sm resize-none outline-none placeholder:text-muted-foreground min-h-[80px]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => void postDiscussion(null, threadDraft)}
                        disabled={discussionBusy || !threadDraft.trim()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-navy px-3.5 py-2 text-sm font-semibold text-white disabled:opacity-40"
                      >
                        <Send className="h-3.5 w-3.5" /> Post topic
                      </button>
                      <Link
                        to="/ai-tutor"
                        search={{ q: `Help me with "${course.title}".`, web: tutorWeb }}
                        className="ml-3 inline-flex items-center gap-1 text-[10px] font-medium text-primary hover:underline"
                      >
                        Ask AI Tutor
                      </Link>
                    </div>
                  </div>

                  {/* Quick reply */}
                  {replyTo && (
                    <div>
                      <p className="text-xs text-muted-foreground">Replying to reply…</p>
                      <textarea
                        value={replyDraft}
                        onChange={(e) => setReplyDraft(e.target.value)}
                        placeholder="Add a reply…"
                        className="w-full rounded-xl border border-border p-2 text-sm resize-none outline-none placeholder:text-muted-foreground min-h-[60px]"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => void postDiscussion(replyTo, replyDraft)}
                          disabled={discussionBusy || !replyDraft.trim()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-navy px-3.5 py-2 text-sm font-semibold text-white disabled:opacity-40"
                        >
                          <Send className="h-3.5 w-3.5" /> Reply
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Discussion threads */}
              <div className="rounded-2xl bg-card p-6 shadow-card">
                <h3 className="font-display text-xl font-bold">Course discussion</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {threads.length} {threads.length === 1 ? "topic" : "topics"} · {discussions?.filter((p) => !p.parentId).length} {discussions?.filter((p) => !p.parentId).length === 1 ? "post" : "posts"} total
                </p>

                {threads.length === 0 && (
                  <div className="mt-4 text-sm text-muted-foreground">
                    No discussions yet. Be the first to start a topic!
                  </div>
                )}

                {threads.map((topic) => (
                  <div
                    key={topic.id}
                    className="border-b border-border/60 pb-4 last:pb-0"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <MessageSquare className="h-4 w-4 text-primary" />
                          <div>
                            <p className="font-medium text-sm">{topic.authorName || "Anonymous"}</p>
                            <p className="text-[10px] text-muted-foreground">{topic.timeAgo}</p>
                          </div>
                        </div>
                        <p className="mt-1 line-clamp-3 text-sm text-foreground/80">{topic.body}</p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => toggleLike(topic.id)}
                          className={`rounded-lg p-1.5 transition ${topic.isLiked ? "text-primary" : "text-muted-foreground"} hover:bg-primary/10`}
                          title={topic.isLiked ? "Unlike" : "Like"}
                        >
                          {topic.isLiked ? <ThumbsUp className="h-3.5 w-3.5 text-primary" /> : <ThumbsUp className="h-3.5 w-3.5 text-muted-foreground" />}
                          <span className="text-[9px] font-medium">{topic.likes?.length ?? 0}</span>
                        </button>

                        {topic.authorId === userId && (
                          <button
                            onClick={() => void deleteDiscussion(topic.id)}
                            className="text-muted-foreground hover:text-destructive transition"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Replies */}
                    {repliesByParent.get(topic.id)?.map((reply) => (
                      <div
                        key={reply.id}
                        className="mt-3 px-2 border-t border-border/60 pt-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Mic className="h-3.5 w-3.5 text-muted-foreground" />
                            <div>
                              <p className="font-medium text-xs">{reply.authorName || "Anonymous"}</p>
                              <p className="text-[10px] text-muted-foreground">{reply.timeAgo}</p>
                            </div>
                          </div>
                          <p className="mt-1 line-clamp-2 text-sm text-foreground/80">{reply.body}</p>
                        </div>

                        {reply.authorId === userId && (
                          <button
                            onClick={() => void deleteDiscussion(reply.id)}
                            className="text-muted-foreground hover:text-destructive transition"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>

            </div>
          )}
        </section>
      </div>
    </main>
  );
}