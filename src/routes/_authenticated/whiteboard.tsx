import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus, Search, Trash2, Save, Download, Undo2, Redo2, Hand,
  MousePointer2, Pencil, Eraser, Square, Circle, Minus, Type, Loader2, Palette,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/whiteboard")({
  head: () => ({
    meta: [
      { property: "og:title", content: "Infinite Whiteboard — EduNova AI" },
      { property: "og:description", content: "Draw, brainstorm, and save your study diagrams." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Infinite Whiteboard — EduNova AI" },
      { name: "description", content: "Draw, brainstorm, and diagram on an infinite canvas." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: WhiteboardPage,
});

// ---------- Types ----------
type Tool = "select" | "pan" | "pen" | "eraser" | "rect" | "ellipse" | "line" | "text";
type Pt = { x: number; y: number };
type Shape =
  | { id: string; type: "path"; color: string; width: number; points: Pt[] }
  | { id: string; type: "rect" | "ellipse"; color: string; width: number; x: number; y: number; w: number; h: number }
  | { id: string; type: "line"; color: string; width: number; x1: number; y1: number; x2: number; y2: number }
  | { id: string; type: "text"; color: string; x: number; y: number; text: string; size: number };

type Board = { id: string; title: string; data: { shapes: Shape[] }; updated_at: string; thumbnail: string | null };

const COLORS = ["#0F172A", "#1E3A8A", "#2563EB", "#DC2626", "#059669", "#D97706", "#7C3AED", "#DB2777"];
const uid = () => Math.random().toString(36).slice(2, 10);

function WhiteboardPage() {
  const qc = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [title, setTitle] = useState("Untitled Board");
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState("#0F172A");
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const drawing = useRef(false);
  const startPt = useRef<Pt | null>(null);
  const draftShape = useRef<Shape | null>(null);
  const history = useRef<Shape[][]>([[]]);
  const historyIdx = useRef(0);

  const { data: boards = [] } = useQuery({
    queryKey: ["whiteboards"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("whiteboards")
        .select("id,title,data,updated_at,thumbnail")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Board[];
    },
  });

  const filtered = useMemo(
    () => boards.filter((b) => b.title.toLowerCase().includes(search.toLowerCase())),
    [boards, search],
  );

  // Load board
  useEffect(() => {
    if (!activeId) return;
    const b = boards.find((x) => x.id === activeId);
    if (!b) return;
    setTitle(b.title);
    const s = (b.data?.shapes ?? []) as Shape[];
    setShapes(s);
    history.current = [s];
    historyIdx.current = 0;
    setPan({ x: 0, y: 0 });
    setZoom(1);
  }, [activeId, boards]);

  useEffect(() => {
    if (!activeId && boards.length) setActiveId(boards[0].id);
  }, [boards, activeId]);

  // Canvas rendering
  const draw = useCallback(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = cvs.getBoundingClientRect();
    if (cvs.width !== rect.width * dpr) {
      cvs.width = rect.width * dpr;
      cvs.height = rect.height * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    // Grid background
    ctx.save();
    const gridSize = 24 * zoom;
    const offsetX = ((pan.x % gridSize) + gridSize) % gridSize;
    const offsetY = ((pan.y % gridSize) + gridSize) % gridSize;
    ctx.strokeStyle = "rgba(15,23,42,0.06)";
    ctx.lineWidth = 1;
    for (let x = offsetX; x < rect.width; x += gridSize) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, rect.height); ctx.stroke();
    }
    for (let y = offsetY; y < rect.height; y += gridSize) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(rect.width, y); ctx.stroke();
    }
    ctx.restore();

    // Shapes
    ctx.save();
    ctx.translate(pan.x, pan.y);
    ctx.scale(zoom, zoom);
    const all = draftShape.current ? [...shapes, draftShape.current] : shapes;
    for (const s of all) drawShape(ctx, s);
    ctx.restore();
  }, [shapes, pan, zoom]);

  useEffect(() => { draw(); }, [draw]);
  useEffect(() => {
    const onResize = () => draw();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [draw]);

  const worldPoint = (e: React.PointerEvent): Pt => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: (e.clientX - rect.left - pan.x) / zoom, y: (e.clientY - rect.top - pan.y) / zoom };
  };

  const pushHistory = (next: Shape[]) => {
    history.current = history.current.slice(0, historyIdx.current + 1);
    history.current.push(next);
    historyIdx.current = history.current.length - 1;
  };

  const undo = () => {
    if (historyIdx.current === 0) return;
    historyIdx.current -= 1;
    setShapes(history.current[historyIdx.current]);
  };
  const redo = () => {
    if (historyIdx.current >= history.current.length - 1) return;
    historyIdx.current += 1;
    setShapes(history.current[historyIdx.current]);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const p = worldPoint(e);
    startPt.current = p;
    drawing.current = true;

    if (tool === "pan" || e.button === 1 || e.shiftKey) {
      startPt.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
      return;
    }
    if (tool === "pen") {
      draftShape.current = { id: uid(), type: "path", color, width: strokeWidth, points: [p] };
    } else if (tool === "eraser") {
      // erase on click
      const remaining = shapes.filter((s) => !hitTest(s, p, 8));
      if (remaining.length !== shapes.length) {
        setShapes(remaining);
        pushHistory(remaining);
      }
    } else if (tool === "rect" || tool === "ellipse") {
      draftShape.current = { id: uid(), type: tool, color, width: strokeWidth, x: p.x, y: p.y, w: 0, h: 0 };
    } else if (tool === "line") {
      draftShape.current = { id: uid(), type: "line", color, width: strokeWidth, x1: p.x, y1: p.y, x2: p.x, y2: p.y };
    } else if (tool === "text") {
      drawing.current = false;
      const txt = prompt("Text:");
      if (txt) {
        const next = [...shapes, { id: uid(), type: "text" as const, color, x: p.x, y: p.y, text: txt, size: 18 }];
        setShapes(next);
        pushHistory(next);
      }
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    if (tool === "pan" || e.shiftKey || e.buttons === 4) {
      if (!startPt.current) return;
      setPan({ x: e.clientX - startPt.current.x, y: e.clientY - startPt.current.y });
      return;
    }
    const p = worldPoint(e);
    const d = draftShape.current;
    if (!d || !startPt.current) return;
    if (d.type === "path") {
      d.points.push(p);
    } else if (d.type === "rect" || d.type === "ellipse") {
      d.x = Math.min(startPt.current.x, p.x);
      d.y = Math.min(startPt.current.y, p.y);
      d.w = Math.abs(p.x - startPt.current.x);
      d.h = Math.abs(p.y - startPt.current.y);
    } else if (d.type === "line") {
      d.x2 = p.x; d.y2 = p.y;
    } else if (tool === "eraser") {
      const remaining = shapes.filter((s) => !hitTest(s, p, 8));
      if (remaining.length !== shapes.length) setShapes(remaining);
    }
    draw();
  };

  const onPointerUp = () => {
    if (!drawing.current) return;
    drawing.current = false;
    startPt.current = null;
    const d = draftShape.current;
    draftShape.current = null;
    if (d) {
      const next = [...shapes, d];
      setShapes(next);
      pushHistory(next);
    } else if (tool === "eraser") {
      pushHistory(shapes);
    }
  };

  const onWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    const rect = canvasRef.current!.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const newZoom = Math.min(4, Math.max(0.25, zoom * factor));
    setPan({ x: cx - (cx - pan.x) * (newZoom / zoom), y: cy - (cy - pan.y) * (newZoom / zoom) });
    setZoom(newZoom);
  };

  // Save/create/delete
  const createBoard = async () => {
    const { data: user } = await supabase.auth.getUser();
    if (!user.user) return;
    const { data, error } = await supabase
      .from("whiteboards")
      .insert({ user_id: user.user.id, title: "Untitled Board", data: { shapes: [] } })
      .select().single();
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["whiteboards"] });
    setActiveId(data.id);
  };

  const saveBoard = async () => {
    if (!activeId) return;
    setSaving(true);
    const { error } = await supabase
      .from("whiteboards")
      .update({ title, data: { shapes } })
      .eq("id", activeId);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Saved");
    qc.invalidateQueries({ queryKey: ["whiteboards"] });
  };

  const deleteBoard = async () => {
    if (!activeId) return;
    if (!confirm("Delete this board?")) return;
    const { error } = await supabase.from("whiteboards").delete().eq("id", activeId);
    if (error) return toast.error(error.message);
    setActiveId(null);
    qc.invalidateQueries({ queryKey: ["whiteboards"] });
  };

  const exportPng = () => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    // Render at bounding box of shapes
    if (shapes.length === 0) return toast.error("Nothing to export");
    const bounds = shapesBounds(shapes);
    const pad = 40;
    const out = document.createElement("canvas");
    out.width = bounds.w + pad * 2;
    out.height = bounds.h + pad * 2;
    const ctx = out.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.translate(-bounds.x + pad, -bounds.y + pad);
    for (const s of shapes) drawShape(ctx, s);
    const link = document.createElement("a");
    link.download = `${title || "whiteboard"}.png`;
    link.href = out.toDataURL("image/png");
    link.click();
  };

  const clearAll = () => {
    if (!confirm("Clear the canvas?")) return;
    setShapes([]);
    pushHistory([]);
  };

  return (
    <main className="flex h-[calc(100vh-4rem)]">
      {/* Boards list */}
      <aside className="glass m-4 flex w-64 shrink-0 flex-col overflow-hidden rounded-2xl">
        <div className="border-b border-border/60 p-3">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-lg font-bold">Whiteboards</h1>
            <button onClick={createBoard} className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-nova text-nova-foreground shadow-card">
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-border bg-background/60 px-2">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" className="w-full bg-transparent py-2 text-sm outline-none" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">No boards yet.</div>
          ) : filtered.map((b) => (
            <button
              key={b.id}
              onClick={() => setActiveId(b.id)}
              className={`mb-1 block w-full rounded-xl border p-3 text-left transition ${
                activeId === b.id ? "border-primary/50 bg-primary/5 shadow-card" : "border-transparent hover:bg-muted/50"
              }`}
            >
              <div className="truncate text-sm font-medium">{b.title || "Untitled"}</div>
              <div className="text-[11px] text-muted-foreground">{new Date(b.updated_at).toLocaleDateString()}</div>
            </button>
          ))}
        </div>
      </aside>

      {/* Canvas */}
      <section className="mr-4 my-4 flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white shadow-elevated">
        {/* Top bar */}
        <div className="flex items-center gap-2 border-b border-border/60 bg-white/80 px-3 py-2 backdrop-blur">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Untitled board"
            className="flex-1 bg-transparent px-2 font-display text-lg font-semibold outline-none"
          />
          <button onClick={undo} title="Undo" className="rounded-lg p-2 hover:bg-muted"><Undo2 className="h-4 w-4" /></button>
          <button onClick={redo} title="Redo" className="rounded-lg p-2 hover:bg-muted"><Redo2 className="h-4 w-4" /></button>
          <button onClick={clearAll} title="Clear" className="rounded-lg p-2 text-destructive hover:bg-muted"><Trash2 className="h-4 w-4" /></button>
          <button onClick={exportPng} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-medium hover:bg-muted">
            <Download className="h-3.5 w-3.5" /> PNG
          </button>
          <button onClick={saveBoard} disabled={!activeId || saving} className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-nova px-3 py-1.5 text-xs font-medium text-nova-foreground shadow-card disabled:opacity-50">
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save
          </button>
          <button onClick={deleteBoard} disabled={!activeId} className="rounded-lg p-2 text-destructive hover:bg-muted disabled:opacity-30">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>

        <div ref={wrapRef} className="relative min-h-0 flex-1">
          {/* Left toolbar */}
          <div className="glass-strong absolute left-4 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-1 rounded-2xl p-2 shadow-elevated">
            {([
              ["select", MousePointer2, "Select"],
              ["pan", Hand, "Pan (Shift+drag)"],
              ["pen", Pencil, "Pen"],
              ["eraser", Eraser, "Eraser"],
              ["rect", Square, "Rectangle"],
              ["ellipse", Circle, "Ellipse"],
              ["line", Minus, "Line"],
              ["text", Type, "Text"],
            ] as const).map(([id, Icon, label]) => (
              <button
                key={id}
                onClick={() => setTool(id as Tool)}
                title={label}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition ${
                  tool === id ? "bg-gradient-nova text-nova-foreground shadow-card" : "hover:bg-muted"
                }`}
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>

          {/* Right: colors + stroke */}
          <div className="glass-strong absolute right-4 top-4 z-10 flex flex-col gap-2 rounded-2xl p-3 shadow-elevated">
            <div className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
              <Palette className="h-3 w-3" /> Color
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {COLORS.map((c) => (
                <button
                  key={c} onClick={() => setColor(c)}
                  className={`h-6 w-6 rounded-full border-2 transition ${color === c ? "border-primary scale-110" : "border-white"}`}
                  style={{ background: c }}
                />
              ))}
            </div>
            <div className="mt-2 text-xs font-semibold text-muted-foreground">Stroke</div>
            <input type="range" min={1} max={16} value={strokeWidth} onChange={(e) => setStrokeWidth(+e.target.value)} className="w-32" />
            <div className="mt-1 text-[10px] text-muted-foreground">Zoom {Math.round(zoom * 100)}% · Ctrl+scroll</div>
          </div>

          <canvas
            ref={canvasRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onWheel={onWheel}
            className="h-full w-full touch-none"
            style={{ cursor: tool === "pan" ? "grab" : tool === "eraser" ? "cell" : tool === "text" ? "text" : "crosshair" }}
          />
        </div>
      </section>
    </main>
  );
}

// ---------- Drawing helpers ----------
function drawShape(ctx: CanvasRenderingContext2D, s: Shape) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (s.type === "path") {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.width;
    ctx.beginPath();
    s.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
  } else if (s.type === "rect") {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.width;
    ctx.strokeRect(s.x, s.y, s.w, s.h);
  } else if (s.type === "ellipse") {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.width;
    ctx.beginPath();
    ctx.ellipse(s.x + s.w / 2, s.y + s.h / 2, Math.abs(s.w / 2), Math.abs(s.h / 2), 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (s.type === "line") {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.width;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  } else if (s.type === "text") {
    ctx.fillStyle = s.color;
    ctx.font = `${s.size}px Inter, sans-serif`;
    ctx.textBaseline = "top";
    s.text.split("\n").forEach((line, i) => ctx.fillText(line, s.x, s.y + i * (s.size + 4)));
  }
}

function hitTest(s: Shape, p: Pt, tol: number): boolean {
  if (s.type === "path") {
    return s.points.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < tol + s.width);
  }
  if (s.type === "rect" || s.type === "ellipse") {
    return p.x >= s.x - tol && p.x <= s.x + s.w + tol && p.y >= s.y - tol && p.y <= s.y + s.h + tol;
  }
  if (s.type === "line") {
    const A = { x: s.x1, y: s.y1 }, B = { x: s.x2, y: s.y2 };
    const len = Math.hypot(B.x - A.x, B.y - A.y) || 1;
    const t = Math.max(0, Math.min(1, ((p.x - A.x) * (B.x - A.x) + (p.y - A.y) * (B.y - A.y)) / (len * len)));
    const proj = { x: A.x + t * (B.x - A.x), y: A.y + t * (B.y - A.y) };
    return Math.hypot(proj.x - p.x, proj.y - p.y) < tol + s.width;
  }
  if (s.type === "text") {
    return p.x >= s.x - tol && p.x <= s.x + 200 && p.y >= s.y - tol && p.y <= s.y + s.size + tol;
  }
  return false;
}

function shapesBounds(shapes: Shape[]) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of shapes) {
    if (s.type === "path") {
      for (const p of s.points) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
    } else if (s.type === "rect" || s.type === "ellipse") {
      minX = Math.min(minX, s.x); minY = Math.min(minY, s.y); maxX = Math.max(maxX, s.x + s.w); maxY = Math.max(maxY, s.y + s.h);
    } else if (s.type === "line") {
      minX = Math.min(minX, s.x1, s.x2); minY = Math.min(minY, s.y1, s.y2); maxX = Math.max(maxX, s.x1, s.x2); maxY = Math.max(maxY, s.y1, s.y2);
    } else if (s.type === "text") {
      minX = Math.min(minX, s.x); minY = Math.min(minY, s.y); maxX = Math.max(maxX, s.x + 200); maxY = Math.max(maxY, s.y + s.size + 4);
    }
  }
  if (!isFinite(minX)) return { x: 0, y: 0, w: 200, h: 200 };
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}
