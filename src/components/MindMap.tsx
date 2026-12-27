import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { supabase } from "@/integrations/supabase/client";
import { apiFetch } from "@/lib/api-client";
import { toast } from "sonner";
import {
  Sparkles, Loader2, Save, Download, Trash2, Plus, Network, FileText,
} from "lucide-react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

type Group = "root" | "branch" | "leaf";
type Payload = {
  title: string;
  nodes: Array<{ id: string; label: string; detail?: string; group?: Group }>;
  edges: Array<{ source: string; target: string; label?: string }>;
};

type SavedMap = {
  id: string;
  title: string;
  topic: string;
  data: Payload;
  updated_at: string;
};

const GROUP_STYLES: Record<Group, string> = {
  root:
    "border-transparent bg-gradient-to-br from-primary to-accent text-white shadow-glow",
  branch:
    "border-primary/40 bg-card text-foreground shadow-card",
  leaf:
    "border-border/70 bg-background/80 text-foreground shadow-sm",
};

function MindNode({ data }: NodeProps) {
  const d = data as { label: string; detail?: string; group: Group };
  const size =
    d.group === "root"
      ? "min-w-[180px] max-w-[220px] px-4 py-3"
      : d.group === "branch"
      ? "min-w-[150px] max-w-[200px] px-3.5 py-2.5"
      : "min-w-[130px] max-w-[190px] px-3 py-2";
  return (
    <div
      className={`rounded-2xl border-2 transition ${GROUP_STYLES[d.group]} ${size}`}
    >
      <Handle type="target" position={Position.Top} className="!bg-primary/50" />
      <div
        className={`font-semibold leading-tight ${
          d.group === "root" ? "text-base" : d.group === "branch" ? "text-sm" : "text-xs"
        }`}
      >
        {d.label}
      </div>
      {d.detail && (
        <div
          className={`mt-1 leading-snug ${
            d.group === "root" ? "text-white/90 text-[11px]" : "text-muted-foreground text-[11px]"
          }`}
        >
          {d.detail}
        </div>
      )}
      <Handle type="source" position={Position.Bottom} className="!bg-primary/50" />
    </div>
  );
}

const nodeTypes = { mind: MindNode };

// Radial layout: root centered; branches around; leaves fanned around their branch.
function layout(p: Payload): { nodes: Node[]; edges: Edge[] } {
  const byId = new Map(p.nodes.map((n) => [n.id, n]));
  const rootNode =
    p.nodes.find((n) => n.group === "root") ?? p.nodes[0];
  const rootId = rootNode.id;

  const childrenOf = new Map<string, string[]>();
  for (const e of p.edges) {
    if (!byId.has(e.source) || !byId.has(e.target)) continue;
    if (!childrenOf.has(e.source)) childrenOf.set(e.source, []);
    childrenOf.get(e.source)!.push(e.target);
  }

  const branches = (childrenOf.get(rootId) ?? []).filter(
    (id) => byId.get(id)?.group !== "leaf",
  );
  // Any branch-group node not connected: still lay them out
  const orphanBranches = p.nodes
    .filter((n) => n.group === "branch" && !branches.includes(n.id))
    .map((n) => n.id);
  const allBranches = [...branches, ...orphanBranches];

  const positions = new Map<string, { x: number; y: number }>();
  positions.set(rootId, { x: 0, y: 0 });

  const branchRadius = 340;
  const leafRadius = 200;

  allBranches.forEach((bid, i) => {
    const angle = (i / Math.max(allBranches.length, 1)) * Math.PI * 2 - Math.PI / 2;
    const bx = Math.cos(angle) * branchRadius;
    const by = Math.sin(angle) * branchRadius;
    positions.set(bid, { x: bx, y: by });

    const leaves = (childrenOf.get(bid) ?? []).filter(
      (id) => byId.get(id)?.group === "leaf" || !allBranches.includes(id),
    );
    const spread = Math.min(Math.PI * 0.9, 0.4 + leaves.length * 0.25);
    leaves.forEach((lid, j) => {
      const t = leaves.length === 1 ? 0 : j / (leaves.length - 1) - 0.5;
      const la = angle + t * spread;
      positions.set(lid, {
        x: bx + Math.cos(la) * leafRadius,
        y: by + Math.sin(la) * leafRadius,
      });
    });
  });

  // Fallback for any node without a position
  let fallbackI = 0;
  for (const n of p.nodes) {
    if (!positions.has(n.id)) {
      positions.set(n.id, {
        x: 500 + (fallbackI % 4) * 220,
        y: 500 + Math.floor(fallbackI / 4) * 160,
      });
      fallbackI++;
    }
  }

  const nodes: Node[] = p.nodes.map((n) => ({
    id: n.id,
    type: "mind",
    position: positions.get(n.id)!,
    data: {
      label: n.label,
      detail: n.detail ?? "",
      group: (n.group ?? "leaf") as Group,
    },
  }));

  const edges: Edge[] = p.edges
    .filter((e) => byId.has(e.source) && byId.has(e.target))
    .map((e, i) => ({
      id: `e${i}`,
      source: e.source,
      target: e.target,
      label: e.label,
      animated: e.source === rootId,
      style: { stroke: "hsl(var(--primary) / 0.55)", strokeWidth: 1.8 },
      labelStyle: { fontSize: 10, fill: "hsl(var(--muted-foreground))" },
    }));

  return { nodes, edges };
}

export function MindMapPanel({
  userId,
  courseId,
  lessonId,
  defaultTopic,
}: {
  userId: string | null;
  courseId?: string | null;
  lessonId?: string | null;
  defaultTopic?: string;
}) {
  const [saved, setSaved] = useState<SavedMap[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [payload, setPayload] = useState<Payload | null>(null);
  const [topic, setTopic] = useState(defaultTopic ?? "");
  const [busy, setBusy] = useState(false);
  const [showComposer, setShowComposer] = useState(false);
  const flowWrapRef = useRef<HTMLDivElement>(null);

  const laidOut = useMemo(() => (payload ? layout(payload) : null), [payload]);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  useEffect(() => {
    if (laidOut) {
      setNodes(laidOut.nodes);
      setEdges(laidOut.edges);
    } else {
      setNodes([]);
      setEdges([]);
    }
  }, [laidOut, setNodes, setEdges]);

  const loadSaved = useCallback(async () => {
    if (!userId || !courseId) return;
    const { data } = await supabase
      .from("mind_maps")
      .select("id,title,topic,data,updated_at")
      .eq("user_id", userId)
      .eq("course_id", courseId)
      .order("updated_at", { ascending: false });
    setSaved((data ?? []) as unknown as SavedMap[]);
  }, [userId, courseId]);

  useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  useEffect(() => {
    setTopic(defaultTopic ?? "");
  }, [defaultTopic]);

  const generate = async () => {
    const t = topic.trim();
    if (!t) {
      toast.error("Enter a topic first.");
      return;
    }
    setBusy(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const res = await apiFetch("/api/mind-map", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(sess.session ? { Authorization: `Bearer ${sess.session.access_token}` } : {}),
        },
        body: JSON.stringify({ topic: t }),
      });
      if (!res.ok) throw new Error(await res.text().catch(() => "Generation failed"));
      const p = (await res.json()) as Payload;
      setPayload(p);
      setActiveId(null);
      setShowComposer(false);
      toast.success("Mind map generated");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to generate");
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!userId || !payload) return;
    const { data, error } = await supabase
      .from("mind_maps")
      .insert({
        user_id: userId,
        course_id: courseId ?? null,
        lesson_id: lessonId ?? null,
        title: payload.title || topic || "Mind map",
        topic: topic || payload.title || "",
        data: payload as never,
      })
      .select("id")
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Saved");
    setActiveId(data.id);
    loadSaved();
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("mind_maps").delete().eq("id", id);
    if (error) return toast.error(error.message);
    if (activeId === id) {
      setActiveId(null);
      setPayload(null);
    }
    loadSaved();
    toast.success("Deleted");
  };

  const openSaved = (m: SavedMap) => {
    setActiveId(m.id);
    setPayload(m.data);
    setTopic(m.topic);
    setShowComposer(false);
  };

  const exportPdf = async () => {
    if (!flowWrapRef.current || !payload) return;
    toast.message("Preparing PDF…");
    try {
      const canvas = await html2canvas(flowWrapRef.current, {
        backgroundColor: "#ffffff",
        scale: 2,
        useCORS: true,
      });
      const img = canvas.toDataURL("image/png");
      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "pt",
        format: "a4",
      });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      pdf.setFontSize(16);
      pdf.text(payload.title || "Mind Map", 40, 40);
      const imgW = pageW - 80;
      const imgH = (canvas.height / canvas.width) * imgW;
      const finalH = Math.min(imgH, pageH - 100);
      const finalW = (canvas.width / canvas.height) * finalH;
      pdf.addImage(
        img,
        "PNG",
        (pageW - Math.min(finalW, imgW)) / 2,
        60,
        Math.min(finalW, imgW),
        finalH,
      );
      pdf.save(`${(payload.title || "mind-map").replace(/\s+/g, "-").toLowerCase()}.pdf`);
      toast.success("PDF exported");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "PDF export failed");
    }
  };

  return (
    <div className="rounded-2xl bg-card p-4 shadow-card md:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-primary to-accent text-white shadow-glow">
            <Network className="h-4 w-4" />
          </div>
          <div>
            <div className="font-display text-lg font-bold leading-tight">AI Mind Maps</div>
            <div className="text-xs text-muted-foreground">
              Visualize any concept as an interactive graph
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setShowComposer((s) => !s);
              setPayload(null);
              setActiveId(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            <Plus className="h-4 w-4" /> New
          </button>
          {payload && (
            <>
              {!activeId && (
                <button
                  onClick={save}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-sm font-medium transition hover:bg-[color:var(--hover)]"
                >
                  <Save className="h-4 w-4" /> Save
                </button>
              )}
              <button
                onClick={exportPdf}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-sm font-medium transition hover:bg-[color:var(--hover)]"
              >
                <Download className="h-4 w-4" /> PDF
              </button>
            </>
          )}
        </div>
      </div>

      {(showComposer || (!payload && saved.length === 0)) && (
        <div className="mb-4 rounded-xl border border-border/60 bg-background/50 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5" /> Generate
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !busy) generate();
              }}
              placeholder="e.g. Neural networks, Photosynthesis, Python decorators…"
              className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            />
            <button
              onClick={generate}
              disabled={busy || !topic.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-primary to-accent px-4 py-2 text-sm font-semibold text-white shadow-glow transition disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {busy ? "Generating…" : "Generate"}
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-[220px_1fr]">
        {/* Saved list */}
        <aside className="max-h-[520px] overflow-y-auto rounded-xl border border-border/60 bg-background/40 p-2">
          <div className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Saved
          </div>
          {saved.length === 0 && (
            <div className="px-2 py-3 text-xs text-muted-foreground">
              No mind maps yet. Generate one to get started.
            </div>
          )}
          <ul className="space-y-1">
            {saved.map((m) => (
              <li key={m.id}>
                <div
                  className={`group flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm transition ${
                    activeId === m.id
                      ? "bg-primary/10 text-foreground"
                      : "hover:bg-[color:var(--hover)]"
                  }`}
                >
                  <button
                    onClick={() => openSaved(m)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">{m.title}</span>
                  </button>
                  <button
                    onClick={() => remove(m.id)}
                    className="opacity-0 transition group-hover:opacity-100"
                    aria-label="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </aside>

        {/* Canvas */}
        <div
          ref={flowWrapRef}
          className="relative h-[520px] overflow-hidden rounded-xl border border-border/60 bg-[radial-gradient(circle_at_50%_50%,hsl(var(--primary)/0.05),transparent_60%)]"
        >
          {payload ? (
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              nodeTypes={nodeTypes}
              fitView
              fitViewOptions={{ padding: 0.25 }}
              proOptions={{ hideAttribution: true }}
              minZoom={0.2}
              maxZoom={2}
            >
              <Background gap={20} size={1} color="hsl(var(--border))" />
              <MiniMap
                pannable
                zoomable
                className="!bg-background/80 !border !border-border"
                nodeColor={(n) => {
                  const g = (n.data as { group?: Group }).group;
                  return g === "root"
                    ? "hsl(var(--primary))"
                    : g === "branch"
                    ? "hsl(var(--accent))"
                    : "hsl(var(--muted-foreground))";
                }}
              />
              <Controls className="!bg-background/80 !border !border-border" />
            </ReactFlow>
          ) : (
            <div className="grid h-full place-items-center px-6 text-center">
              <div>
                <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-primary to-accent text-white shadow-glow">
                  <Network className="h-6 w-6" />
                </div>
                <div className="font-display text-lg font-semibold">
                  {saved.length ? "Pick a saved map or create a new one" : "Create your first mind map"}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  AI turns any topic into a structured, zoomable graph you can export.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
