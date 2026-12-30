import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  BookOpen,
  Circle,
  Download,
  Eraser,
  ExternalLink,
  GraduationCap,
  Layers,
  Minus,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
  PlayCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/interactive-studio")({
  component: InteractiveStudioPage,
  head: () => ({
    meta: [
      { title: "Interactive Learning Studio — EduNova AI" },
      {
        name: "description",
        content: "Interactive lessons, simulations, whiteboard and activities for school subjects, courses and your own topics.",
      },
      { property: "og:title", content: "Interactive Learning Studio — EduNova AI" },
      {
        property: "og:description",
        content: "Teach and explore school subjects, courses and custom topics with interactive activities and a digital whiteboard.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

type Tool = "pen" | "eraser" | "rect" | "ellipse" | "line" | "text";
type Pt = { x: number; y: number };
type Shape =
  | { id: string; type: "path"; color: string; width: number; erase?: boolean; points: Pt[] }
  | { id: string; type: "rect" | "ellipse"; color: string; width: number; x: number; y: number; w: number; h: number }
  | { id: string; type: "line"; color: string; width: number; x1: number; y1: number; x2: number; y2: number }
  | { id: string; type: "text"; color: string; x: number; y: number; text: string; size: number };

const COLORS = ["#0F172A", "#1E3A8A", "#2563EB", "#DC2626", "#059669", "#D97706", "#7C3AED", "#DB2777"];
const uid = () => Math.random().toString(36).slice(2, 12);
const CUSTOM_KEY = "edu-nova-studio-custom-items-v1";
const THEME_MODELS = {
  "practicetime": { primary: "#0F172A", secondary: "#1E3A8A", accent: "#3B82F6", card: "#F8F9FA" },
  "ahaboard":   { primary: "#0C4A6E", secondary: "#E0F2FE",    accent: "#0891B2", card: "#ECFDFF" },
};
const CURRENT_THEME = "practicetime";

interface ActivityItem {
  id: string;
  title: string;
  subject: string;
  emoji: string;
  description: string;
  type: "matching" | "labeling" | "ordering" | "fill-blank" | "categorize" | "sort" | "puzzle" | "exploration";
}

const ACTIVITIES: ActivityItem[] = [
  { id: "1", title: "Fraction Visualizer", subject: "Mathematics", emoji: "➗", description: "Draw fraction bars and shade parts to see the value.", type: "puzzle" },
  { id: "2", title: "Label the Cell", subject: "Science", emoji: "🔬", description: "Sketch a cell and label each organelle with the text tool.", type: "labeling" },
  { id: "3", title: "Match the Following", subject: "Science", emoji: "🔗", description: "Draw lines matching elements with their symbols.", type: "matching" },
  { id: "4", title: "Algebra Balance", subject: "Mathematics", emoji: "⚖️", description: "Solve equations by balancing both sides on the board.", type: "puzzle" },
  { id: "5", title: "Solar System Explorer", subject: "Science", emoji: "🪐", description: "Draw the planets in order and note their properties.", type: "exploration" },
  { id: "6", title: "Chemical Equation Balancer", subject: "Science", emoji: "⚗️", description: "Balance chemical equations interactively, step by step.", type: "puzzle" },
  { id: "7", title: "Timeline Builder", subject: "Social Studies", emoji: "📜", description: "Create a historical timeline with dated events.", type: "ordering" },
  { id: "8", title: "Sentence Constructor", subject: "Languages", emoji: "📝", description: "Build sentences from word tiles using the text tool.", type: "fill-blank" },
];

/* ------------------------------------------------------- lesson sources */

type LessonKind = "activity" | "school" | "course" | "custom";

interface LessonSource {
  kind: LessonKind;
  key: string;
  title: string;
  subtitle: string;
  emoji: string;
  topics: string[];
  detail?: string | null;
  href?: string;
  hrefLabel?: string;
  courseSlug?: string;
  subjectId?: string;
}

const activityToLesson = (a: ActivityItem): LessonSource => ({
  kind: "activity",
  key: `activity-${a.id}`,
  title: a.title,
  subtitle: `${a.subject} · ${a.type} — ${a.description}`,
  emoji: a.emoji,
  topics: [],
  detail: a.description,
});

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
const CUSTOM_KIND_LABEL: Record<CustomKind, string> = { subject: "Subject", course: "Course", topic: "Topic" };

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
    ctx.ellipse(s.x + s.w / 2, s.y + s.h / 2, Math.abs(s.w / 2), Math.abs(s.h / 2), 0, 0, Math.PI * 2);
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

/* ------------------------------------------------------------------ page */

function InteractiveStudioPage() {
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState("#0F172A");
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [zoom, setZoom] = useState(1);
  const [title, setTitle] = useState("Untitled Board");
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [search, setSearch] = useState("");
  const [lesson, setLesson] = useState<LessonSource>(() => activityToLesson(ACTIVITIES[0]));
  const [topic, setTopic] = useState<string | null>(null);
  const [schoolSubjectId, setSchoolSubjectId] = useState<string | null>(null);
  const [learningMode, setLearningMode] = useState<"guided" | "explore" | "challenge">("guided");
  const [lessonPath, setLessonPath] = useState<string[]>([]);
  const [currentSection, setCurrentSection] = useState(0);
  const [showLessonPlayer, setShowLessonPlayer] = useState(false);

  // Custom subjects / courses / topics (synced to Supabase profile)
  const [customItems, setCustomItems] = useState<CustomItem[]>([]);
  const [cKind, setCKind] = useState<CustomKind>("subject");
  const [cName, setCName] = useState("");
  const [cCategory, setCCategory] = useState("");
  const [cTopics, setCTopics] = useState("");
  const [cEmoji, setCEmoji] = useState("");
  const [busyCustom, setBusyCustom] = useState(false);

  // Fetch custom items from user's Supabase profile on mount
  const { data: profileData, isLoading: profileLoading } = useQuery({
    queryKey: ["studio-profile-custom"],
    queryFn: async () => {
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData.user?.id;
      if (!userId) return [];
      let profile: any = null;
      try {
        const { data: pdata } = await supabase.from("profiles").select("custom_items").eq("id", userId).maybeSingle();
        profile = pdata;
      } catch { /* ignored */ }
      if (!profile?.custom_items) return [];
      // profile.custom_items is JSONB array; normalize to CustomItem[]
      return (profile.custom_items as any[])?.map((c: any) => ({
        id: c.id || uid(),
        kind: c.kind || "subject",
        name: c.name || "",
        category: c.category || "",
        topics: c.topics || [],
        emoji: c.emoji || CUSTOM_EMOJI[(c.kind as CustomKind) || "subject"],
      })) ?? [];
    },
    enabled: true,
  });

  /* School subjects from the user's schools */
  const { data: schoolData } = useQuery({
    queryKey: ["studio-school-subjects"],
    queryFn: async () => {
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData.user?.id;
      if (!userId) return { schools: [] as SchoolRow[], grades: [] as GradeRow[], subjects: [] as SchoolSubjectRow[] };
      const { data: mem } = await supabase.from("school_members").select("school_id").eq("user_id", userId);
      const schoolIds = (mem ?? []).map((m) => m.school_id as string);
      if (!schoolIds.length) return { schools: [] as SchoolRow[], grades: [] as GradeRow[], subjects: [] as SchoolSubjectRow[] };
      const [schoolsRes, gradesRes, subjectsRes] = await Promise.all([
        supabase.from("schools").select("id, name, board").in("id", schoolIds),
        supabase.from("school_grades").select("id, grade_level, stream").in("school_id", schoolIds),
        supabase.from("subjects").select("id, school_id, grade_id, name, emoji, book_url, is_custom").in("school_id", schoolIds).order("sort_order"),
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
      const { data } = await supabase.from("chapters").select("id, chapter_number, title, summary").eq("subject_id", schoolSubjectId!).order("chapter_number");
      return (data ?? []) as ChapterRow[];
    },
  });

  /* Courses catalogue */
  const { data: courses } = useQuery({
    queryKey: ["studio-courses"],
    queryFn: async () => {
      const { data } = await supabase.from("courses").select("*").is("deleted_at", null).order("sort_order").limit(60);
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

  // When chapters for the selected school subject arrive, use them as topics.
  useEffect(() => {
    if (!schoolSubjectId || !chapters) return;
    setLesson((prev) =>
      prev.kind === "school" && prev.subjectId === schoolSubjectId
        ? { ...prev, topics: chapters.map((c) => c.title).filter((t): t is string => Boolean(t)) }
        : prev,
    );
  }, [chapters, schoolSubjectId]);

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

  const q = search.trim().toLowerCase();
  const matches = (s: string) => !q || s.toLowerCase().includes(q);

  const filteredActivities = useMemo(
    () => ACTIVITIES.filter((a) => matches(`${a.title} ${a.subject} ${a.description}`)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [search],
  );
  const filteredSubjects = (schoolData?.subjects ?? []).filter((s) => matches(s.name));
  const filteredCourses = (courses ?? []).filter((c) => matches(`${c.title} ${c.category ?? ""} ${c.description ?? ""}`));
  const filteredCustom = customItems.filter((c) => matches(`${c.name} ${c.category} ${c.topics.join(" ")}`));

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
    if (!canvas || !wrap) return;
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
  }, []);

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

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const p = getPos(e);
    if (tool === "text") {
      const text = window.prompt("Text to add:");
      if (text?.trim()) {
        setShapes((prev) => [...prev, { id: uid(), type: "text", color, x: p.x, y: p.y, text: text.trim(), size: Math.max(14, strokeWidth * 6) }]);
      }
      return;
    }
    drawingRef.current = true;
    (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
    if (tool === "pen" || tool === "eraser") {
      currentRef.current = { id: uid(), type: "path", color, width: tool === "eraser" ? strokeWidth * 4 : strokeWidth, erase: tool === "eraser", points: [p] };
    } else if (tool === "rect" || tool === "ellipse") {
      currentRef.current = { id: uid(), type: tool, color, width: strokeWidth, x: p.x, y: p.y, w: 0, h: 0 };
    } else {
      currentRef.current = { id: uid(), type: "line", color, width: strokeWidth, x1: p.x, y1: p.y, x2: p.x, y2: p.y };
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

  function newBoard() {
    setTitle("Untitled Board");
    setShapes([]);
    currentRef.current = null;
    setTopic(null);
  }

  /* ---------------------------------------------------------- lessons */

  function addBoardLines(lines: { text: string; size: number; color: string }[]) {
    let y = 56;
    const next: Shape[] = [];
    for (const l of lines) {
      next.push({ id: uid(), type: "text", color: l.color, x: 32, y, text: l.text, size: l.size });
      y += l.size + 10;
    }
    setShapes((prev) => [...prev, ...next]);
  }

  function writeLessonToBoard(l: LessonSource, activeTopic?: string | null, detailOverride?: string | null) {
    setTitle(l.title);
    const lines: { text: string; size: number; color: string }[] = [
      { text: `${l.emoji} ${l.title}`, size: 26, color: "#0F172A" },
      { text: l.subtitle, size: 14, color: "#475569" },
    ];
    if (activeTopic) lines.push({ text: `Topic: ${activeTopic}`, size: 18, color: "#1E3A8A" });
    const detail = detailOverride ?? l.detail;
    if (detail) for (const w of wrapText(detail)) lines.push({ text: w, size: 13, color: "#64748B" });
    lines.push({ text: "Use the pen, shapes and text tools to explore this lesson.", size: 13, color: "#94A3B8" });
    addBoardLines(lines);
  }

  function selectLesson(l: LessonSource) {
    setLesson(l);
    setTopic(null);
    if (l.kind !== "school") setSchoolSubjectId(null);
  }

  function pickTopic(t: string) {
    setTopic(t);
    let detail: string | null | undefined;
    if (lesson.kind === "school" && chapters) {
      detail = chapters.find((c) => c.title === t)?.summary ?? null;
      setLesson((prev) => ({ ...prev, detail }));
    }
    writeLessonToBoard(lesson, t, detail);
  }

  function selectSchoolSubject(s: SchoolSubjectRow) {
    const grade = s.grade_id ? gradeById.get(s.grade_id) : undefined;
    const school = schoolById.get(s.school_id);
    const subtitle = [
      grade?.grade_level ? `Class ${grade.grade_level}` : null,
      grade?.stream,
      school?.name,
      school?.board,
      s.is_custom ? "Custom subject" : null,
    ]
      .filter(Boolean)
      .join(" · ");
    setSchoolSubjectId(s.id);
    const l: LessonSource = {
      kind: "school",
      key: `school-${s.id}`,
      title: s.name,
      subtitle: subtitle || "School subject",
      emoji: s.emoji || "📚",
      topics: [],
      subjectId: s.id,
      href: s.book_url || undefined,
      hrefLabel: s.book_url ? "Open textbook" : undefined,
    };
    selectLesson(l);
    writeLessonToBoard(l);
  }

  function selectCourse(c: CourseRow) {
    const l: LessonSource = {
      kind: "course",
      key: `course-${c.id}`,
      title: c.title,
      subtitle: [c.category, c.level, c.duration_hours ? `${c.duration_hours}h` : null].filter(Boolean).join(" · ") || "Course",
      emoji: c.emoji || "🎓",
      topics: [],
      detail: c.description,
      courseSlug: c.slug,
    };
    selectLesson(l);
    writeLessonToBoard(l);
  }

  function selectCustom(item: CustomItem) {
    const l: LessonSource = {
      kind: "custom",
      key: `custom-${item.id}`,
      title: item.name,
      subtitle: `${CUSTOM_KIND_LABEL[item.kind]}${item.category ? ` · ${item.category}` : ""}`,
      emoji: item.emoji || CUSTOM_EMOJI[item.kind],
      topics: item.topics,
    };
    selectLesson(l);
    writeLessonToBoard(l);
  }

  async function saveCustomItemsToProfile() {
    const { data: userData } = await supabase.auth.getUser();
    const userId = userData.user?.id;
    if (!userId) return;
    const payload = customItems.map((c) => ({
      id: c.id,
      kind: c.kind,
      name: c.name,
      category: c.category,
      topics: c.topics,
      emoji: c.emoji,
    }));
    await (supabase.from("profiles") as any)
      .update({ custom_items: payload })
      .eq("id", userId);
  }

  function addCustom() {
    const name = cName.trim();
    if (!name) {
      toast.error("Give your subject, course or topic a name first.");
      return;
    }
    const topics = cTopics.split(/[\n,]+/).map((t) => t.trim()).filter(Boolean);
    const item: CustomItem = {
      id: uid(),
      kind: cKind,
      name,
      category: cCategory.trim(),
      topics,
      emoji: cEmoji.trim() || CUSTOM_EMOJI[cKind],
    };
    setCustomItems((prev) => [item, ...prev]);
    saveCustomItemsToProfile().then(() => {
      toast.success(`Added “${name}” to your Studio`);
    });
    setCName("");
    setCCategory("");
    setCTopics("");
    setCEmoji("");
    selectCustom(item);
  }

  function deleteCustom(id: string) {
    setCustomItems((prev) => prev.filter((c) => c.id !== id));
    saveCustomItemsToProfile().then(() => {
      if (lesson.key === `custom-${id}`) selectLesson(activityToLesson(ACTIVITIES[0]));
    });
  }

  function download() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "board"}.png`;
    a.click();
  }

  const toolBtn = (active: boolean) =>
    `inline-flex h-9 w-9 items-center justify-center rounded-lg transition ${
      active ? "bg-gradient-nova text-nova-foreground shadow-card" : "hover:bg-muted"
    }`;

  const itemBtn = (active: boolean) =>
    `w-full rounded-xl border p-3 text-left transition ${
      active ? "border-nova bg-nova/20" : "border-transparent hover:bg-muted/50"
    }`;

  const sectionTitle = (Icon: LucideIcon, label: string) => (
    <h2 className="flex items-center gap-2 px-1 pt-4 text-xs font-bold uppercase tracking-wide text-muted-foreground">
      <Icon className="h-4 w-4 text-nova" /> {label}
    </h2>
  );

  const inputCls =
    "w-full rounded-xl border border-border bg-card px-3 py-2 text-sm outline-none focus:border-nova";

  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 py-6 sm:px-6 lg:h-[calc(100vh-4rem)] lg:flex-row">
      {/* Sidebar: activities, school subjects, courses, custom */}
      <aside className="glass border-r border-border/60 flex w-full shrink-0 flex-col overflow-hidden rounded-2xl lg:w-80 bg-nova/5">
        <div className="border-b border-border/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-display text-lg font-bold">Interactive Studio</h1>
            <button
              onClick={newBoard}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-nova/10 px-2.5 py-1.5 text-xs font-medium text-nova-foreground"
              aria-label="New board"
            >
              <Plus className="h-3.5 w-3.5" /> New
            </button>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Select a lesson source on the left, then add items to the board on the right.
          </p>
          <nav className="mt-3 space-y-1">
            <button onClick={() => setLesson(activityToLesson(ACTIVITIES[0]))} className={itemBtn(lesson.key.startsWith("activity"))}>
              <Sparkles className="h-3.5 w-3.5" /> Activities
            </button>
            <button onClick={() => setLesson({ ...activityToLesson(ACTIVITIES[0]), kind: "school" })} className={itemBtn(lesson.kind === "school")}>
              <GraduationCap className="h-3.5 w-3.5" /> School Subjects
            </button>
            <button onClick={() => setLesson({ ...activityToLesson(ACTIVITIES[0]), kind: "course" })} className={itemBtn(lesson.kind === "course")}>
              <BookOpen className="h-3.5 w-3.5" /> Courses
            </button>
            <button onClick={() => setLesson({ ...activityToLesson(ACTIVITIES[0]), kind: "custom" })} className={itemBtn(lesson.kind === "custom")}>
              <Type className="h-3.5 w-3.5" /> My Lessons
            </button>
            <button onClick={() => setShowLessonPlayer(true)} className={itemBtn(true)}>
              <PlayCircle className="h-3.5 w-3.5" /> Lesson Player
            </button>
          </nav>
          {showLessonPlayer && (
            <div className="mt-4 glass rounded-2xl border border-nova/10 bg-nova/5 p-4 max-w-md">
              <h2 className="font-display text-lg font-bold mb-3">Lesson Player</h2>
              <p className="text-xs text-muted-foreground mb-3">
                Select a lesson source to begin guided learning.
              </p>
              <div className="space-y-3">
                <button onClick={() => setLesson(activityToLesson(ACTIVITIES[0]))} className="w-full rounded-xl border border-nova/10 px-3 py-2 text-sm font-medium text-nova-foreground">
                  <Sparkles className="mr-2 h-4 w-4" /> Start with Fraction Visualizer
                </button>
                <button onClick={() => setLesson({ ...activityToLesson(ACTIVITIES[0]), kind: "school" })} className="w-full rounded-xl border border-nova/10 px-3 py-2 text-sm font-medium text-nova-foreground">
                  <GraduationCap className="mr-2 h-4 w-4" /> School Subject Lesson
                </button>
                <button onClick={() => setLesson({ ...activityToLesson(ACTIVITIES[0]), kind: "course" })} className="w-full rounded-xl border border-nova/10 px-3 py-2 text-sm font-medium text-nova-foreground">
                  <BookOpen className="mr-2 h-4 w-4" /> Course Module
                </button>
                <button onClick={() => setLesson({ ...activityToLesson(ACTIVITIES[0]), kind: "custom" })} className="w-full rounded-xl border border-nova/10 px-3 py-2 text-sm font-medium text-nova-foreground">
                  <Type className="mr-2 h-4 w-4" /> Custom Lesson
                </button>
              </div>
            </div>
          )}
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search activities, subjects, courses…"
              className="w-full rounded-xl border border-border bg-nova/20 py-2 pl-9 pr-3 text-sm outline-none focus:border-nova"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {sectionTitle(Sparkles, "Activities")}
          <div className="mt-2 space-y-1">
            {filteredActivities.map((a) => (
              <button key={a.id} onClick={() => selectLesson(activityToLesson(a))} className={itemBtn(lesson.key === `activity-${a.id}`)}>
                <div className="flex items-start gap-3">
                  <span className="text-2xl">{a.emoji}</span>
                  <div className="min-w-0">
                    <div className="line-clamp-1 font-medium">{a.title}</div>
                    <div className="line-clamp-1 text-xs text-muted-foreground">{a.subject} · {a.type}</div>
                  </div>
                </div>
              </button>
            ))}
            {!filteredActivities.length && <p className="text-xs text-muted-foreground">No activities match your search.</p>}
          </div>

          {sectionTitle(GraduationCap, "My school subjects")}
          <div className="mt-2 space-y-1">
            {filteredSubjects.map((s) => {
              const grade = s.grade_id ? gradeById.get(s.grade_id) : undefined;
              return (
                <button key={s.id} onClick={() => selectSchoolSubject(s)} className={itemBtn(lesson.key === `school-${s.id}`)}>
                  <div className="flex items-start gap-3">
                    <span className="text-2xl">{s.emoji || "📚"}</span>
                    <div className="min-w-0">
                      <div className="line-clamp-1 font-medium">
                        {s.name}
                        {s.is_custom && <span className="ml-2 rounded bg-nova/10 px-1.5 py-0.5 text-[10px] font-semibold text-nova">Custom</span>}
                      </div>
                      <div className="line-clamp-1 text-xs text-muted-foreground">
                        {[grade?.grade_level ? `Class ${grade.grade_level}` : null, schoolById.get(s.school_id)?.name]
                          .filter(Boolean)
                          .join(" · ") || "School subject"}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
            {(schoolData?.subjects ?? []).length === 0 && (
              <p className="text-xs text-muted-foreground">No school subjects yet.{" "}
                <Link to="/school/subjects" className="text-nova underline">Add subjects</Link>{" "}
                and they will appear here with their chapters.
              </p>
            )}
            {(schoolData?.subjects ?? []).length > 0 && !filteredSubjects.length && (
              <p className="text-xs text-muted-foreground">No subjects match your search.</p>
            )}
          </div>

          {sectionTitle(BookOpen, "Courses")}
          <div className="mt-2 space-y-1">
            {filteredCourses.map((c) => (
              <button key={c.id} onClick={() => selectCourse(c)} className={itemBtn(lesson.key === `course-${c.id}`)}>
                <div className="flex items-start gap-3">
                  <span className="text-2xl">{c.emoji || "🎓"}</span>
                  <div className="min-w-0">
                    <div className="line-clamp-1 font-medium">{c.title}</div>
                    <div className="line-clamp-1 text-xs text-muted-foreground">
                      {[c.category, c.level, c.duration_hours ? `${c.duration_hours}h` : null].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                </div>
              </button>
            ))}
            {!filteredCourses.length && <p className="text-xs text-muted-foreground">No courses match your search.</p>}
          </div>

          {sectionTitle(Layers, "My custom subjects & topics")}
          <div className="mt-2 rounded-xl border border-nova/10 bg-nova/5 p-3">
            <div className="flex gap-2">
              <select value={cKind} onChange={(e) => setCKind(e.target.value as CustomKind)} className={`${inputCls} w-28 shrink-0`} aria-label="Type">
                <option value="subject">Subject</option>
                <option value="course">Course</option>
                <option value="topic">Topic</option>
              </select>
              <input value={cEmoji} onChange={(e) => setCEmoji(e.target.value)} placeholder="🎨" maxLength={4} className={inputCls} aria-label="Emoji (optional)" />
            </div>
            <input value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Name" className={inputCls} />
            <input value={cCategory} onChange={(e) => setCCategory(e.target.value)} placeholder="Category (optional)" className={inputCls} />
            <textarea
              value={cTopics}
              onChange={(e) => setCTopics(e.target.value)}
              placeholder="Topics — one per line"
              rows={3}
              className={`${inputCls} resize-none`}
            />
            <button onClick={addCustom} className="mt-2 w-full rounded-xl border border-nova/10 bg-nova/20 px-3 py-2 text-sm font-medium text-nova-foreground">
              <Plus className="h-4 w-4" /> Add to my Studio
            </button>
            <p className="text-[10px] text-muted-foreground">Saved to your profile. Custom items open as a lesson board.</p>
          </div>
          <div className="mt-2 space-y-1 pb-2">
            {filteredCustom.map((item) => (
              <div key={item.id} className={`flex items-center gap-1 rounded-xl border ${lesson.key === `custom-${item.id}` ? "border-nova/20 bg-nova/5" : "border-transparent"}`}>
                <button onClick={() => selectCustom(item)} className="flex min-w-0 flex-1 items-start gap-2 p-2 text-left">
                  <span className="text-2xl">{item.emoji || CUSTOM_EMOJI[item.kind]}</span>
                  <span className="min-w-0">
                    <span className="line-clamp-1 font-medium">{item.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {CUSTOM_KIND_LABEL[item.kind]}{item.category ? ` · ${item.category}` : ""}{item.topics.length ? ` · ${item.topics.length} topics` : ""}
                    </span>
                  </span>
                </button>
                <button onClick={() => deleteCustom(item.id)} aria-label={`Delete ${item.name}`} title="Delete" className="mr-1 rounded-lg p-1 text-muted-foreground hover:bg-muted/5 hover:text-destructive">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {!customItems.length && <p className="text-xs text-muted-foreground">Nothing custom yet — add your first subject, course or topic above.</p>}
          </div>
        </div>
      </aside>

      {/* Board area */}
      <section className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white shadow-elevated">
        <div className="flex flex-wrap items-center gap-2 border-b border-border/60 bg-white/80 px-3 py-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Untitled interactive board"
            className="min-w-40 flex-1 bg-transparent px-2 font-display text-lg font-semibold text-slate-900 outline-none"
          />
          {TOOLS.map(({ id, label, Icon }) => (
            <button key={id} onClick={() => setTool(id)} title={label} aria-label={label} className={toolBtn(tool === id)}>
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-border/60 bg-slate-50 px-3 py-2 text-sm text-slate-700">
          <Sparkles className="h-4 w-4 shrink-0 text-nova" />
          <span className="font-medium">
            {lesson.emoji} {lesson.title}
          </span>
          <span className="hidden max-w-md truncate text-muted-foreground md:inline">— {lesson.subtitle}</span>
          <span className="ml-auto flex items-center gap-2">
            {lesson.courseSlug && (
              <Link
                to="/courses/$slug"
                params={{ slug: lesson.courseSlug }}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-nova"
              >
                Open course <ExternalLink className="h-3 w-3" />
              </Link>
            )}
            {lesson.href && (
              <a
                href={lesson.href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-nova"
              >
                {lesson.hrefLabel || "Open textbook"} <ExternalLink className="h-3 w-3" />
              </a>
            )}
            <button
              onClick={() => writeLessonToBoard(lesson, topic)}
              className="inline-flex items-center gap-1 rounded-lg bg-gradient-nova px-2.5 py-1.5 text-xs font-medium text-nova-foreground"
            >
              <Plus className="h-3.5 w-3.5" /> Add to board
            </button>
          </span>
        </div>

        {lesson.topics.length > 0 && (
          <div className="flex gap-2 overflow-x-auto border-b border-border/60 bg-white px-3 py-2">
            {lesson.topics.map((t) => (
              <button
                key={t}
                onClick={() => pickTopic(t)}
                className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  topic === t ? "border-nova bg-nova/20 text-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        )}
        {lesson.kind === "school" && schoolSubjectId && !lesson.topics.length && (
          <div className="border-b border-border/60 bg-white px-3 py-2 text-xs text-muted-foreground">
            Loading chapters for this subject — or none added yet in School Subjects.
          </div>
        )}

        <div ref={wrapRef} className="relative min-h-[420px] flex-1 lg:min-h-0">
          <canvas
            ref={canvasRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onWheel={onWheel}
            className="h-full w-full touch-none"
            style={{ cursor: tool === "eraser" ? "cell" : tool === "text" ? "text" : "crosshair" }}
          />
          {!shapes.length && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <p className="px-6 text-center text-sm text-slate-400">
                Blank board — pick a lesson on the left and press “Add to board”, or start drawing.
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
            <input type="range" min={1} max={16} value={strokeWidth} onChange={(e) => setStrokeWidth(+e.target.value)} className="w-28" />
          </label>
          <div className="ml-auto flex items-center gap-1">
            <button onClick={() => setZoom((z) => Math.max(0.25, +(z - 0.25).toFixed(2)))} title="Zoom out" aria-label="Zoom out" className={toolBtn(false)}>
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="w-12 text-center text-xs text-muted-foreground">{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))} title="Zoom in" aria-label="Zoom in" className={toolBtn(false)}>
              <ZoomIn className="h-4 w-4" />
            </button>
            <button onClick={() => setShapes((prev) => prev.slice(0, -1))} title="Undo last" aria-label="Undo last" className={toolBtn(false)}>
              <Undo2 className="h-4 w-4" />
            </button>
            <button onClick={() => setShapes([])} title="Clear board" aria-label="Clear board" className={toolBtn(false)}>
              <Trash2 className="h-4 w-4" />
            </button>
            <button onClick={download} title="Download PNG" aria-label="Download PNG" className={toolBtn(false)}>
              <Download className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
