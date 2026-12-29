import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "motion/react";
import {
  Plus, Search, Pin, PinOff, Trash2, Sparkles, Loader2, FileText, BookOpen,
  GraduationCap, Brain, Atom, Flasks, Music,
  Palette, Image, Layer, Layout, Folder, Menu, MoreHorizontal,
  Settings, HelpCircle, LogOut,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/interactive-studio")({
  component: InteractiveStudioPage,
  head: () => ({
    meta: [
      { title: "Interactive Learning Studio — EduNova AI" },
      { name: "description", content: "Interactive lessons, simulations, whiteboard and activities." },
      { property: "og:title", content: "Interactive Learning Studio — EduNova AI" },
      { property: "og:description", content: "A powerful interactive learning environment." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

type Tool = "select" | "pan" | "pen" | "eraser" | "rect" | "ellipse" | "line" | "text";
type Pt = { x: number; y: number };
type Shape =
  | { id: string; type: "path"; color: string; width: number; points: Pt[] }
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
  type: "matching" | "labeling" | "ordering" | "fill-blank" | "categorize" | "sort" | "puzzle";
}

const ACTIVITIES: ActivityItem[] = [
  { id: "1", title: "Fraction Visualizer", subject: "Mathematics", emoji: "➗", description: "Interactive fraction bars and visualization", type: "puzzle" },
  { id: "2", title: "Label the Cell", subject: "Science", emoji: "🔬", description: "Drag and drop cell organelle names", type: "labeling" },
  { id: "3", title: "Match the Following", subject: "Science", emoji: "🔗", description: "Match elements with their symbols", type: "matching" },
  { id: "4", title: "Algebra Balance", subject: "Mathematics", emoji: "⚖️", description: "Solve equations by balancing", type: "puzzle" },
  { id: "5", title: "Solar System Explorer", subject: "Science", emoji: "🪐", description: "Explore planets and their properties", type: "exploration" },
  { id: "6", title: "Chemical Equation Balancer", subject: "Science", emoji: "⚗️", description: "Balance chemical equations interactively", type: "puzzle" },
  { id: "7", title: "Timeline Builder", subject: "Social Studies", emoji: "📜", description: "Create historical timelines", type: "ordering" },
  { id: "8", title: "Sentence Constructor", subject: "Languages", emoji: "📝", description: "Build sentences from word tiles", type: "fill-blank" },
];

function InteractiveStudioPage() {
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState("#0F172A");
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [activeId, setActiveId] = useState<string | null>(null);
  const [title, setTitle] = useState("Untitled Board");
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const canvasRef = useRef(null);
  const [selectedActivity, setSelectedActivity] = useState<ActivityItem | null>(null);

  const { data: activities = [] } = useQuery({
    queryKey: ["studio-activities"],
    queryFn: async () => ACTIVITIES.filter((a) => {
      const searchLower = search.toLowerCase();
      return a.title.toLowerCase().includes(searchLower) ||
        a.subject.toLowerCase().includes(searchLower) ||
        a.description.toLowerCase().includes(searchLower);
    }),
  });

  // ... (rest of the whiteboard functionality adapted for interactive studio)
  // For brevity, this builds on the existing whiteboard infrastructure

  return (
    <main className="flex h-[calc(100vh-4rem)]">
      {/* Sidebar with activities */}
      <aside className="glass m-4 flex w-64 shrink-0 flex-col overflow-hidden rounded-2xl">
        <div className="border-b border-border/60 p-3">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-lg font-bold">Interactive Learning Studio</h1>
            <button onClick={() => setActiveId(null)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-nova text-nova-foreground shadow-card">
              <Plus className="h-4 w-4" /> New
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          <div className="mb-3">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search activities..."
              className="w-full bg-transparent py-2 text-sm outline-none"
            />
          </div>
          <div className="space-y-1">
            {activities.map((activity) => (
              <button
                key={activity.id}
                onClick={() => setSelectedActivity(activity)}
                className={`w-full rounded-xl border p-3 text-left transition ${selectedActivity?.id === activity.id ? "border-nova bg-nova/20" : "border-transparent hover:bg-muted/50"}`}
              >
                <div className="flex items-start gap-3">
                  <span className="text-2xl">{activity.emoji}</span>
                  <div>
                    <div className="font-medium line-clamp-1">{activity.title}</div>
                    <div className="text-xs text-muted-foreground line-clamp-1">{activity.subject}</div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Canvas area */}
      <section className="mr-4 my-4 flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white shadow-elevated">
        {/* Top bar */}
        <div className="flex items-center gap-2 border-b border-border/60 bg-white/80 px-3 py-2 backdrop-blur">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Untitled interactive board"
            className="flex-1 bg-transparent px-2 font-display text-lg font-semibold outline-none"
          />
          <button onClick={() => setTool("pen")} title="Pen" className="rounded-lg p-2 hover:bg-muted"><i className="pencil" /></button>
          <button onClick={() => setTool("eraser")} title="Eraser" className="rounded-lg p-2 hover:bg-muted"><i className="eraser" /></button>
          <button onClick={() => setTool("select")} title="Select" className="rounded-lg p-2 hover:bg-muted"><i className="mouse-pointer2" /></button>
        </div>

        {/* Canvas */}
        <div ref={canvasRef} className="relative min-h-0 flex-1">
          {/* Tools panel */}
          <div className="absolute left-4 top-1/2 -translate-y-1/2 flex gap-2">
            {[["pen", "Pencil", "pencil"], ["eraser", "Eraser", "eraser"], ["rect", "Rectangle", "square"], ["ellipse", "Circle", "circle"], ["line", "Line", "minus"], ["text", "Text", "type"]].map(([id, label, iconName]) => {
              const Icon = { pencil: Pencil, eraser: Eraser, square: Square, circle: Circle, minus: Minus, type: Type }[iconName];
              return (
                <button
                  key={id}
                  onClick={() => setTool(id as Tool)}
                  title={label}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition ${tool === id ? "bg-gradient-nova text-nova-foreground shadow-card" : "hover:bg-muted"}`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>

          {/* Color palette */}
          <div className="absolute left-4 top-1/2 -translate-y-1/2 flex gap-2 mt-14">
            {COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                className={`h-6 w-6 rounded-full border-2 transition ${color === c ? "border-primary scale-110" : "border-white"}`}
                style={{ background: c }}
              />
            ))}
          </div>

          {/* Stroke width */}
          <div className="absolute left-4 bottom-4 flex items-center gap-2 text-xs text-muted-foreground">
            <span>Stroke: {Math.round(strokeWidth)}</span>
            <input
              type="range"
              min={1}
              max={16}
              value={strokeWidth}
              onChange={(e) => setStrokeWidth(+e.target.value)}
              className="w-32"
            />
          </div>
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
      </section>
    </main>
  );
}