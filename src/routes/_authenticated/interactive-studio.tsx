import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Circle,
  Download,
  Eraser,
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
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/interactive-studio")({
  component: InteractiveStudioPage,
  head: () => ({
    meta: [
      { title: "Interactive Learning Studio — EduNova AI" },
      {
        name: "description",
        content: "Interactive lessons, simulations, whiteboard and activities.",
      },
      { property: "og:title", content: "Interactive Learning Studio — EduNova AI" },
      {
        property: "og:description",
        content: "Experiment, explore and practise with interactive activities and a digital whiteboard.",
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
const uid = () => Math.random().toString(36).slice(2, 10);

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

function InteractiveStudioPage() {
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState("#0F172A");
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [zoom, setZoom] = useState(1);
  const [title, setTitle] = useState("Untitled Board");
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [search, setSearch] = useState("");
  const [selectedActivity, setSelectedActivity] = useState<ActivityItem>(ACTIVITIES[0]);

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

  const activities = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ACTIVITIES;
    return ACTIVITIES.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.subject.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q),
    );
  }, [search]);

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

  // Size the canvas to its container and redraw on resize / zoom / shape changes.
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
  }

  function addActivityTitle() {
    setTitle(selectedActivity.title);
    setShapes((prev) => [
      ...prev,
      { id: uid(), type: "text", color: "#0F172A", x: 32, y: 56, text: `${selectedActivity.emoji} ${selectedActivity.title}`, size: 26 },
      { id: uid(), type: "text", color: "#475569", x: 32, y: 86, text: selectedActivity.description, size: 15 },
    ]);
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

  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 py-6 sm:px-6 lg:h-[calc(100vh-4rem)] lg:flex-row">
      {/* Sidebar with activities */}
      <aside className="glass flex w-full shrink-0 flex-col overflow-hidden rounded-2xl lg:w-72">
        <div className="border-b border-border/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-display text-lg font-bold">Interactive Learning Studio</h1>
            <button
              onClick={newBoard}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-gradient-nova px-2.5 py-1.5 text-xs font-medium text-nova-foreground shadow-card"
            >
              <Plus className="h-3.5 w-3.5" /> New
            </button>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Pick an activity, put it on the board, then explore with the whiteboard tools.
          </p>
        </div>
        <div className="p-3 pb-0">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search activities..."
              className="w-full rounded-xl border border-border bg-card py-2 pl-9 pr-3 text-sm outline-none focus:border-nova"
            />
          </div>
        </div>
        <div className="max-h-64 flex-1 space-y-1 overflow-y-auto p-2 lg:max-h-none">
          {activities.map((activity) => (
            <button
              key={activity.id}
              onClick={() => setSelectedActivity(activity)}
              className={`w-full rounded-xl border p-3 text-left transition ${
                selectedActivity.id === activity.id ? "border-nova bg-nova/20" : "border-transparent hover:bg-muted/50"
              }`}
            >
              <div className="flex items-start gap-3">
                <span className="text-2xl">{activity.emoji}</span>
                <div className="min-w-0">
                  <div className="line-clamp-1 font-medium">{activity.title}</div>
                  <div className="line-clamp-1 text-xs text-muted-foreground">
                    {activity.subject} · {activity.type}
                  </div>
                </div>
              </div>
            </button>
          ))}
          {!activities.length && (
            <p className="p-3 text-sm text-muted-foreground">No activities match “{search}”.</p>
          )}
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
          <Sparkles className="h-4 w-4 text-nova" />
          <span className="font-medium">
            {selectedActivity.emoji} {selectedActivity.title}
          </span>
          <span className="hidden text-muted-foreground md:inline">— {selectedActivity.description}</span>
          <button
            onClick={addActivityTitle}
            className="ml-auto inline-flex items-center gap-1 rounded-lg bg-gradient-nova px-2.5 py-1.5 text-xs font-medium text-nova-foreground"
          >
            <Plus className="h-3.5 w-3.5" /> Add to board
          </button>
        </div>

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
                Blank board — draw with the pen, add shapes or text, or use “Add to board” to start an activity.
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
