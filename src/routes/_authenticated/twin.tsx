import { createFileRoute } from "@tanstack/react-router";
import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import {
  Brain,
  Sparkles,
  Loader2,
  Send,
  Trash2,
  Zap,
  Target,
  Timer,
  Gauge,
  AlertTriangle,
  Lightbulb,
  Rocket,
  Layers,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { readAiTextStream } from "@/lib/ai-stream";
import { apiFetch } from "@/lib/api-client";
import { saveFlashcardDeck } from "@/lib/learning.functions";
import {
  PERSONAS,
  addTwinMemory,
  deleteTwinMemory,
  getTwin,
  saveTwinInsight,
  updateTwin,
  type TwinInsightPayload,
} from "@/lib/twin.functions";

const TwinAvatar = lazy(() =>
  import("@/components/TwinAvatar").then((m) => ({ default: m.TwinAvatar })),
);

export const Route = createFileRoute("/_authenticated/twin")({
  head: () => ({
    meta: [
      { title: "AI Twin Universe — EduNova AI" },
      {
        name: "description",
        content:
          "Your AI Twin learns how you learn: it models your focus, memory and speed, predicts what you'll forget, and studies with you in 3D.",
      },
      { property: "og:title", content: "AI Twin Universe — EduNova AI" },
      {
        property: "og:description",
        content: "A living 3D twin of your learning brain — insights, forgetting risks and a personal plan.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TwinPage,
});

type ChatTurn = { role: "user" | "assistant"; content: string };

function TwinPage() {
  const qc = useQueryClient();
  const [scanning, setScanning] = useState(false);
  const [chat, setChat] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [memoryText, setMemoryText] = useState("");
  const [deckBusy, setDeckBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["twin"],
    queryFn: () => getTwin(),
  });

  const twin = data?.twin;
  const signals = data?.signals;
  const insight = data?.insight;
  const memories = data?.memories ?? [];

  const rename = useMutation({
    mutationFn: (patch: { name?: string; persona?: string }) => updateTwin({ data: patch }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["twin"] }),
  });

  const authHeader = async (): Promise<Record<string, string>> => {
    const { data: sess } = await supabase.auth.getSession();
    return sess.session ? { Authorization: `Bearer ${sess.session.access_token}` } : {};
  };

  const runScan = async () => {
    if (!signals) return;
    setScanning(true);
    try {
      const res = await apiFetch("/api/twin-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ signals, persona: twin?.persona }),
      });
      if (!res.ok) throw new Error(await res.text().catch(() => "Scan failed"));
      const payload = (await res.json()) as TwinInsightPayload;
      await saveTwinInsight({ data: { insight: payload, signals } });
      await qc.invalidateQueries({ queryKey: ["twin"] });
      toast.success("Twin scan complete · +15 XP");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Twin scan failed");
    } finally {
      setScanning(false);
    }
  };

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || streaming) return;
    const next: ChatTurn[] = [...chat, { role: "user", content: q }];
    setChat([...next, { role: "assistant", content: "" }]);
    setInput("");
    setStreaming(true);
    try {
      const res = await apiFetch("/api/twin-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({
          messages: next,
          persona: twin?.persona,
          twinName: twin?.name,
          signals,
          insight,
          memories,
        }),
      });
      if (!res.ok || !res.body) throw new Error(await res.text().catch(() => "Twin is quiet"));
      await readAiTextStream(res.body, (full) => {
        setChat((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = { role: "assistant", content: full };
          return copy;
        });
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Twin could not answer");
      setChat((prev) => prev.slice(0, -1));
    } finally {
      setStreaming(false);
    }
  };

  const deckFromWeakness = async () => {
    const weak = (insight?.weaknesses as Array<{ topic: string }> | null)?.map((w) => w.topic) ?? [];
    const topics = weak.length ? weak : (signals?.weakQuizTopics ?? []);
    if (topics.length === 0) {
      toast.error("Run a twin scan first so it knows your weak spots");
      return;
    }
    setDeckBusy(true);
    try {
      const res = await apiFetch("/api/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ topic: `Weak-spot recall: ${topics.join(", ")}`, count: 15 }),
      });
      if (!res.ok) throw new Error(await res.text().catch(() => "AI failed"));
      const payload = (await res.json()) as {
        title: string;
        cards: Array<{ front: string; back: string; hint?: string }>;
      };
      const cards = (payload.cards ?? []).filter((c) => c.front && c.back);
      if (cards.length === 0) throw new Error("No cards generated");
      const r = await saveFlashcardDeck({
        data: {
          title: payload.title || `Twin fix-list: ${topics[0]}`,
          source: "twin",
          lessonId: null,
          courseId: null,
          cards,
        },
      });
      toast.success(`${r.count} recall cards saved to Flashcards`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not build deck");
    } finally {
      setDeckBusy(false);
    }
  };

  const remember = async () => {
    if (!memoryText.trim()) return;
    try {
      await addTwinMemory({ data: { content: memoryText, kind: "told" } });
      setMemoryText("");
      await qc.invalidateQueries({ queryKey: ["twin"] });
      toast.success("Your twin will remember that");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save memory");
    }
  };

  const forget = async (id: string) => {
    await deleteTwinMemory({ data: { id } });
    await qc.invalidateQueries({ queryKey: ["twin"] });
  };

  if (isLoading || !twin || !signals) {
    return (
      <main className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-20 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Waking your twin…
      </main>
    );
  }

  const stats = [
    { label: "Focus", value: insight?.focus ?? null, icon: Target },
    { label: "Memory", value: insight?.memory ?? null, icon: Brain },
    { label: "Speed", value: insight?.speed ?? null, icon: Timer },
    { label: "Confidence", value: insight?.confidence ?? null, icon: Gauge },
  ];

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-center gap-4">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-nova glow-nova">
          <Brain className="h-6 w-6 text-nova-foreground" />
        </div>
        <div className="flex-1">
          <h1 className="font-display text-3xl font-bold">AI Twin Universe</h1>
          <p className="text-sm text-muted-foreground">
            A living model of how you learn — built only from your real activity.
          </p>
        </div>
        <button
          onClick={runScan}
          disabled={scanning}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-4 py-2.5 text-sm font-bold text-nova-foreground glow-nova disabled:opacity-50"
        >
          {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {scanning ? "Scanning your brain…" : "Run twin scan"}
        </button>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.15fr]">
        {/* ---------------------------------------------------------- avatar */}
        <section className="glass overflow-hidden rounded-3xl">
          <ClientOnly
            fallback={<div className="h-[340px] w-full animate-pulse bg-secondary/40" />}
          >
            <Suspense fallback={<div className="h-[340px] w-full animate-pulse bg-secondary/40" />}>
              <TwinAvatar
                className="h-[340px] w-full"
                stage={twin.stage}
                energy={twin.energy}
                speaking={streaming || scanning}
                satellites={Math.max(4, signals.lessonsCompleted + signals.quizAttempts)}
              />
            </Suspense>
          </ClientOnly>

          <div className="space-y-4 p-5">
            <div className="flex flex-wrap items-center gap-3">
              <input
                defaultValue={twin.name}
                onBlur={(e) =>
                  e.target.value.trim() !== twin.name && rename.mutate({ name: e.target.value })
                }
                className="min-w-0 flex-1 rounded-xl border border-border/60 bg-background px-3 py-2 font-display text-lg font-bold outline-none focus:border-primary"
              />
              <span className="rounded-full bg-accent/15 px-3 py-1 text-xs font-bold text-accent">
                Stage {twin.stage}/5
              </span>
            </div>
            {twin.bio && <p className="text-sm text-muted-foreground">{twin.bio}</p>}

            <label className="block text-sm">
              <span className="font-semibold">Teaching personality</span>
              <select
                value={twin.persona}
                onChange={(e) => rename.mutate({ persona: e.target.value })}
                className="mt-1.5 w-full rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              >
                {PERSONAS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} — {p.blurb}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              {stats.map((s) => (
                <div key={s.label} className="rounded-2xl border border-border/50 bg-secondary/40 p-3">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <s.icon className="h-3.5 w-3.5" /> {s.label}
                  </div>
                  <div className="mt-1 font-display text-2xl font-bold">
                    {s.value === null || s.value === undefined ? "—" : s.value}
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background">
                    <div
                      className="h-full rounded-full bg-gradient-nova transition-all"
                      style={{ width: `${s.value ?? 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <Chip icon={Zap} label={`${signals.xp} XP`} />
              <Chip icon={Layers} label={`${signals.flashcards.due} cards due`} />
              <Chip icon={Target} label={`${signals.streak} day streak`} />
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------- insights */}
        <section className="space-y-4">
          {insight ? (
            <>
              <article className="glass rounded-3xl p-5">
                <h2 className="font-display text-xl font-bold">{insight.headline}</h2>
                <div className="prose prose-sm mt-3 max-w-none dark:prose-invert">
                  <ReactMarkdown>{insight.summary}</ReactMarkdown>
                </div>
              </article>

              <ListCard
                icon={AlertTriangle}
                title="You'll forget these soon"
                items={(insight.forgetting_risks as Array<{ topic: string; days_until_forgotten: number; action: string }> | null)?.map(
                  (r) => ({
                    head: `${r.topic} · ~${r.days_until_forgotten}d`,
                    body: r.action,
                  }),
                )}
              />
              <ListCard
                icon={Lightbulb}
                title="Weak spots & the fix"
                items={(insight.weaknesses as Array<{ topic: string; why: string; fix: string }> | null)?.map((w) => ({
                  head: w.topic,
                  body: `${w.why} → ${w.fix}`,
                }))}
                action={
                  <button
                    onClick={deckFromWeakness}
                    disabled={deckBusy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-2.5 py-1.5 text-[11px] font-bold disabled:opacity-50"
                  >
                    {deckBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Layers className="h-3 w-3" />}
                    Build recall deck
                  </button>
                }
              />
              <ListCard
                icon={Target}
                title="Do this today"
                items={(insight.next_actions as Array<{ action: string; minutes: number; why: string }> | null)?.map((a) => ({
                  head: `${a.action} · ${a.minutes} min`,
                  body: a.why,
                }))}
              />
              <ListCard
                icon={Rocket}
                title="Projects your twin picked for you"
                items={(insight.project_ideas as Array<{ title: string; pitch: string }> | null)?.map((p) => ({
                  head: p.title,
                  body: p.pitch,
                }))}
              />
            </>
          ) : (
            <div className="glass grid place-items-center rounded-3xl py-20 text-center">
              <div>
                <Brain className="mx-auto h-10 w-10 text-muted-foreground" />
                <p className="mt-3 font-semibold">Your twin hasn't scanned you yet</p>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  Run a scan and it will read your lessons, quizzes, cards and tasks to model your
                  focus, memory and speed.
                </p>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* ------------------------------------------------------------- chat */}
      <section className="glass mt-6 rounded-3xl p-5">
        <h2 className="font-display text-lg font-bold">Talk to {twin.name}</h2>
        <p className="text-xs text-muted-foreground">
          It answers using your real data — try "what should I study for the next 40 minutes?"
        </p>

        <div ref={scrollRef} className="mt-4 max-h-[380px] space-y-3 overflow-y-auto pr-1">
          {chat.length === 0 && (
            <div className="flex flex-wrap gap-2">
              {[
                "What should I study for the next 40 minutes?",
                "Where am I actually weak?",
                "Predict my exam score",
                "Why do I keep forgetting this?",
              ].map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="rounded-full border border-border/60 bg-secondary/50 px-3 py-1.5 text-xs hover:border-primary"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          {chat.map((m, i) => (
            <div
              key={i}
              className={`rounded-2xl px-4 py-3 text-sm ${
                m.role === "user"
                  ? "ml-auto max-w-[85%] bg-gradient-nova text-nova-foreground"
                  : "max-w-[92%] border border-border/50 bg-secondary/40"
              }`}
            >
              {m.role === "assistant" ? (
                m.content ? (
                  <div className="prose prose-sm max-w-none dark:prose-invert">
                    <ReactMarkdown>{m.content}</ReactMarkdown>
                  </div>
                ) : (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )
              ) : (
                m.content
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="mt-4 flex gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask ${twin.name} anything about your learning…`}
            className="flex-1 rounded-xl border border-border/60 bg-background px-4 py-3 text-sm outline-none focus:border-primary"
          />
          <button
            type="submit"
            disabled={streaming || !input.trim()}
            className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-nova text-nova-foreground glow-nova disabled:opacity-50"
          >
            {streaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </form>
      </section>

      {/* --------------------------------------------------------- memories */}
      <section className="glass mt-6 rounded-3xl p-5">
        <h2 className="font-display text-lg font-bold">Twin memory</h2>
        <p className="text-xs text-muted-foreground">
          Tell it goals, exam dates or preferences — it uses these in every answer.
        </p>
        <div className="mt-4 flex gap-2">
          <input
            value={memoryText}
            onChange={(e) => setMemoryText(e.target.value)}
            placeholder="e.g. My physics exam is on 12 June and I hate long text answers"
            className="flex-1 rounded-xl border border-border/60 bg-background px-4 py-2.5 text-sm outline-none focus:border-primary"
          />
          <button
            onClick={remember}
            className="rounded-xl bg-secondary px-4 py-2.5 text-sm font-bold hover:bg-secondary/70"
          >
            Remember
          </button>
        </div>
        <ul className="mt-4 space-y-2">
          {memories.map((m) => (
            <li
              key={m.id}
              className="flex items-start gap-3 rounded-xl border border-border/50 bg-secondary/30 px-3 py-2 text-sm"
            >
              <span className="mt-0.5 rounded-md bg-background px-1.5 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
                {m.kind}
              </span>
              <span className="flex-1">{m.content}</span>
              <button
                onClick={() => forget(m.id)}
                aria-label="Forget"
                className="rounded-lg p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
          {memories.length === 0 && (
            <li className="text-sm text-muted-foreground">No memories yet.</li>
          )}
        </ul>
      </section>
    </main>
  );
}

function Chip({ icon: Icon, label }: { icon: typeof Zap; label: string }) {
  return (
    <div className="flex items-center justify-center gap-1.5 rounded-xl border border-border/50 bg-secondary/40 px-2 py-2 font-semibold">
      <Icon className="h-3.5 w-3.5 text-accent" /> {label}
    </div>
  );
}

function ListCard({
  icon: Icon,
  title,
  items,
  action,
}: {
  icon: typeof Zap;
  title: string;
  items?: Array<{ head: string; body: string }> | null;
  action?: React.ReactNode;
}) {
  if (!items || items.length === 0) return null;
  return (
    <article className="glass rounded-3xl p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-display text-base font-bold">
          <Icon className="h-4 w-4 text-accent" /> {title}
        </h3>
        {action}
      </div>
      <ul className="mt-3 space-y-2.5">
        {items.map((it, i) => (
          <li key={i} className="rounded-xl border border-border/50 bg-secondary/30 px-3 py-2.5">
            <p className="text-sm font-semibold">{it.head}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{it.body}</p>
          </li>
        ))}
      </ul>
    </article>
  );
}
