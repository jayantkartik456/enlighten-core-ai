import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Layers, Sparkles, Loader2, Trash2, Play, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { apiFetch } from "@/lib/api-client";
import { saveFlashcardDeck, deleteFlashcardDeck } from "@/lib/learning.functions";

export const Route = createFileRoute("/_authenticated/flashcards/")({
  head: () => ({
    meta: [
      { title: "AI Flashcards — EduNova AI" },
      {
        name: "description",
        content:
          "Turn any lesson or note into flashcards in one click, then review with spaced repetition and recall scoring.",
      },
      { property: "og:title", content: "AI Flashcards — EduNova AI" },
      {
        property: "og:description",
        content: "One-click flashcards from any lesson, with spaced-repetition recall scoring.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: FlashcardDecks,
});

function FlashcardDecks() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState(12);
  const [lessonId, setLessonId] = useState("");
  const [busy, setBusy] = useState(false);

  const { data: decks, isLoading } = useQuery({
    queryKey: ["decks"],
    queryFn: async () => {
      const { data } = await supabase
        .from("flashcard_decks")
        .select("id, title, source, created_at, flashcards(id, due_date, correct_count, wrong_count)")
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const { data: lessons } = useQuery({
    queryKey: ["lesson-options"],
    queryFn: async () => {
      const { data } = await supabase
        .from("lessons")
        .select("id, title, content, course_id, courses(title)")
        .order("sort_order", { ascending: true })
        .limit(300);
      return data ?? [];
    },
  });

  const generate = async () => {
    const lesson = lessons?.find((l) => l.id === lessonId);
    const finalTopic = lesson ? lesson.title : topic.trim();
    if (!finalTopic) {
      toast.error("Pick a lesson or type a topic");
      return;
    }
    setBusy(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const res = await apiFetch("/api/flashcards", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(sess.session ? { Authorization: `Bearer ${sess.session.access_token}` } : {}),
        },
        body: JSON.stringify({ topic: finalTopic, content: lesson?.content, count }),
      });
      if (!res.ok) throw new Error(await res.text().catch(() => "AI failed"));
      const payload = (await res.json()) as {
        title: string;
        cards: Array<{ front: string; back: string; hint?: string }>;
      };
      const cards = (payload.cards ?? []).filter((c) => c.front && c.back);
      if (cards.length === 0) throw new Error("AI returned no cards — try again");

      const r = await saveFlashcardDeck({
        data: {
          title: payload.title || finalTopic,
          source: lesson ? "lesson" : "topic",
          lessonId: lesson?.id ?? null,
          courseId: lesson?.course_id ?? null,
          cards,
        },
      });
      await qc.invalidateQueries({ queryKey: ["decks"] });
      setOpen(false);
      setTopic("");
      setLessonId("");
      toast.success(`${r.count} cards ready · +20 XP`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not generate flashcards");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (deckId: string) => {
    try {
      await deleteFlashcardDeck({ data: { deckId } });
      await qc.invalidateQueries({ queryKey: ["decks"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete deck");
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header className="mb-8 flex flex-wrap items-center gap-4">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-nova glow-nova">
          <Layers className="h-6 w-6 text-nova-foreground" />
        </div>
        <div className="flex-1">
          <h1 className="font-display text-3xl font-bold">AI Flashcards</h1>
          <p className="text-sm text-muted-foreground">
            One click from lesson to deck — reviewed with spaced repetition.
          </p>
        </div>
        <button
          onClick={() => setOpen((o) => !o)}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-4 py-2.5 text-sm font-bold text-nova-foreground glow-nova"
        >
          <Plus className="h-4 w-4" /> New deck
        </button>
      </header>

      {open && (
        <section className="glass mb-8 rounded-3xl p-6">
          <h2 className="font-display text-lg font-bold">Generate a deck</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm">
              <span className="font-semibold">From a lesson</span>
              <select
                value={lessonId}
                onChange={(e) => setLessonId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              >
                <option value="">— none —</option>
                {(lessons ?? []).map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.courses?.title ? `${l.courses.title} · ` : ""}
                    {l.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="font-semibold">…or any topic</span>
              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                disabled={!!lessonId}
                placeholder="e.g. Ohm's law and circuits"
                className="mt-1.5 w-full rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm outline-none focus:border-primary disabled:opacity-50"
              />
            </label>
            <label className="text-sm sm:col-span-2">
              <span className="font-semibold">Cards: {count}</span>
              <input
                type="range"
                min={5}
                max={30}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="mt-3 w-full accent-primary"
              />
            </label>
          </div>
          <button
            onClick={generate}
            disabled={busy}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-5 py-3 text-sm font-bold text-nova-foreground glow-nova disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {busy ? "Writing cards…" : "Generate flashcards"}
          </button>
        </section>
      )}

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading decks…
        </div>
      ) : (decks?.length ?? 0) === 0 ? (
        <div className="glass grid place-items-center rounded-3xl py-20 text-center">
          <div>
            <Layers className="mx-auto h-10 w-10 text-muted-foreground" />
            <p className="mt-3 font-semibold">No decks yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Generate your first deck from any lesson in one click.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {decks!.map((d) => {
            const cards = d.flashcards ?? [];
            const due = cards.filter((c) => c.due_date <= today).length;
            const attempts = cards.reduce((s, c) => s + c.correct_count + c.wrong_count, 0);
            const correct = cards.reduce((s, c) => s + c.correct_count, 0);
            const recall = attempts ? Math.round((correct / attempts) * 100) : null;
            return (
              <article key={d.id} className="glass rounded-2xl p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-base font-bold">{d.title}</h3>
                  <button
                    onClick={() => remove(d.id)}
                    aria-label="Delete deck"
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="rounded-full bg-secondary px-2 py-1 font-semibold">
                    {cards.length} cards
                  </span>
                  <span
                    className={`rounded-full px-2 py-1 font-semibold ${
                      due > 0 ? "bg-accent/15 text-accent" : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {due} due
                  </span>
                  {recall !== null && (
                    <span className="rounded-full bg-secondary px-2 py-1 font-semibold">
                      {recall}% recall
                    </span>
                  )}
                </div>
                <Link
                  to="/flashcards/$id"
                  params={{ id: d.id }}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-4 py-2.5 text-xs font-bold text-nova-foreground glow-nova"
                >
                  <Play className="h-3.5 w-3.5" /> Review
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
