import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api-client";
import {
  ScanLine,
  Upload,
  Loader2,
  Sparkles,
  FileText,
  Trash2,
  X,
  History,
  Save,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { readAiTextStream } from "@/lib/ai-stream";
import { saveHomeworkSolution, deleteHomeworkSolution } from "@/lib/learning.functions";

export const Route = createFileRoute("/_authenticated/homework")({
  head: () => ({
    meta: [
      { title: "AI Homework Solver — EduNova AI" },
      {
        name: "description",
        content:
          "Upload a photo, handwritten page or PDF and get a step-by-step worked solution with the concept explained.",
      },
      { property: "og:title", content: "AI Homework Solver — EduNova AI" },
      {
        property: "og:description",
        content: "Snap your homework and get every step worked out and explained.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Homework,
});

const MAX_BYTES = 8 * 1024 * 1024;
const SUBJECTS = ["Math", "Physics", "Chemistry", "Biology", "Coding", "English", "Other"];

function Homework() {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState("");
  const [subject, setSubject] = useState("Math");
  const [solving, setSolving] = useState(false);
  const [solution, setSolution] = useState("");
  const [saved, setSaved] = useState(false);

  const { data: history } = useQuery({
    queryKey: ["homework-history"],
    queryFn: async () => {
      const { data } = await supabase
        .from("homework_solutions")
        .select("id, title, subject, created_at, solution_markdown")
        .order("created_at", { ascending: false })
        .limit(20);
      return data ?? [];
    },
  });

  const pick = async (f: File | null) => {
    if (!f) return;
    if (f.size > MAX_BYTES) {
      toast.error("File is over 8MB — try a smaller photo");
      return;
    }
    const ok =
      f.type.startsWith("image/") || f.type === "application/pdf";
    if (!ok) {
      toast.error("Upload a PNG, JPG, WEBP or PDF");
      return;
    }
    const url = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error("Could not read file"));
      reader.readAsDataURL(f);
    });
    setFile(f);
    setDataUrl(url);
    setPreview(f.type.startsWith("image/") ? url : null);
  };

  const clearFile = () => {
    setFile(null);
    setDataUrl(null);
    setPreview(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const solve = async () => {
    if (!dataUrl && !questionText.trim()) {
      toast.error("Upload a file or type your question");
      return;
    }
    setSolving(true);
    setSolution("");
    setSaved(false);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const res = await apiFetch("/api/homework", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(sess.session ? { Authorization: `Bearer ${sess.session.access_token}` } : {}),
        },
        body: JSON.stringify({
          questionText,
          subject,
          fileDataUrl: dataUrl,
          fileName: file?.name,
          mimeType: file?.type,
        }),
      });
      if (!res.ok || !res.body) throw new Error(await res.text().catch(() => "AI failed"));
      await readAiTextStream(res.body, setSolution);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not solve this");
    } finally {
      setSolving(false);
    }
  };

  const save = async () => {
    if (!solution.trim()) return;
    try {
      let filePath: string | null = null;
      if (file) {
        const { data: u } = await supabase.auth.getUser();
        if (u.user) {
          const path = `${u.user.id}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
          const { error } = await supabase.storage.from("homework").upload(path, file);
          if (!error) filePath = path;
        }
      }
      const r = await saveHomeworkSolution({
        data: {
          title: questionText.slice(0, 80) || file?.name || `${subject} homework`,
          subject,
          questionText,
          filePath,
          fileType: file?.type ?? null,
          solutionMarkdown: solution,
        },
      });
      setSaved(true);
      await qc.invalidateQueries({ queryKey: ["homework-history"] });
      toast.success(`Saved · +${r.xpAwarded} XP · +${r.coins} coins`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    }
  };

  const remove = async (id: string) => {
    try {
      await deleteHomeworkSolution({ data: { id } });
      await qc.invalidateQueries({ queryKey: ["homework-history"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete");
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-8 flex flex-wrap items-center gap-4">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-nova glow-nova">
          <ScanLine className="h-6 w-6 text-nova-foreground" />
        </div>
        <div className="flex-1">
          <h1 className="font-display text-3xl font-bold">AI Homework Solver</h1>
          <p className="text-sm text-muted-foreground">
            Photo, handwriting or PDF — solved step by step, then explained.
          </p>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <section className="space-y-4">
          <div className="glass rounded-3xl p-5">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void pick(e.dataTransfer.files?.[0] ?? null);
              }}
              className="rounded-2xl border-2 border-dashed border-border/70 p-5 text-center"
            >
              {preview ? (
                <div className="relative">
                  <img
                    src={preview}
                    alt="Homework upload preview"
                    className="mx-auto max-h-56 rounded-xl object-contain"
                  />
                  <button
                    onClick={clearFile}
                    aria-label="Remove file"
                    className="absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-destructive text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : file ? (
                <div className="flex items-center justify-center gap-2 text-sm">
                  <FileText className="h-5 w-5 text-primary" />
                  <span className="truncate">{file.name}</span>
                  <button onClick={clearFile} aria-label="Remove file">
                    <X className="h-4 w-4 text-muted-foreground" />
                  </button>
                </div>
              ) : (
                <>
                  <Upload className="mx-auto h-8 w-8 text-muted-foreground" />
                  <p className="mt-2 text-sm font-semibold">Drop your homework here</p>
                  <p className="text-xs text-muted-foreground">
                    Photo of handwriting, screenshot or PDF · max 8MB
                  </p>
                </>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => void pick(e.target.files?.[0] ?? null)}
                className="hidden"
              />
              <button
                onClick={() => fileRef.current?.click()}
                className="mt-3 rounded-xl border border-border/60 px-3 py-2 text-xs font-semibold hover:bg-hover"
              >
                {file ? "Choose another file" : "Browse files"}
              </button>
            </div>

            <label className="mt-4 block text-sm">
              <span className="font-semibold">Subject</span>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              >
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="mt-4 block text-sm">
              <span className="font-semibold">Question or extra context</span>
              <textarea
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                rows={4}
                maxLength={4000}
                placeholder="Type the question, or tell the AI which parts to solve…"
                className="mt-1.5 w-full resize-y rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
            </label>

            <button
              onClick={solve}
              disabled={solving}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-nova px-5 py-3 text-sm font-bold text-nova-foreground glow-nova disabled:opacity-50"
            >
              {solving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {solving ? "Solving…" : "Solve step by step"}
            </button>
          </div>

          {(history?.length ?? 0) > 0 && (
            <div className="glass rounded-3xl p-5">
              <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <History className="h-4 w-4" /> Recent solutions
              </h2>
              <ul className="mt-3 space-y-1">
                {history!.map((h) => (
                  <li key={h.id} className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setSolution(h.solution_markdown);
                        setSaved(true);
                      }}
                      className="min-w-0 flex-1 rounded-lg px-2 py-2 text-left text-xs hover:bg-hover"
                    >
                      <span className="block truncate font-semibold">{h.title}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {h.subject} · {new Date(h.created_at).toLocaleDateString()}
                      </span>
                    </button>
                    <button
                      onClick={() => remove(h.id)}
                      aria-label="Delete solution"
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="glass min-h-[400px] rounded-3xl p-6">
          {solution ? (
            <>
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold">Worked solution</h2>
                {!solving && !saved && (
                  <button
                    onClick={save}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border/60 px-3 py-2 text-xs font-semibold hover:bg-hover"
                  >
                    <Save className="h-3.5 w-3.5" /> Save · +100 XP
                  </button>
                )}
              </div>
              <div className="prose prose-sm max-w-none dark:prose-invert prose-pre:rounded-xl prose-pre:border prose-pre:border-border prose-code:rounded prose-code:px-1">
                <ReactMarkdown>{solution}</ReactMarkdown>
              </div>
            </>
          ) : (
            <div className="grid h-full place-items-center py-16 text-center">
              <div>
                <ScanLine className="mx-auto h-10 w-10 text-muted-foreground" />
                <p className="mt-3 text-sm font-semibold">Your step-by-step solution appears here</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Upload a page of handwritten maths and watch it get worked out line by line.
                </p>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
