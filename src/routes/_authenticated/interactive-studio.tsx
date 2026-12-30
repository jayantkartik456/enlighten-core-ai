import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  Bot,
  Circle,
  Clock,
  Download,
  Eraser,
  ExternalLink,
  FlaskConical,
  GraduationCap,
  Layers,
  LayoutGrid,
  Library,
  Minus,
  Pencil,
  Play,
  Plus,
  Puzzle,
  Search,
  Sparkles,
  Square,
  Star,
  Trash2,
  Type,
  Undo2,
  Wand2,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { NCERT_BY_GRADE } from "@/lib/ebooks";
import { CURATED_LESSONS, buildGenericLesson, type StudioLesson } from "@/lib/studio-lessons";
import { LessonPlayer, type PlayerMode } from "@/components/studio/LessonPlayer";
import { AiClassroom } from "@/components/studio/AiClassroom";
import { ACTIVITIES, ActivityPlayer, type ActivityDef } from "@/components/studio/Activities";

export const Route = createFileRoute("/_authenticated/interactive-studio")({
  component: InteractiveStudioPage,
  head: () => ({
    meta: [
      { title: "Custom Lessons — Interactive Learning Studio · EduNova AI" },
      {
        name: "description",
        content:
          "Guided narrated lessons, an AI classroom tutor, interactive activities, virtual labs and a digital whiteboard for school subjects, courses and your own topics.",
      },
      { property: "og:title", content: "Custom Lessons — EduNova AI Interactive Studio" },
      {
        property: "og:description",
        content:
          "Learn with guided lessons, a live AI tutor on the board, hands-on activities and virtual labs.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

/* ------------------------------------------------------------------ types */

type Tool = "pen" | "eraser" | "rect" | "ellipse" | "line" | "text";
type Pt = { x: number; y: number };
type Shape =
  | { id: string; type: "path"; color: string; width: number; erase?: boolean; points: Pt[] }
  | {
      id: string;
      type: "rect" | "ellipse";
      color: string;
      width: number;
      x: number;
      y: number;
      w: number;
      h: number;
    }
  | {
      id: string;
      type: "line";
      color: string;
      width: number;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
    }
  | { id: string; type: "text"; color: string; x: number; y: number; text: string; size: number };

const COLORS = [
  "#0F172A",
  "#1E3A8A",
  "#2563EB",
  "#DC2626",
  "#059669",
  "#D97706",
  "#7C3AED",
  "#DB2777",
];
const uid = () => Math.random().toString(36).slice(2, 12);

interface SchoolSubjectRow {
  id: string;
  school_id: string;
  grade_id: string | null;
  name: string;
  emoji: string | null;
  book_url: string | null;
  is_custom: boolean;
}
interface GradeRow {
  id: string;
  grade_level: number | null;
  stream: string | null;
}
interface SchoolRow {
  id: string;
  name: string;
  board: string | null;
}
interface ChapterRow {
  id: string;
  chapter_number: number | null;
  title: string | null;
  summary: string | null;
}
interface CourseRow {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category: string | null;
  level: string | null;
  emoji: string | null;
  duration_hours: number | null;
}
type CustomKind = "subject" | "course" | "topic";
interface CustomItem {
  id: string;
  kind: CustomKind;
  name: string;
  category: string;
  topics: string[];
  emoji: string;
}
const CUSTOM_EMOJI: Record<CustomKind, string> = { subject: "📚", course: "🎓", topic: "💡" };
const CUSTOM_KIND_LABEL: Record<CustomKind, string> = {
  subject: "Subject",
  course: "Course",
  topic: "Topic",
};

const TOOLS: { id: Tool; label: string; Icon: LucideIcon }[] = [
  { id: "pen", label: "Pen", Icon: Pencil },
  { id: "eraser", label: "Eraser", Icon: Eraser },
  { id: "rect", label: "Rectangle", Icon: Square },
  { id: "ellipse", label: "Circle", Icon: Circle },
  { id: "line", label: "Line", Icon: Minus },
  { id: "text", label: "Text", Icon: Type },
];

function drawShape(ctx: CanvasRenderingContext2D, s: Shape) {
  ctx.save();
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.color;
  ctx.lineWidth = s.type === "text" ? 1 : s.width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (s.type === "path") {
    if (s.erase) ctx.globalCompositeOperation = "destination-out";
    if (s.points.length === 1) {
      ctx.beginPath();
      ctx.arc(s.points[0].x, s.points[0].y, s.width / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.points.length > 1) {
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (const p of s.points.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
  } else if (s.type === "rect") {
    ctx.strokeRect(s.x, s.y, s.w, s.h);
  } else if (s.type === "ellipse") {
    ctx.beginPath();
    ctx.ellipse(
      s.x + s.w / 2,
      s.y + s.h / 2,
      Math.abs(s.w / 2),
      Math.abs(s.h / 2),
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  } else if (s.type === "line") {
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  } else if (s.type === "text") {
    ctx.font = `600 ${s.size}px system-ui, sans-serif`;
    ctx.fillText(s.text, s.x, s.y);
  }
  ctx.restore();
}

function wrapText(text: string, maxChars = 64): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if (line && `${line} ${w}`.length > maxChars) {
      lines.push(line);
      line = w;
    } else {
      line = line ? `${line} ${w}` : w;
    }
    if (lines.length >= 8) break;
  }
  if (line && lines.length < 8) lines.push(line);
  return lines;
}

/* ------------------------------------------------------------- persistence */

const HISTORY_KEY = "edunova-studio-history-v1";
const XP_KEY = "edunova-studio-xp-v1";
const NAME_KEY = "edunova-student-name-v1";

interface HistoryEntry {
  lesson: StudioLesson;
  ts: number;
  sceneIdx: number;
}

function readHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((e) => e?.lesson?.scenes?.length) : [];
  } catch {
    return [];
  }
}
function readXp(): number {
  try {
    return Number(localStorage.getItem(XP_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

type StudioView =
  "home" | "intro" | "player" | "classroom" | "activities" | "whiteboard" | "mylessons";

const CURATED_BY_CODE: Record<string, string> = {
  hegp1: "curated-percentages",
  hegp2: "curated-percentages",
  fecu1: "curated-cell",
  gecu1: "curated-cell",
  hecu1: "curated-cell",
};

/* ------------------------------------------------------------------- lab */

function PendulumLab() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [length, setLength] = useState(1.2); // metres (scaled)
  const [amplitude, setAmplitude] = useState(35); // degrees
  const [running, setRunning] = useState(true);
  const stateRef = useRef({ length, amplitude, running });
  stateRef.current = { length, amplitude, running };

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const draw = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const { length: L, amplitude: A, running: R } = stateRef.current;
          const W = canvas.width;
          const H = canvas.height;
          ctx.clearRect(0, 0, W, H);
          ctx.fillStyle = "#F8FAFC";
          ctx.fillRect(0, 0, W, H);
          // stand
          ctx.strokeStyle = "#334155";
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(W / 2 - 130, 34);
          ctx.lineTo(W / 2 + 130, 34);
          ctx.stroke();
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(W / 2 - 60, 34);
          ctx.lineTo(W / 2 - 95, 12);
          ctx.moveTo(W / 2 + 60, 34);
          ctx.lineTo(W / 2 + 95, 12);
          ctx.stroke();
          const t = R ? (now - start) / 1000 : 0;
          const omega = Math.sqrt(9.81 / L);
          const theta = ((A * Math.PI) / 180) * Math.sin(t * omega);
          const rod = 150 * L;
          const pivotX = W / 2;
          const pivotY = 34;
          const bobX = pivotX + rod * Math.sin(theta);
          const bobY = pivotY + rod * Math.cos(theta);
          ctx.strokeStyle = "#0F172A";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(pivotX, pivotY);
          ctx.lineTo(bobX, bobY);
          ctx.stroke();
          ctx.fillStyle = "#DC2626";
          ctx.beginPath();
          ctx.arc(bobX, bobY, 20, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#991B1B";
          ctx.beginPath();
          ctx.arc(bobX - 6, bobY - 6, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#475569";
          ctx.font = "14px system-ui";
          ctx.fillText(`θ = ${((theta * 180) / Math.PI).toFixed(1)}°`, 14, H - 14);
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const period = 2 * Math.PI * Math.sqrt(length / 9.81);
  return (
    <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-3xl">🧪</span>
        <div className="flex-1">
          <h3 className="font-display text-lg font-bold">Virtual Lab — Pendulum</h3>
          <p className="text-xs text-muted-foreground">
            Change length and amplitude. Notice: period depends on <strong>length</strong>, not
            amplitude or mass.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:border-nova"
        >
          {running ? "Pause swing" : "Resume swing"}
        </button>
      </div>
      <canvas
        ref={canvasRef}
        width={560}
        height={300}
        className="mt-4 w-full rounded-xl border border-border"
        aria-label="Pendulum simulation"
      />
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="text-sm">
          <span className="flex justify-between font-medium">
            <span>Length</span>
            <span>{length.toFixed(1)} m</span>
          </span>
          <input
            type="range"
            min={0.4}
            max={2}
            step={0.1}
            value={length}
            onChange={(e) => setLength(Number(e.target.value))}
            className="w-full"
            aria-label="Pendulum length"
          />
        </label>
        <label className="text-sm">
          <span className="flex justify-between font-medium">
            <span>Starting angle</span>
            <span>{amplitude}°</span>
          </span>
          <input
            type="range"
            min={5}
            max={60}
            step={1}
            value={amplitude}
            onChange={(e) => setAmplitude(Number(e.target.value))}
            className="w-full"
            aria-label="Starting angle"
          />
        </label>
      </div>
      <p className="mt-3 rounded-xl bg-slate-900 px-4 py-3 font-mono text-sm font-semibold text-emerald-300">
        T = 2π√(L/g) = {period.toFixed(2)} s per swing
      </p>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        Try it: double the length and watch swings slow down. Change the angle — the period stays
        (almost) the same. That is why pendulum clocks keep time!
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ page */

function InteractiveStudioPage() {
  const [view, setView] = useState<StudioView>("home");
  const [selectedLesson, setSelectedLesson] = useState<StudioLesson>(CURATED_LESSONS[0]);
  const [classroomLesson, setClassroomLesson] = useState<StudioLesson>(CURATED_LESSONS[0]);
  const [playerMode, setPlayerMode] = useState<PlayerMode>("guided");
  const [resumeScene, setResumeScene] = useState(0);
  const [activeActivity, setActiveActivity] = useState<ActivityDef | null>(null);
  const [search, setSearch] = useState("");

  // Finder (PracticeTime-style): class → book part → chapter
  const [finderGrade, setFinderGrade] = useState(8);
  const [finderCode, setFinderCode] = useState("");
  const [finderChapter, setFinderChapter] = useState(1);
  const [aiTopic, setAiTopic] = useState("");

  // Progress
  const [history, setHistory] = useState<HistoryEntry[]>(() => readHistory());
  const [xpTotal, setXpTotal] = useState<number>(() => readXp());
  const [studentName, setStudentName] = useState<string>(() => {
    try {
      return localStorage.getItem(NAME_KEY) ?? "";
    } catch {
      return "";
    }
  });

  // Whiteboard
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState("#0F172A");
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [zoom, setZoom] = useState(1);
  const [boardTitle, setBoardTitle] = useState("Untitled Board");
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [boardTopic, setBoardTopic] = useState<string | null>(null);
  const [schoolSubjectId, setSchoolSubjectId] = useState<string | null>(null);
  const [textDraft, setTextDraft] = useState<{ x: number; y: number; value: string } | null>(null);
  const [chaptersBySubject, setChaptersBySubject] = useState<Record<string, ChapterRow[]>>({});

  // Custom subjects / courses / topics
  const [customItems, setCustomItems] = useState<CustomItem[]>([]);
  const customLoadedRef = useRef(false);
  const [cKind, setCKind] = useState<CustomKind>("subject");
  const [cName, setCName] = useState("");
  const [cCategory, setCCategory] = useState("");
  const [cTopics, setCTopics] = useState("");
  const [cEmoji, setCEemoji] = useState("");

  const { data: profileData } = useQuery({
    queryKey: ["studio-profile-custom"],
    queryFn: async () => {
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData.user?.id;
      if (!userId) return [] as CustomItem[];
      try {
        const { data: pdata } = await supabase
          .from("profiles")
          .select("custom_items")
          .eq("id", userId)
          .maybeSingle();
        const raw = (pdata as any)?.custom_items;
        if (!Array.isArray(raw)) return [] as CustomItem[];
        return raw.map((c: any) => ({
          id: c.id || uid(),
          kind: (c.kind as CustomKind) || "subject",
          name: c.name || "",
          category: c.category || "",
          topics: Array.isArray(c.topics) ? c.topics : [],
          emoji: c.emoji || CUSTOM_EMOJI[(c.kind as CustomKind) || "subject"],
        }));
      } catch {
        return [] as CustomItem[];
      }
    },
  });

  useEffect(() => {
    if (profileData !== undefined && !customLoadedRef.current) {
      customLoadedRef.current = true;
      if (profileData.length) setCustomItems(profileData);
    }
  }, [profileData]);

  const { data: schoolData } = useQuery({
    queryKey: ["studio-school-subjects"],
    queryFn: async () => {
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData.user?.id;
      if (!userId)
        return {
          schools: [] as SchoolRow[],
          grades: [] as GradeRow[],
          subjects: [] as SchoolSubjectRow[],
        };
      const { data: mem } = await supabase
        .from("school_members")
        .select("school_id")
        .eq("user_id", userId);
      const schoolIds = (mem ?? []).map((m) => m.school_id as string);
      if (!schoolIds.length)
        return {
          schools: [] as SchoolRow[],
          grades: [] as GradeRow[],
          subjects: [] as SchoolSubjectRow[],
        };
      const [schoolsRes, gradesRes, subjectsRes] = await Promise.all([
        supabase.from("schools").select("id, name, board").in("id", schoolIds),
        supabase.from("school_grades").select("id, grade_level, stream").in("school_id", schoolIds),
        supabase
          .from("subjects")
          .select("id, school_id, grade_id, name, emoji, book_url, is_custom")
          .in("school_id", schoolIds)
          .order("sort_order"),
      ]);
      return {
        schools: (schoolsRes.data ?? []) as SchoolRow[],
        grades: (gradesRes.data ?? []) as GradeRow[],
        subjects: (subjectsRes.data ?? []) as SchoolSubjectRow[],
      };
    },
  });

  const { data: chapters } = useQuery({
    queryKey: ["studio-chapters", schoolSubjectId],
    enabled: !!schoolSubjectId,
    queryFn: async () => {
      const { data } = await supabase
        .from("chapters")
        .select("id, chapter_number, title, summary")
        .eq("subject_id", schoolSubjectId!)
        .order("chapter_number");
      return (data ?? []) as ChapterRow[];
    },
  });

  useEffect(() => {
    if (schoolSubjectId && chapters) {
      setChaptersBySubject((prev) => ({ ...prev, [schoolSubjectId]: chapters }));
    }
  }, [chapters, schoolSubjectId]);

  const { data: courses } = useQuery({
    queryKey: ["studio-courses"],
    queryFn: async () => {
      const { data } = await supabase
        .from("courses")
        .select("*")
        .is("deleted_at", null)
        .order("sort_order")
        .limit(60);
      return (data ?? []) as CourseRow[];
    },
  });

  const gradeById = useMemo(() => {
    const m = new Map<string, GradeRow>();
    for (const g of schoolData?.grades ?? []) m.set(g.id, g);
    return m;
  }, [schoolData]);
  const schoolById = useMemo(() => {
    const m = new Map<string, SchoolRow>();
    for (const s of schoolData?.schools ?? []) m.set(s.id, s);
    return m;
  }, [schoolData]);

  /* ----------------------------------------------------- history / xp */

  const awardXp = (n: number) => {
    setXpTotal((prev) => {
      const next = prev + n;
      try {
        localStorage.setItem(XP_KEY, String(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const recordHistory = (lesson: StudioLesson, sceneIdx = 0) => {
    setHistory((prev) => {
      const entry: HistoryEntry = { lesson, ts: Date.now(), sceneIdx };
      const next = [entry, ...prev.filter((e) => e.lesson.id !== lesson.id)].slice(0, 8);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const openLesson = (lesson: StudioLesson, target: StudioView = "intro", sceneIdx = 0) => {
    setSelectedLesson(lesson);
    setResumeScene(sceneIdx);
    recordHistory(lesson, sceneIdx);
    if (target === "classroom") setClassroomLesson(lesson);
    setView(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  /* ---------------------------------------------------------- finder */

  const finderBooks = NCERT_BY_GRADE[finderGrade] ?? [];
  const finderBook = finderBooks.find((b) => b.code === finderCode) ?? finderBooks[0];

  const changeFinderGrade = (g: number) => {
    setFinderGrade(g);
    const books = NCERT_BY_GRADE[g] ?? [];
    setFinderCode(books[0]?.code ?? "");
    setFinderChapter(1);
  };

  const openFinderLesson = () => {
    if (!finderBook) return;
    const curatedId = CURATED_BY_CODE[finderBook.code];
    const curated = CURATED_LESSONS.find((l) => l.id === curatedId);
    if (curated) {
      openLesson(curated);
      return;
    }
    const lesson = buildGenericLesson({
      id: `ncert-${finderBook.code}-${finderChapter}`,
      title: `${finderBook.subject} — Chapter ${finderChapter}`,
      subtitle: `${finderBook.title} • Class ${finderGrade}`,
      subject: finderBook.subject,
      classLabel: `Class ${finderGrade}`,
      bookLabel: `${finderBook.title} (${finderBook.code})`,
      emoji: finderBook.emoji,
      kindLabel: "NCERT Lesson",
      topics: [
        finderBook.subject,
        finderBook.title,
        `Chapter ${finderChapter} concepts`,
        "Examples and practice",
      ],
      ncertCode: finderBook.code,
      ncertChapter: finderChapter,
    });
    openLesson(lesson);
  };

  const generateFromTopic = (topic: string, goClassroom = false) => {
    const t = topic.trim();
    if (!t) {
      toast.error("Type a topic first — anything you want to learn.");
      return;
    }
    const lesson = buildGenericLesson({
      id: `custom-topic-${uid()}`,
      title: t,
      subject: "AI Lesson Generator",
      emoji: "✨",
      kindLabel: "AI Generated",
      topics: [t, "Key terms", "Worked example", "Practice"],
    });
    if (goClassroom) {
      setClassroomLesson(lesson);
      recordHistory(lesson);
      setView("classroom");
    } else {
      openLesson(lesson);
    }
    window.scrollTo({ top: 0 });
  };

  /* ------------------------------------------------------ custom items */

  async function saveCustomItemsToProfile(nextItems: CustomItem[]) {
    const { data: userData } = await supabase.auth.getUser();
    const userId = userData.user?.id;
    if (!userId) return;
    await (supabase.from("profiles") as any).update({ custom_items: nextItems }).eq("id", userId);
  }

  function addCustom(openAfter = false) {
    const name = cName.trim();
    if (!name) {
      toast.error("Give your subject, course or topic a name first.");
      return;
    }
    const topics = cTopics
      .split(/[\n,]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    const item: CustomItem = {
      id: uid(),
      kind: cKind,
      name,
      category: cCategory.trim(),
      topics,
      emoji: cEmoji.trim() || CUSTOM_EMOJI[cKind],
    };
    const next = [item, ...customItems];
    setCustomItems(next);
    void saveCustomItemsToProfile(next).then(() => {
      toast.success(`Added “${name}” to My Lessons`);
    });
    setCName("");
    setCCategory("");
    setCTopics("");
    setCEemoji("");
    if (openAfter) {
      const lesson = buildGenericLesson({
        id: `custom-${item.id}`,
        title: item.name,
        subtitle: `${CUSTOM_KIND_LABEL[item.kind]}${item.category ? ` • ${item.category}` : ""}`,
        subject: item.category || CUSTOM_KIND_LABEL[item.kind],
        emoji: item.emoji,
        kindLabel: "My Lesson",
        topics: item.topics,
      });
      openLesson(lesson);
    }
  }

  function deleteCustom(id: string) {
    const next = customItems.filter((c) => c.id !== id);
    setCustomItems(next);
    void saveCustomItemsToProfile(next).then(() => toast.success("Removed from My Lessons"));
  }

  function customToLesson(item: CustomItem) {
    return buildGenericLesson({
      id: `custom-${item.id}`,
      title: item.name,
      subtitle: `${CUSTOM_KIND_LABEL[item.kind]}${item.category ? ` • ${item.category}` : ""}`,
      subject: item.category || CUSTOM_KIND_LABEL[item.kind],
      emoji: item.emoji,
      kindLabel: "My Lesson",
      topics: item.topics,
    });
  }

  function schoolSubjectToLesson(s: SchoolSubjectRow) {
    const grade = s.grade_id ? gradeById.get(s.grade_id) : undefined;
    const school = schoolById.get(s.school_id);
    const chs = chaptersBySubject[s.id] ?? [];
    return buildGenericLesson({
      id: `school-${s.id}`,
      title: s.name,
      subtitle: [
        grade?.grade_level ? `Class ${grade.grade_level}` : null,
        school?.name,
        school?.board,
      ]
        .filter(Boolean)
        .join(" • "),
      subject: s.name,
      classLabel: grade?.grade_level ? `Class ${grade.grade_level}` : "",
      bookLabel: school?.name ?? "School subject",
      emoji: s.emoji || "📚",
      kindLabel: "School Lesson",
      topics: chs.map((c) => c.title).filter((t): t is string => Boolean(t)),
      summary: chs[0]?.summary ?? null,
      href: s.book_url || undefined,
      hrefLabel: s.book_url ? "Open textbook" : undefined,
    });
  }

  function courseToLesson(c: CourseRow) {
    return buildGenericLesson({
      id: `course-${c.id}`,
      title: c.title,
      subtitle: [c.category, c.level, c.duration_hours ? `${c.duration_hours}h` : null]
        .filter(Boolean)
        .join(" • "),
      subject: c.category || "Course",
      bookLabel: "Course lesson",
      emoji: c.emoji || "🎓",
      kindLabel: "Course Lesson",
      topics: [c.title, "Core concepts", "Guided practice", "Assessment"],
      summary: c.description,
    });
  }

  /* --------------------------------------------------------- whiteboard */

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const shapesRef = useRef<Shape[]>([]);
  const currentRef = useRef<Shape | null>(null);
  const drawingRef = useRef(false);
  const zoomRef = useRef(1);

  useEffect(() => {
    shapesRef.current = shapes;
  }, [shapes]);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  function redraw() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(zoomRef.current, 0, 0, zoomRef.current, 0, 0);
    for (const s of shapesRef.current) drawShape(ctx, s);
    if (currentRef.current) drawShape(ctx, currentRef.current);
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap || view !== "whiteboard") return;
    const resize = () => {
      canvas.width = Math.max(1, wrap.clientWidth);
      canvas.height = Math.max(1, wrap.clientHeight);
      redraw();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  useEffect(() => {
    redraw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shapes, zoom]);

  function getPos(e: React.PointerEvent<HTMLCanvasElement>): Pt {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / zoomRef.current,
      y: (e.clientY - rect.top) / zoomRef.current,
    };
  }

  function commitTextDraft() {
    if (!textDraft?.value.trim()) {
      setTextDraft(null);
      return;
    }
    setShapes((prev) => [
      ...prev,
      {
        id: uid(),
        type: "text" as const,
        color,
        x: textDraft.x,
        y: textDraft.y,
        text: textDraft.value.trim(),
        size: Math.max(14, strokeWidth * 6),
      },
    ]);
    setTextDraft(null);
  }

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const p = getPos(e);
    if (tool === "text") {
      // Inline text box at the tap point (replaces the old browser prompt).
      setTextDraft({ x: p.x, y: p.y, value: "" });
      return;
    }
    drawingRef.current = true;
    (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
    if (tool === "pen" || tool === "eraser") {
      currentRef.current = {
        id: uid(),
        type: "path",
        color,
        width: tool === "eraser" ? strokeWidth * 4 : strokeWidth,
        erase: tool === "eraser",
        points: [p],
      };
    } else if (tool === "rect" || tool === "ellipse") {
      currentRef.current = {
        id: uid(),
        type: tool,
        color,
        width: strokeWidth,
        x: p.x,
        y: p.y,
        w: 0,
        h: 0,
      };
    } else {
      currentRef.current = {
        id: uid(),
        type: "line",
        color,
        width: strokeWidth,
        x1: p.x,
        y1: p.y,
        x2: p.x,
        y2: p.y,
      };
    }
    redraw();
  }

  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !currentRef.current) return;
    const p = getPos(e);
    const cur = currentRef.current;
    if (cur.type === "path") {
      cur.points.push(p);
    } else if (cur.type === "rect" || cur.type === "ellipse") {
      cur.w = p.x - cur.x;
      cur.h = p.y - cur.y;
    } else if (cur.type === "line") {
      cur.x2 = p.x;
      cur.y2 = p.y;
    }
    redraw();
  }

  function onPointerUp() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const cur = currentRef.current;
    currentRef.current = null;
    if (cur) setShapes((prev) => [...prev, cur]);
  }

  function onWheel(e: React.WheelEvent<HTMLCanvasElement>) {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    setZoom((z) => Math.min(3, Math.max(0.25, z + (e.deltaY < 0 ? 0.1 : -0.1))));
  }

  function writeBoardLines(lines: { text: string; size: number; color: string }[]) {
    let y = 56;
    const next: Shape[] = [];
    for (const l of lines) {
      next.push({ id: uid(), type: "text", color: l.color, x: 32, y, text: l.text, size: l.size });
      y += l.size + 10;
    }
    setShapes((prev) => [...prev, ...next]);
  }

  function boardWrite(
    titleText: string,
    subtitle: string,
    detail?: string | null,
    topicLabel?: string | null,
  ) {
    setBoardTitle(titleText);
    const lines: { text: string; size: number; color: string }[] = [
      { text: titleText, size: 26, color: "#0F172A" },
      { text: subtitle, size: 14, color: "#475569" },
    ];
    if (topicLabel) lines.push({ text: `Topic: ${topicLabel}`, size: 18, color: "#1E3A8A" });
    if (detail)
      for (const w of wrapText(detail)) lines.push({ text: w, size: 13, color: "#64748B" });
    writeBoardLines(lines);
  }

  function downloadBoard() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `${boardTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "board"}.png`;
    a.click();
  }

  /* ------------------------------------------------------------ derived */

  const q = search.trim().toLowerCase();
  const matches = (s: string) => !q || s.toLowerCase().includes(q);
  const matchingActivities = ACTIVITIES.filter((a) =>
    matches(`${a.title} ${a.subject} ${a.description}`),
  );
  const matchingSubjects = (schoolData?.subjects ?? []).filter((s) => matches(s.name));
  const matchingCourses = (courses ?? []).filter((c) =>
    matches(`${c.title} ${c.category ?? ""} ${c.description ?? ""}`),
  );
  const matchingCustom = customItems.filter((c) =>
    matches(`${c.name} ${c.category} ${c.topics.join(" ")}`),
  );
  const boardTopics = schoolSubjectId ? (chaptersBySubject[schoolSubjectId] ?? chapters ?? []) : [];

  const subjectsForFinder = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (let g = 1; g <= 12; g++) {
      for (const b of NCERT_BY_GRADE[g] ?? []) {
        if (!seen.has(b.subject)) {
          seen.add(b.subject);
          out.push(b.subject);
        }
      }
    }
    return out;
  }, []);

  const pickSubjectChip = (subject: string) => {
    for (let g = 1; g <= 12; g++) {
      const book = (NCERT_BY_GRADE[g] ?? []).find((b) => b.subject === subject);
      if (book) {
        setFinderGrade(g);
        setFinderCode(book.code);
        setFinderChapter(1);
        return;
      }
    }
  };

  const toolBtn = (active: boolean) =>
    `inline-flex h-9 w-9 items-center justify-center rounded-lg transition ${
      active ? "bg-gradient-nova text-nova-foreground shadow-card" : "hover:bg-muted"
    }`;

  const inputCls =
    "w-full rounded-xl border border-border bg-card px-3 py-2 text-sm outline-none focus:border-nova";

  const TABS: { id: StudioView; label: string; Icon: LucideIcon }[] = [
    { id: "home", label: "Custom Lessons", Icon: LayoutGrid },
    { id: "classroom", label: "AI Classroom", Icon: Bot },
    { id: "activities", label: "Activities", Icon: Puzzle },
    { id: "whiteboard", label: "Whiteboard", Icon: Pencil },
    { id: "mylessons", label: "My Lessons", Icon: Bookmark },
  ];

  const selectTab = (t: StudioView) => {
    if (t === "classroom") setClassroomLesson(selectedLesson);
    setView(t);
    window.scrollTo({ top: 0 });
  };

  /* ------------------------------------------------------------------ UI */

  return (
    <main className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6">
      {/* Header */}
      <header className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-bold sm:text-3xl">
            Custom <span className="text-gradient-nova">Lessons</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Guided narrated lessons, a live AI classroom, hands-on activities and virtual labs.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-sm font-bold text-amber-600">
          <Star className="h-4 w-4" /> {xpTotal} XP
        </span>
      </header>

      {/* Tabs */}
      <nav className="mt-4 flex gap-2 overflow-x-auto pb-1" aria-label="Studio sections">
        {TABS.map(({ id, label, Icon }) => {
          const active = view === id || (id === "home" && (view === "intro" || view === "player"));
          return (
            <button
              key={id}
              type="button"
              onClick={() => selectTab(id)}
              aria-pressed={active}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                active
                  ? "border-transparent bg-gradient-nova text-nova-foreground shadow-card"
                  : "border-border bg-card text-muted-foreground hover:border-nova hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          );
        })}
        <Link
          to="/whiteboard"
          className="inline-flex shrink-0 items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-muted-foreground transition hover:border-nova hover:text-foreground"
        >
          <Pencil className="h-4 w-4" /> Classic Whiteboard
        </Link>
      </nav>

      {/* ------------------------------------------------------------ HOME */}
      {view === "home" && (
        <div className="mt-5 space-y-8">
          {/* Finder */}
          <section className="grid gap-4 lg:grid-cols-[420px_minmax(0,1fr)]">
            <div className="glass-strong rounded-3xl p-5 shadow-elevated sm:p-6">
              <h2 className="font-display text-xl font-bold">Find an interactive lesson</h2>
              <label
                className="mt-4 block text-xs font-bold uppercase tracking-wide text-muted-foreground"
                htmlFor="finder-grade"
              >
                Class
              </label>
              <select
                id="finder-grade"
                value={finderGrade}
                onChange={(e) => changeFinderGrade(Number(e.target.value))}
                className={`${inputCls} mt-1.5`}
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((g) => (
                  <option key={g} value={g}>
                    Class {g}
                  </option>
                ))}
              </select>
              <label
                className="mt-4 block text-xs font-bold uppercase tracking-wide text-muted-foreground"
                htmlFor="finder-book"
              >
                Subject / book part
              </label>
              <select
                id="finder-book"
                value={finderBook?.code ?? ""}
                onChange={(e) => {
                  setFinderCode(e.target.value);
                  setFinderChapter(1);
                }}
                className={`${inputCls} mt-1.5`}
              >
                <option value="">Select subject</option>
                {finderBooks.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.subject} — {b.title}
                  </option>
                ))}
              </select>
              <label
                className="mt-4 block text-xs font-bold uppercase tracking-wide text-muted-foreground"
                htmlFor="finder-chapter"
              >
                Chapter
              </label>
              <select
                id="finder-chapter"
                value={finderChapter}
                onChange={(e) => setFinderChapter(Number(e.target.value))}
                className={`${inputCls} mt-1.5`}
                disabled={!finderBook}
              >
                {finderBook &&
                  Array.from({ length: finderBook.chapters }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      Chapter {n}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                onClick={openFinderLesson}
                disabled={!finderBook}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-nova px-4 py-3 text-sm font-bold text-nova-foreground disabled:opacity-50"
              >
                <Play className="h-4 w-4" /> View lesson overview
              </button>
              {finderBook && (
                <p className="mt-2 text-center text-xs text-muted-foreground">
                  {finderBook.emoji} {finderBook.subject} • {finderBook.title} •{" "}
                  {finderBook.chapters} chapters
                </p>
              )}
            </div>

            <ol className="space-y-3 self-center">
              {[
                {
                  n: 1,
                  title: "Choose your subject",
                  text: "Each book part is listed separately — pick Class, then the exact book.",
                },
                { n: 2, title: "Pick a chapter", text: "Every chapter in your book, in order." },
                {
                  n: 3,
                  title: "Explore and try it yourself",
                  text: "Tap, drag and discover how each idea works — guided, at your pace, or as a challenge.",
                },
              ].map((s) => (
                <li key={s.n} className="glass flex items-start gap-4 rounded-2xl p-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-nova font-display text-sm font-bold text-nova-foreground">
                    {s.n}
                  </span>
                  <span>
                    <span className="block font-display font-bold">{s.title}</span>
                    <span className="block text-sm text-muted-foreground">{s.text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {/* Continue learning */}
          {history[0] && (
            <section>
              <h2 className="font-display text-xl font-bold">Continue learning</h2>
              <button
                type="button"
                onClick={() => {
                  setSelectedLesson(history[0].lesson);
                  setResumeScene(history[0].sceneIdx);
                  setPlayerMode("guided");
                  setView("player");
                }}
                className="glass mt-3 flex w-full items-center gap-4 rounded-2xl p-4 text-left transition hover:border-nova"
              >
                <span className="text-4xl">{history[0].lesson.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display font-bold">
                    {history[0].lesson.title}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {history[0].lesson.subject} • Section {history[0].sceneIdx + 1} of{" "}
                    {history[0].lesson.scenes.length} •{" "}
                    {new Date(history[0].ts).toLocaleDateString()}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-xl bg-gradient-nova px-3 py-2 text-sm font-semibold text-nova-foreground">
                  Resume <ArrowRight className="h-4 w-4" />
                </span>
              </button>
            </section>
          )}

          {/* Recommended */}
          <section>
            <h2 className="font-display text-xl font-bold">Recommended lessons</h2>
            <div className="mt-3 grid gap-4 md:grid-cols-3">
              {CURATED_LESSONS.map((l) => (
                <article key={l.id} className="glass flex flex-col rounded-2xl p-5 shadow-card">
                  <span className="text-4xl">{l.emoji}</span>
                  <h3 className="mt-2 font-display text-lg font-bold leading-snug">{l.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    {l.classLabel} • {l.subject} • {l.bookLabel}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1">
                      <Clock className="h-3 w-3" /> {l.durationMins} min
                    </span>
                    <span className="rounded-full bg-muted px-2 py-1">{l.difficulty}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-1 text-amber-600">
                      <Star className="h-3 w-3" /> {l.xp} XP
                    </span>
                    <span className="rounded-full bg-nova/15 px-2 py-1 text-nova">
                      {l.kindLabel}
                    </span>
                  </div>
                  <div className="mt-4 flex gap-2 pt-1 mt-auto">
                    <button
                      type="button"
                      onClick={() => openLesson(l)}
                      className="flex-1 rounded-xl bg-gradient-nova px-3 py-2.5 text-sm font-semibold text-nova-foreground"
                    >
                      Start guided lesson
                    </button>
                    <button
                      type="button"
                      onClick={() => openLesson(l, "classroom")}
                      className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-2.5 text-sm font-semibold hover:border-nova"
                    >
                      <Bot className="h-4 w-4" /> Classroom
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Explore by subject */}
          <section>
            <h2 className="font-display text-xl font-bold">Explore by subject</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {subjectsForFinder.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => pickSubjectChip(s)}
                  className="rounded-full border border-border bg-card px-4 py-2 text-sm font-medium transition hover:border-nova hover:bg-nova/10"
                >
                  {s}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setView("mylessons")}
                className="rounded-full border border-dashed border-nova/50 bg-nova/5 px-4 py-2 text-sm font-medium text-nova"
              >
                + My subjects &amp; courses
              </button>
            </div>
          </section>

          {/* AI generator + Create your own */}
          <section className="grid gap-4 lg:grid-cols-2">
            <div className="glass-strong rounded-3xl p-5 shadow-card sm:p-6">
              <h2 className="flex items-center gap-2 font-display text-xl font-bold">
                <Wand2 className="h-5 w-5 text-nova" /> AI Lesson Generator
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Type any topic — homework, a chapter you missed, a new skill — and get a guided
                lesson instantly.
              </p>
              <input
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && generateFromTopic(aiTopic)}
                placeholder="e.g. Photosynthesis, Trigonometry, French Revolution…"
                className={`${inputCls} mt-3`}
                aria-label="Topic for AI lesson generator"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => generateFromTopic(aiTopic)}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-4 py-2.5 text-sm font-semibold text-nova-foreground"
                >
                  <Sparkles className="h-4 w-4" /> Generate lesson
                </button>
                <button
                  type="button"
                  onClick={() => generateFromTopic(aiTopic, true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold hover:border-nova"
                >
                  <Bot className="h-4 w-4" /> Teach me in classroom
                </button>
              </div>
            </div>

            <div className="glass rounded-3xl p-5 sm:p-6">
              <h2 className="font-display text-xl font-bold">Create your own lesson</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Add a subject, course or topic with its chapters. It saves to your profile and opens
                as a full lesson.
              </p>
              <div className="mt-3 space-y-2">
                <div className="flex gap-2">
                  <select
                    value={cKind}
                    onChange={(e) => setCKind(e.target.value as CustomKind)}
                    className={`${inputCls} w-28 shrink-0`}
                    aria-label="Type"
                  >
                    <option value="subject">Subject</option>
                    <option value="course">Course</option>
                    <option value="topic">Topic</option>
                  </select>
                  <input
                    value={cEmoji}
                    onChange={(e) => setCEemoji(e.target.value)}
                    placeholder="🎨"
                    maxLength={4}
                    className={inputCls}
                    aria-label="Emoji (optional)"
                  />
                </div>
                <input
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  placeholder="Name — e.g. Class 10 Physics"
                  className={inputCls}
                  aria-label="Lesson name"
                />
                <input
                  value={cCategory}
                  onChange={(e) => setCCategory(e.target.value)}
                  placeholder="Category (optional) — e.g. Science"
                  className={inputCls}
                  aria-label="Category (optional)"
                />
                <textarea
                  value={cTopics}
                  onChange={(e) => setCTopics(e.target.value)}
                  placeholder={"Chapters/topics — one per line\nLight — Reflection\nHuman Eye"}
                  rows={3}
                  className={`${inputCls} resize-none`}
                  aria-label="Topics, one per line"
                />
              </div>
              <button
                type="button"
                onClick={() => addCustom(true)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-gradient-nova px-4 py-2.5 text-sm font-semibold text-nova-foreground"
              >
                <Plus className="h-4 w-4" /> Create &amp; open lesson
              </button>
            </div>
          </section>

          {/* Popular activities */}
          <section>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold">Popular interactive activities</h2>
              <button
                type="button"
                onClick={() => setView("activities")}
                className="inline-flex items-center gap-1 text-sm font-semibold text-nova hover:underline"
              >
                View all <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {ACTIVITIES.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setActiveActivity(a);
                    setView("activities");
                  }}
                  className="glass rounded-2xl p-4 text-left transition hover:border-nova"
                >
                  <span className="text-3xl">{a.emoji}</span>
                  <span className="mt-1.5 block font-display font-bold leading-snug">
                    {a.title}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {a.subject} • {a.durationMins} min • {a.difficulty}
                  </span>
                  <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                    <Star className="h-3 w-3" /> {a.xp} XP
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Virtual lab preview */}
          <section>
            <h2 className="flex items-center gap-2 font-display text-xl font-bold">
              <FlaskConical className="h-5 w-5 text-nova" /> Virtual labs
            </h2>
            <div className="mt-3">
              <PendulumLab />
            </div>
          </section>

          {/* Recently created */}
          <section>
            <h2 className="font-display text-xl font-bold">Recently created lessons</h2>
            {customItems.length ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {customItems.slice(0, 6).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openLesson(customToLesson(item))}
                    className="glass flex items-start gap-3 rounded-2xl p-4 text-left transition hover:border-nova"
                  >
                    <span className="text-3xl">{item.emoji || CUSTOM_EMOJI[item.kind]}</span>
                    <span className="min-w-0">
                      <span className="line-clamp-1 font-display font-bold">{item.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {CUSTOM_KIND_LABEL[item.kind]}
                        {item.category ? ` • ${item.category}` : ""}
                        {item.topics.length ? ` • ${item.topics.length} topics` : ""}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                Nothing here yet — create your first lesson above, and it will appear here.
              </p>
            )}
          </section>

          {/* Learning library */}
          <section>
            <h2 className="font-display text-xl font-bold">Explore the learning library</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {[
                {
                  to: "/ebooks" as const,
                  icon: BookOpen,
                  title: "E-Books & Syllabus",
                  text: "NCERT textbooks, chapter by chapter, Classes 1–12.",
                },
                {
                  to: "/courses" as const,
                  icon: GraduationCap,
                  title: "Courses",
                  text: "Full courses — launch any lesson above into the player.",
                },
                {
                  to: "/school/subjects" as const,
                  icon: Library,
                  title: "School Subjects",
                  text: "Your curriculum by grade, subject and chapter.",
                },
              ].map(({ to, icon: Icon, title, text }) => (
                <Link
                  key={to}
                  to={to}
                  className="glass flex items-start gap-3 rounded-2xl p-4 transition hover:border-nova"
                >
                  <span className="rounded-xl bg-gradient-nova p-2.5 text-nova-foreground">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block font-display font-bold">{title}</span>
                    <span className="block text-xs leading-relaxed text-muted-foreground">
                      {text}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ----------------------------------------------------------- INTRO */}
      {view === "intro" && (
        <div className="mx-auto mt-5 max-w-3xl space-y-4">
          <button
            type="button"
            onClick={() => setView("home")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:border-nova"
          >
            ← All lessons
          </button>
          <div className="glass-strong rounded-3xl p-6 shadow-elevated sm:p-8">
            <div className="flex items-start gap-4">
              <span className="text-5xl">{selectedLesson.emoji}</span>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-widest text-nova">
                  {selectedLesson.kindLabel} • {selectedLesson.classLabel}{" "}
                  {selectedLesson.subject ? `• ${selectedLesson.subject}` : ""}
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
                  {selectedLesson.title}
                </h2>
                {selectedLesson.subtitle && (
                  <p className="text-sm text-muted-foreground">{selectedLesson.subtitle}</p>
                )}
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1">
                    <Clock className="h-3 w-3" /> ~{selectedLesson.durationMins} min
                  </span>
                  <span className="rounded-full bg-muted px-2 py-1">
                    {selectedLesson.difficulty}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-1 text-amber-600">
                    <Star className="h-3 w-3" /> {selectedLesson.xp} XP
                  </span>
                  <span className="rounded-full bg-muted px-2 py-1">
                    {selectedLesson.scenes.length} sections
                  </span>
                </div>
              </div>
            </div>

            <p className="mt-4 leading-relaxed text-muted-foreground">{selectedLesson.intro}</p>

            <h3 className="mt-5 font-display font-bold">What you will learn</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed">
              {selectedLesson.objectives.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>

            {selectedLesson.questions.length > 0 && (
              <>
                <h3 className="mt-5 font-display font-bold">Lesson questions</h3>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed">
                  {selectedLesson.questions.map((qq) => (
                    <li key={qq}>{qq}</li>
                  ))}
                </ol>
              </>
            )}

            <label className="mt-6 block text-sm font-medium" htmlFor="intro-name">
              Your name <span className="font-normal text-muted-foreground">(for your report)</span>
            </label>
            <input
              id="intro-name"
              value={studentName}
              onChange={(e) => {
                setStudentName(e.target.value);
                try {
                  localStorage.setItem(NAME_KEY, e.target.value);
                } catch {
                  /* ignore */
                }
              }}
              placeholder="Type your name"
              className={`${inputCls} mt-1.5 max-w-sm`}
            />

            <div className="mt-6 grid gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => {
                  setPlayerMode("guided");
                  setResumeScene(0);
                  setView("player");
                }}
                className="rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-500"
              >
                ▶ Start guided lesson
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlayerMode("explore");
                  setResumeScene(0);
                  setView("player");
                }}
                className="rounded-xl border border-border bg-card px-4 py-3 text-sm font-bold hover:border-nova"
              >
                Explore at my own pace
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlayerMode("challenge");
                  setResumeScene(0);
                  setView("player");
                }}
                className="rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm font-bold text-amber-700 hover:bg-amber-500/20"
              >
                🏆 Chapter Challenge
              </button>
            </div>
            <button
              type="button"
              onClick={() => openLesson(selectedLesson, "classroom")}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-nova px-4 py-3 text-sm font-bold text-nova-foreground sm:w-auto"
            >
              <Bot className="h-4 w-4" /> Learn with AI Classroom tutor
            </button>

            {(selectedLesson.href || selectedLesson.ncertCode) && (
              <div className="mt-4 flex flex-wrap gap-2">
                {selectedLesson.href && (
                  <a
                    href={selectedLesson.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold hover:border-nova"
                  >
                    {selectedLesson.hrefLabel || "Open textbook"}{" "}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                {selectedLesson.ncertCode && (
                  <Link
                    to="/ebook-reader"
                    search={{
                      grade:
                        Number((selectedLesson.classLabel.match(/\d+/) ?? ["0"])[0]) || finderGrade,
                      code: selectedLesson.ncertCode,
                      chapter: selectedLesson.ncertChapter ?? 1,
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold hover:border-nova"
                  >
                    Read chapter in E-Book Reader <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---------------------------------------------------------- PLAYER */}
      {view === "player" && (
        <div className="mt-5">
          <LessonPlayer
            key={`${selectedLesson.id}-${playerMode}`}
            lesson={selectedLesson}
            mode={playerMode}
            studentName={studentName}
            initialScene={resumeScene}
            onExit={() => setView("home")}
            onFinish={(xp) => awardXp(xp)}
            onProgress={(idx) => recordHistory(selectedLesson, idx)}
            onChallenge={() => {
              setPlayerMode("challenge");
            }}
          />
        </div>
      )}

      {/* ------------------------------------------------------- CLASSROOM */}
      {view === "classroom" && (
        <div className="mt-5">
          <AiClassroom
            key={classroomLesson.id}
            lesson={classroomLesson}
            onExit={() => setView("home")}
            onFinish={(xp) => awardXp(xp)}
          />
        </div>
      )}

      {/* ------------------------------------------------------- ACTIVITIES */}
      {view === "activities" && (
        <div className="mt-5">
          {activeActivity ? (
            <ActivityPlayer
              activity={activeActivity}
              onBack={() => setActiveActivity(null)}
              onComplete={(xp) => awardXp(xp)}
            />
          ) : (
            <>
              <div className="relative max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search activities…"
                  className="w-full rounded-xl border border-border bg-card py-2.5 pl-9 pr-3 text-sm outline-none focus:border-nova"
                  aria-label="Search activities"
                />
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {matchingActivities.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setActiveActivity(a)}
                    className="glass rounded-2xl p-4 text-left transition hover:border-nova"
                  >
                    <span className="text-3xl">{a.emoji}</span>
                    <span className="mt-1.5 block font-display font-bold leading-snug">
                      {a.title}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                      {a.description}
                    </span>
                    <span className="mt-2 flex gap-1.5 text-[11px] font-semibold">
                      <span className="rounded-full bg-muted px-2 py-1">{a.subject}</span>
                      <span className="rounded-full bg-muted px-2 py-1">{a.durationMins} min</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-1 text-amber-600">
                        <Star className="h-3 w-3" /> {a.xp} XP
                      </span>
                    </span>
                  </button>
                ))}
              </div>
              {!matchingActivities.length && (
                <p className="mt-4 text-sm text-muted-foreground">
                  No activities match your search.
                </p>
              )}
              <div className="mt-8">
                <h2 className="flex items-center gap-2 font-display text-xl font-bold">
                  <FlaskConical className="h-5 w-5 text-nova" /> Virtual lab
                </h2>
                <div className="mt-3">
                  <PendulumLab />
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ------------------------------------------------------- WHITEBOARD */}
      {view === "whiteboard" && (
        <div className="mt-5 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-bold">Digital whiteboard</h2>
            <span className="text-xs text-muted-foreground">
              Pick a source to write it on the board, choose the Text tool and tap the board to
              write — no popups.
            </span>
            <span className="ml-auto flex flex-wrap gap-2">
              <select
                aria-label="Write an activity on the board"
                className="rounded-xl border border-border bg-card px-3 py-2 text-sm outline-none focus:border-nova"
                defaultValue=""
                onChange={(e) => {
                  const a = ACTIVITIES.find((x) => x.id === e.target.value);
                  if (a)
                    boardWrite(
                      `${a.emoji} ${a.title}`,
                      `${a.subject} • ${a.type} — ${a.description}`,
                    );
                  e.target.value = "";
                }}
              >
                <option value="" disabled>
                  Write activity…
                </option>
                {ACTIVITIES.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.emoji} {a.title}
                  </option>
                ))}
              </select>
              <select
                aria-label="Write a school subject on the board"
                className="rounded-xl border border-border bg-card px-3 py-2 text-sm outline-none focus:border-nova"
                defaultValue=""
                onChange={(e) => {
                  const s = (schoolData?.subjects ?? []).find((x) => x.id === e.target.value);
                  if (s) {
                    setSchoolSubjectId(s.id);
                    boardWrite(
                      `${s.emoji || "📚"} ${s.name}`,
                      schoolById.get(s.school_id)?.name ?? "School subject",
                    );
                  }
                  e.target.value = "";
                }}
              >
                <option value="" disabled>
                  School subject…
                </option>
                {(schoolData?.subjects ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.emoji || "📚"} {s.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Write a course on the board"
                className="rounded-xl border border-border bg-card px-3 py-2 text-sm outline-none focus:border-nova"
                defaultValue=""
                onChange={(e) => {
                  const c = (courses ?? []).find((x) => x.id === e.target.value);
                  if (c)
                    boardWrite(
                      `${c.emoji || "🎓"} ${c.title}`,
                      c.category ?? "Course",
                      c.description,
                    );
                  e.target.value = "";
                }}
              >
                <option value="" disabled>
                  Course…
                </option>
                {(courses ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.emoji || "🎓"} {c.title}
                  </option>
                ))}
              </select>
            </span>
          </div>

          {boardTopics.length > 0 && (
            <div className="flex gap-2 overflow-x-auto rounded-2xl border border-border bg-card px-3 py-2">
              {boardTopics.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    setBoardTopic(ch.title);
                    boardWrite(boardTitle, "Chapter", ch.summary, ch.title);
                  }}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
                    boardTopic === ch.title
                      ? "border-nova bg-nova/20"
                      : "border-border bg-card hover:border-nova"
                  }`}
                >
                  {ch.chapter_number ? `${ch.chapter_number}. ` : ""}
                  {ch.title}
                </button>
              ))}
            </div>
          )}

          <section className="flex min-h-[560px] flex-col overflow-hidden rounded-2xl bg-white text-slate-800 shadow-elevated">
            <div className="flex flex-wrap items-center gap-2 border-b border-border/60 bg-white/80 px-3 py-2">
              <input
                value={boardTitle}
                onChange={(e) => setBoardTitle(e.target.value)}
                placeholder="Untitled interactive board"
                className="min-w-40 flex-1 bg-transparent px-2 font-display text-lg font-semibold text-slate-900 outline-none"
                aria-label="Board title"
              />
              {TOOLS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  onClick={() => setTool(id)}
                  title={label}
                  aria-label={label}
                  className={toolBtn(tool === id)}
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>

            <div ref={wrapRef} className="relative h-[62vh] min-h-[420px] flex-1">
              <canvas
                ref={canvasRef}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onWheel={onWheel}
                className="h-full w-full touch-none"
                style={{
                  cursor: tool === "eraser" ? "cell" : tool === "text" ? "text" : "crosshair",
                }}
              />
              {textDraft && (
                <input
                  autoFocus
                  value={textDraft.value}
                  onChange={(e) => setTextDraft({ ...textDraft, value: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitTextDraft();
                    if (e.key === "Escape") setTextDraft(null);
                  }}
                  onBlur={commitTextDraft}
                  placeholder="Type text, Enter to place"
                  className="absolute z-10 min-w-44 rounded-lg border-2 border-nova bg-white px-2 py-1 text-sm text-slate-900 shadow outline-none"
                  style={{
                    left: `${Math.min(textDraft.x * zoom, Math.max(0, (wrapRef.current?.clientWidth ?? 600) - 220))}px`,
                    top: `${Math.max(4, textDraft.y * zoom - 14)}px`,
                    color,
                  }}
                  aria-label="Text to add to the board"
                />
              )}
              {!shapes.length && !textDraft && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <p className="px-6 text-center text-sm text-slate-400">
                    Blank board — write a lesson above, open the guided player, or start drawing
                    with the pen.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-border/60 bg-white/80 px-3 py-2">
              <div className="flex items-center gap-1.5">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    aria-label={`Colour ${c}`}
                    className={`h-6 w-6 rounded-full border-2 transition ${color === c ? "scale-110 border-slate-900" : "border-slate-200"}`}
                    style={{ background: c }}
                  />
                ))}
              </div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                Stroke {Math.round(strokeWidth)}
                <input
                  type="range"
                  min={1}
                  max={16}
                  value={strokeWidth}
                  onChange={(e) => setStrokeWidth(+e.target.value)}
                  className="w-28"
                  aria-label="Stroke width"
                />
              </label>
              <div className="ml-auto flex items-center gap-1">
                <button
                  onClick={() => setZoom((z) => Math.max(0.25, +(z - 0.25).toFixed(2)))}
                  title="Zoom out"
                  aria-label="Zoom out"
                  className={toolBtn(false)}
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <span className="w-12 text-center text-xs text-muted-foreground">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
                  title="Zoom in"
                  aria-label="Zoom in"
                  className={toolBtn(false)}
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setShapes((prev) => prev.slice(0, -1))}
                  title="Undo last"
                  aria-label="Undo last"
                  className={toolBtn(false)}
                >
                  <Undo2 className="h-4 w-4" />
                </button>
                <button
                  onClick={async () => {
                    const text = shapes
                      .filter((s) => s.type === "text")
                      .map((s) => (s as { text: string }).text)
                      .join("\n");
                    if (!text) {
                      toast.info("No text on the board yet — add some with the Text tool.");
                      return;
                    }
                    try {
                      await navigator.clipboard.writeText(text);
                      toast.success("Board text copied");
                    } catch {
                      toast.error("Copy failed in this browser.");
                    }
                  }}
                  title="Copy board text"
                  aria-label="Copy board text"
                  className={toolBtn(false)}
                >
                  <Type className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setShapes([])}
                  title="Clear board"
                  aria-label="Clear board"
                  className={toolBtn(false)}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  onClick={downloadBoard}
                  title="Download PNG"
                  aria-label="Download PNG"
                  className={toolBtn(false)}
                >
                  <Download className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ------------------------------------------------------- MY LESSONS */}
      {view === "mylessons" && (
        <div className="mt-5 grid gap-4 lg:grid-cols-[380px_minmax(0,1fr)]">
          <div className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search subjects, courses, topics…"
                className="w-full rounded-xl border border-border bg-card py-2.5 pl-9 pr-3 text-sm outline-none focus:border-nova"
                aria-label="Search my lessons"
              />
            </div>

            <div className="glass rounded-2xl p-4">
              <h2 className="flex items-center gap-2 font-display font-bold">
                <Layers className="h-4 w-4 text-nova" /> Add your own
              </h2>
              <div className="mt-3 space-y-2">
                <div className="flex gap-2">
                  <select
                    value={cKind}
                    onChange={(e) => setCKind(e.target.value as CustomKind)}
                    className={`${inputCls} w-28 shrink-0`}
                    aria-label="Type"
                  >
                    <option value="subject">Subject</option>
                    <option value="course">Course</option>
                    <option value="topic">Topic</option>
                  </select>
                  <input
                    value={cEmoji}
                    onChange={(e) => setCEemoji(e.target.value)}
                    placeholder="🎨"
                    maxLength={4}
                    className={inputCls}
                    aria-label="Emoji (optional)"
                  />
                </div>
                <input
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  placeholder="Name — e.g. Photosynthesis"
                  className={inputCls}
                  aria-label="Name"
                />
                <input
                  value={cCategory}
                  onChange={(e) => setCCategory(e.target.value)}
                  placeholder="Category (optional) — e.g. Biology"
                  className={inputCls}
                  aria-label="Category (optional)"
                />
                <textarea
                  value={cTopics}
                  onChange={(e) => setCTopics(e.target.value)}
                  placeholder={"Topics/chapters — one per line\nPlant cells\nPhotosynthesis"}
                  rows={3}
                  className={`${inputCls} resize-none`}
                  aria-label="Topics, one per line"
                />
                <button
                  type="button"
                  onClick={() => addCustom(false)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-nova px-3 py-2.5 text-sm font-semibold text-nova-foreground"
                >
                  <Plus className="h-4 w-4" /> Add to My Lessons
                </button>
                <p className="text-[11px] text-muted-foreground">
                  Saved to your profile — available on any device signed in as you.
                </p>
              </div>
            </div>

            <div className="glass rounded-2xl p-4">
              <h3 className="font-display text-sm font-bold">Learning history</h3>
              {history.length ? (
                <ul className="mt-2 space-y-1.5">
                  {history.map((h) => (
                    <li key={h.lesson.id}>
                      <button
                        type="button"
                        onClick={() => openLesson(h.lesson)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition hover:bg-muted/60"
                      >
                        <span className="text-xl">{h.lesson.emoji}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{h.lesson.title}</span>
                          <span className="block text-xs text-muted-foreground">
                            {new Date(h.ts).toLocaleDateString()} • section {h.sceneIdx + 1}/
                            {h.lesson.scenes.length}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">
                  Lessons you open will appear here.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-6">
            <section>
              <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                <GraduationCap className="h-5 w-5 text-nova" /> My school subjects
              </h2>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {matchingSubjects.map((s) => {
                  const grade = s.grade_id ? gradeById.get(s.grade_id) : undefined;
                  const chCount = chaptersBySubject[s.id]?.length;
                  return (
                    <div key={s.id} className="glass flex items-center gap-3 rounded-2xl p-3.5">
                      <span className="text-3xl">{s.emoji || "📚"}</span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-1 font-semibold">
                          {s.name}
                          {s.is_custom && (
                            <span className="ml-2 rounded bg-nova/15 px-1.5 py-0.5 text-[10px] font-bold text-nova">
                              CUSTOM
                            </span>
                          )}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {[
                            grade?.grade_level ? `Class ${grade.grade_level}` : null,
                            schoolById.get(s.school_id)?.name,
                            chCount ? `${chCount} chapters` : null,
                          ]
                            .filter(Boolean)
                            .join(" • ") || "School subject"}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSchoolSubjectId(s.id);
                          openLesson(schoolSubjectToLesson(s));
                        }}
                        className="rounded-lg bg-gradient-nova px-3 py-2 text-xs font-bold text-nova-foreground"
                      >
                        Learn
                      </button>
                    </div>
                  );
                })}
              </div>
              {!(schoolData?.subjects ?? []).length && (
                <p className="mt-2 text-sm text-muted-foreground">
                  No school subjects yet.{" "}
                  <Link to="/school/subjects" className="font-medium text-nova underline">
                    Add subjects in School Subjects
                  </Link>{" "}
                  and they will appear here with their chapters.
                </p>
              )}
            </section>

            <section>
              <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                <BookOpen className="h-5 w-5 text-nova" /> Courses
              </h2>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {matchingCourses.slice(0, 12).map((c) => (
                  <div key={c.id} className="glass flex items-center gap-3 rounded-2xl p-3.5">
                    <span className="text-3xl">{c.emoji || "🎓"}</span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-1 font-semibold">{c.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[c.category, c.level, c.duration_hours ? `${c.duration_hours}h` : null]
                          .filter(Boolean)
                          .join(" • ")}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => openLesson(courseToLesson(c))}
                      className="rounded-lg bg-gradient-nova px-3 py-2 text-xs font-bold text-nova-foreground"
                    >
                      Learn
                    </button>
                  </div>
                ))}
              </div>
              {!matchingCourses.length && (
                <p className="mt-2 text-sm text-muted-foreground">No courses match your search.</p>
              )}
            </section>

            <section>
              <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                <Bookmark className="h-5 w-5 text-nova" /> My custom subjects &amp; topics
              </h2>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {matchingCustom.map((item) => (
                  <div key={item.id} className="glass flex items-center gap-3 rounded-2xl p-3.5">
                    <span className="text-3xl">{item.emoji || CUSTOM_EMOJI[item.kind]}</span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-1 font-semibold">{item.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {CUSTOM_KIND_LABEL[item.kind]}
                        {item.category ? ` • ${item.category}` : ""}
                        {item.topics.length ? ` • ${item.topics.length} topics` : ""}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => openLesson(customToLesson(item))}
                      className="rounded-lg bg-gradient-nova px-3 py-2 text-xs font-bold text-nova-foreground"
                    >
                      Learn
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCustom(item.id)}
                      aria-label={`Delete ${item.name}`}
                      title="Delete"
                      className="rounded-lg p-2 text-muted-foreground transition hover:bg-muted hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
              {!customItems.length && (
                <p className="mt-2 text-sm text-muted-foreground">
                  Nothing custom yet — add your first subject, course or topic on the left.
                </p>
              )}
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
