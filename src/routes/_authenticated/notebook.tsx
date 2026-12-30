import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import ReactMarkdown from "react-markdown";
import {
  Plus, Search, Pin, PinOff, Trash2, Sparkles, Loader2, FileText, Tag, X, Wand2, ListTree, GraduationCap, Layers, Save,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { readAiTextStream } from "@/lib/ai-stream";
import { apiFetch } from "@/lib/api-client";

export const Route = createFileRoute("/_authenticated/notebook")({
  head: () => ({
    meta: [
      { property: "og:title", content: "Smart Notebook — EduNova AI" },
      { property: "og:description", content: "Your saved study notes and AI-assisted summaries." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Smart Notebook — EduNova AI" },
      { name: "description", content: "Beautiful AI-powered notes with summaries, outlines, and flashcards." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: NotebookPage,
});

type Note = {
  id: string;
  title: string;
  content: string;
  tags: string[];
  color: string;
  is_pinned: boolean;
  updated_at: string;
};

const COLORS: Record<string, string> = {
  default: "from-slate-100 to-white",
  amber: "from-amber-100 to-amber-50",
  rose: "from-rose-100 to-rose-50",
  emerald: "from-emerald-100 to-emerald-50",
  sky: "from-sky-100 to-sky-50",
  violet: "from-violet-100 to-violet-50",
};

const AI_ACTIONS = [
  { id: "summarize", label: "Summarize", icon: ListTree },
  { id: "improve", label: "Improve", icon: Wand2 },
  { id: "expand", label: "Expand", icon: Layers },
  { id: "outline", label: "Outline", icon: FileText },
  { id: "flashcards", label: "Flashcards", icon: GraduationCap },
] as const;

function NotebookPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Note | null>(null);
  const [saving, setSaving] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiOutput, setAiOutput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const saveTimer = useRef<number | null>(null);

  const { data: notes = [] } = useQuery({
    queryKey: ["notebook-notes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notebook_notes")
        .select("id,title,content,tags,color,is_pinned,updated_at")
        .order("is_pinned", { ascending: false })
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Note[];
    },
  });

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return notes;
    return notes.filter((n) =>
      n.title.toLowerCase().includes(s) ||
      n.content.toLowerCase().includes(s) ||
      n.tags.some((t) => t.toLowerCase().includes(s)),
    );
  }, [notes, search]);

  useEffect(() => {
    if (!activeId && notes.length) setActiveId(notes[0].id);
  }, [notes, activeId]);

  useEffect(() => {
    const n = notes.find((x) => x.id === activeId) ?? null;
    setDraft(n ? { ...n } : null);
    setAiOutput("");
    setAiOpen(false);
  }, [activeId, notes]);

  const createNote = async () => {
    const { data: user } = await supabase.auth.getUser();
    if (!user.user) return;
    const { data, error } = await supabase
      .from("notebook_notes")
      .insert({ user_id: user.user.id, title: "Untitled", content: "" })
      .select()
      .single();
    if (error) return toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["notebook-notes"] });
    setActiveId(data.id);
  };

  const persist = async (patch: Partial<Note>) => {
    if (!draft) return;
    setSaving(true);
    const { error } = await supabase.from("notebook_notes").update(patch).eq("id", draft.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["notebook-notes"] });
  };

  const scheduleSave = (next: Note) => {
    setDraft(next);
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      persist({ title: next.title, content: next.content, tags: next.tags, color: next.color });
    }, 600);
  };

  const togglePin = async () => {
    if (!draft) return;
    const next = { ...draft, is_pinned: !draft.is_pinned };
    setDraft(next);
    await persist({ is_pinned: next.is_pinned });
  };

  const remove = async () => {
    if (!draft) return;
    if (!confirm("Delete this note?")) return;
    const { error } = await supabase.from("notebook_notes").delete().eq("id", draft.id);
    if (error) return toast.error(error.message);
    setActiveId(null);
    qc.invalidateQueries({ queryKey: ["notebook-notes"] });
  };

  const addTag = (raw: string) => {
    if (!draft) return;
    const t = raw.trim().toLowerCase().replace(/\s+/g, "-");
    if (!t || draft.tags.includes(t)) return;
    const next = { ...draft, tags: [...draft.tags, t] };
    setDraft(next);
    persist({ tags: next.tags });
  };
  const removeTag = (t: string) => {
    if (!draft) return;
    const next = { ...draft, tags: draft.tags.filter((x) => x !== t) };
    setDraft(next);
    persist({ tags: next.tags });
  };

  const runAi = async (action: string) => {
    if (!draft || !draft.content.trim()) return toast.error("Write something first");
    setAiOpen(true);
    setAiLoading(true);
    setAiOutput("");
    try {
      const { data: sess } = await supabase.auth.getSession();
      const res = await apiFetch("/api/notebook-ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(sess.session ? { Authorization: `Bearer ${sess.session.access_token}` } : {}),
        },
        body: JSON.stringify({ action, content: draft.content }),
      });
      if (!res.ok || !res.body) throw new Error(await res.text().catch(() => "AI failed"));
      await readAiTextStream(res.body, setAiOutput);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI failed");
    } finally {
      setAiLoading(false);
    }
  };

  const appendAi = () => {
    if (!draft || !aiOutput) return;
    const next = { ...draft, content: `${draft.content}\n\n${aiOutput}` };
    scheduleSave(next);
    setAiOpen(false);
    toast.success("Appended to note");
  };

  return (
    <main className="mx-auto flex h-[calc(100vh-4rem)] max-w-[1600px] gap-4 px-4 py-4 sm:px-6">
      {/* List panel */}
      <aside className="glass flex w-72 shrink-0 flex-col overflow-hidden rounded-2xl">
        <div className="border-b border-border/60 p-3">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-lg font-bold">Notebook</h1>
            <button onClick={createNote} className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-nova text-nova-foreground shadow-card transition hover:opacity-90">
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-border bg-background/60 px-2">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input
              value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes…"
              className="w-full bg-transparent py-2 text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No notes yet.<br />Hit + to create one.
            </div>
          ) : filtered.map((n) => (
            <button
              key={n.id}
              onClick={() => setActiveId(n.id)}
              className={`mb-1 block w-full rounded-xl border p-3 text-left transition ${
                activeId === n.id
                  ? "border-primary/50 bg-primary/5 shadow-card"
                  : "border-transparent hover:bg-muted/50"
              }`}
            >
              <div className="flex items-center gap-2">
                {n.is_pinned && <Pin className="h-3 w-3 text-primary" />}
                <div className="truncate text-sm font-medium">{n.title || "Untitled"}</div>
              </div>
              <div className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                {n.content.slice(0, 120) || "Empty note"}
              </div>
              {n.tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {n.tags.slice(0, 3).map((t) => (
                    <span key={t} className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">#{t}</span>
                  ))}
                </div>
              )}
            </button>
          ))}
        </div>
      </aside>

      {/* Editor */}
      {draft ? (
        <section className={`flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-gradient-to-br ${COLORS[draft.color] ?? COLORS.default} shadow-elevated`}>
          <div className="flex items-center gap-2 border-b border-border/50 bg-white/60 p-3 backdrop-blur">
            <input
              value={draft.title}
              onChange={(e) => scheduleSave({ ...draft, title: e.target.value })}
              placeholder="Untitled"
              className="flex-1 bg-transparent px-2 font-display text-2xl font-bold outline-none"
            />
            <div className="flex items-center gap-1">
              {Object.keys(COLORS).map((c) => (
                <button
                  key={c}
                  onClick={() => scheduleSave({ ...draft, color: c })}
                  aria-label={`color ${c}`}
                  className={`h-5 w-5 rounded-full border-2 bg-gradient-to-br ${COLORS[c]} ${draft.color === c ? "border-primary" : "border-white"}`}
                />
              ))}
            </div>
            <button onClick={togglePin} title="Pin" className="rounded-lg p-2 hover:bg-white/70">
              {draft.is_pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
            </button>
            <button onClick={remove} title="Delete" className="rounded-lg p-2 text-destructive hover:bg-white/70">
              <Trash2 className="h-4 w-4" />
            </button>
            <div className="ml-2 text-xs text-muted-foreground">
              {saving ? <span className="inline-flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" />Saving…</span> : <span className="inline-flex items-center gap-1"><Save className="h-3 w-3" />Saved</span>}
            </div>
          </div>

          {/* Tags */}
          <div className="flex flex-wrap items-center gap-2 border-b border-border/40 bg-white/40 px-4 py-2">
            <Tag className="h-3.5 w-3.5 text-muted-foreground" />
            {draft.tags.map((t) => (
              <span key={t} className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                #{t}
                <button onClick={() => removeTag(t)}><X className="h-3 w-3" /></button>
              </span>
            ))}
            <input
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  addTag(e.currentTarget.value);
                  e.currentTarget.value = "";
                }
              }}
              placeholder="add tag…"
              className="min-w-24 flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
            />
          </div>

          {/* AI toolbar */}
          <div className="flex flex-wrap items-center gap-2 border-b border-border/40 bg-white/40 px-4 py-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
              <Sparkles className="h-3.5 w-3.5" /> AI
            </span>
            {AI_ACTIONS.map((a) => (
              <button
                key={a.id}
                onClick={() => runAi(a.id)}
                disabled={aiLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-2.5 py-1 text-xs font-medium shadow-sm transition hover:bg-primary hover:text-primary-foreground disabled:opacity-50"
              >
                <a.icon className="h-3.5 w-3.5" />
                {a.label}
              </button>
            ))}
          </div>

          <div className="flex min-h-0 flex-1">
            {/* Text area */}
            <textarea
              value={draft.content}
              onChange={(e) => scheduleSave({ ...draft, content: e.target.value })}
              placeholder="Start writing…  Markdown supported."
              className="min-h-0 flex-1 resize-none bg-transparent p-6 font-body text-base leading-relaxed outline-none placeholder:text-muted-foreground"
            />

            {/* Preview / AI panel */}
            <div className={`${aiOpen ? "flex" : "hidden"} w-[42%] shrink-0 flex-col overflow-hidden border-l border-border/40 bg-white/70 lg:flex`}>
              {aiOpen ? (
                <>
                  <div className="flex items-center justify-between border-b border-border/40 p-3">
                    <div className="inline-flex items-center gap-2 text-sm font-semibold">
                      <Sparkles className="h-4 w-4 text-primary" /> AI result
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={appendAi} disabled={!aiOutput || aiLoading} className="rounded-md bg-primary px-2 py-1 text-xs font-medium text-primary-foreground disabled:opacity-40">
                        Append to note
                      </button>
                      <button onClick={() => setAiOpen(false)} className="rounded-md p-1 hover:bg-muted">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="prose prose-sm max-w-none min-h-0 flex-1 overflow-y-auto p-4">
                    {aiLoading && !aiOutput ? (
                      <div className="inline-flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Thinking…</div>
                    ) : (
                      <ReactMarkdown>{aiOutput || "_No output yet._"}</ReactMarkdown>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="border-b border-border/40 p-3 text-sm font-semibold text-muted-foreground">Preview</div>
                  <div className="prose prose-sm max-w-none min-h-0 flex-1 overflow-y-auto p-4">
                    <ReactMarkdown>{draft.content || "_Nothing to preview_"}</ReactMarkdown>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>
      ) : (
        <section className="glass flex flex-1 items-center justify-center rounded-2xl">
          <div className="text-center">
            <FileText className="mx-auto h-10 w-10 text-muted-foreground" />
            <p className="mt-3 text-sm text-muted-foreground">Create a note to get started</p>
            <button onClick={createNote} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-gradient-nova px-4 py-2 text-sm font-medium text-nova-foreground shadow-card">
              <Plus className="h-4 w-4" /> New note
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
