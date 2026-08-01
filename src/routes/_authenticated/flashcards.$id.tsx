import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Eye, Lightbulb, RotateCcw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { reviewFlashcard, finishFlashcardSession } from "@/lib/learning.functions";

export const Route = createFileRoute("/_authenticated/flashcards/$id")({
  head: () => ({
    meta: [
      { title: "Review flashcards — EduNova AI" },
      { name: "description", content: "Review your flashcard deck with spaced repetition and recall scoring." },
      { property: "og:title", content: "Review flashcards — EduNova AI" },
      { property: "og:description", content: "Spaced-repetition flashcard review with recall scoring." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Review,
});

const GRADES = [
  { key: "again", label: "Again", tone: "bg-destructive text-white" },
  { key: "hard", label: "Hard", tone: "bg-secondary" },
  { key: "good", label: "Good", tone: "bg-primary text-primary-foreground" },
  { key: "easy", label: "Easy", tone: "bg-accent text-white" },
] as const;

function Review() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const { data: deck, isLoading } = useQuery({
    queryKey: ["deck", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("flashcard_decks")
        .select("id, title, flashcards(id, front, back, hint, sort_order, due_date, correct_count, wrong_count)")
        .eq("id", id)
        .maybeSingle();
      return data;
    },
  });

  const cards = useMemo(
    () => [...(deck?.flashcards ?? [])].sort((a, b) => a.sort_order - b.sort_order),
    [deck],
  );
  const card = cards[index];

  const grade = async (g: (typeof GRADES)[number]["key"]) => {
    if (!card || busy) return;
    setBusy(true);
    try {
      await reviewFlashcard({ data: { cardId: card.id, grade: g } });
      const next = reviewed + 1;
      setReviewed(next);
      if (index + 1 >= cards.length) {
        const r = await finishFlashcardSession({ data: { reviewed: next } });
        if (r.xpAwarded) toast.success(`Session complete · +${r.xpAwarded} XP · +${r.coins ?? 0} coins`);
        setDone(true);
      } else {
        setIndex((i) => i + 1);
        setFlipped(false);
        setShowHint(false);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save review");
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
      </main>
    );
  }

  if (!deck || cards.length === 0) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="font-semibold">This deck is empty.</p>
        <Link to="/flashcards" className="mt-4 inline-block text-sm text-primary underline">
          Back to decks
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center gap-3">
        <Link
          to="/flashcards"
          className="grid h-9 w-9 place-items-center rounded-xl border border-border/60 hover:bg-hover"
          aria-label="Back to decks"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-xl font-bold">{deck.title}</h1>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-gradient-nova transition-all"
              style={{ width: `${(Math.min(index, cards.length) / cards.length) * 100}%` }}
            />
          </div>
        </div>
        <span className="text-xs font-semibold text-muted-foreground">
          {Math.min(index + 1, cards.length)}/{cards.length}
        </span>
      </div>

      {done ? (
        <section className="glass rounded-3xl p-8 text-center">
          <h2 className="font-display text-2xl font-bold">Deck complete</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            You reviewed {reviewed} card{reviewed === 1 ? "" : "s"}. Cards you found hard will come
            back sooner.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => {
                setIndex(0);
                setFlipped(false);
                setReviewed(0);
                setDone(false);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-border/60 px-4 py-2.5 text-sm font-semibold hover:bg-hover"
            >
              <RotateCcw className="h-4 w-4" /> Review again
            </button>
            <button
              onClick={() => navigate({ to: "/flashcards" })}
              className="rounded-xl bg-gradient-nova px-4 py-2.5 text-sm font-bold text-nova-foreground glow-nova"
            >
              Back to decks
            </button>
          </div>
        </section>
      ) : (
        <>
          <button
            onClick={() => setFlipped((f) => !f)}
            className="glass grid min-h-[260px] w-full place-items-center rounded-3xl p-8 text-center transition hover:bg-hover"
          >
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {flipped ? "Answer" : "Question"}
              </span>
              <p className="mt-3 font-display text-xl font-bold leading-snug">
                {flipped ? card.back : card.front}
              </p>
              {!flipped && showHint && card.hint && (
                <p className="mt-4 text-xs text-accent">Hint: {card.hint}</p>
              )}
              {!flipped && (
                <span className="mt-6 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Eye className="h-3.5 w-3.5" /> Tap to reveal
                </span>
              )}
            </div>
          </button>

          {!flipped && card.hint && !showHint && (
            <button
              onClick={() => setShowHint(true)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-border/60 px-3 py-2 text-xs font-semibold hover:bg-hover"
            >
              <Lightbulb className="h-3.5 w-3.5" /> Show hint
            </button>
          )}

          {flipped && (
            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {GRADES.map((g) => (
                <button
                  key={g.key}
                  onClick={() => grade(g.key)}
                  disabled={busy}
                  className={`rounded-xl px-3 py-3 text-sm font-bold transition disabled:opacity-50 ${g.tone}`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}
