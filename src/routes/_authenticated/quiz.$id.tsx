import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { CheckCircle2, XCircle, Loader2, Trophy, ArrowRight, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/quiz/$id")({
  head: () => ({ meta: [{ title: "Quiz — EduNova AI" }, { name: "robots", content: "noindex" }] }),
  component: QuizPage,
});

function QuizPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [userId, setUserId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [current, setCurrent] = useState(0);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => { supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null)); }, []);

  const { data: quiz } = useQuery({
    queryKey: ["quiz", id],
    queryFn: async () => {
      const { data } = await supabase.from("quizzes").select("*, courses(slug, title)").eq("id", id).maybeSingle();
      return data;
    },
  });

  const { data: questions } = useQuery({
    queryKey: ["quiz_questions", id],
    queryFn: async () => {
      const { data } = await supabase.from("quiz_questions").select("*").eq("quiz_id", id).order("sort_order");
      return (data ?? []) as Array<{ id: string; question: string; options: string[]; correct_index: number; explanation: string }>;
    },
  });

  if (!quiz || !questions) {
    return <div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-nova" /></div>;
  }

  const q = questions[current];
  const answered = q ? answers[q.id] !== undefined : false;
  const score = questions.reduce((s, qq) => s + (answers[qq.id] === qq.correct_index ? 1 : 0), 0);

  const choose = (i: number) => {
    if (answered) return;
    setAnswers({ ...answers, [q.id]: i });
  };

  const next = async () => {
    if (current < questions.length - 1) {
      setCurrent(current + 1);
    } else {
      setSubmitted(true);
      if (userId) {
        await supabase.from("quiz_attempts").insert({ user_id: userId, quiz_id: id, score, total: questions.length });
        const earned = score * 20;
        const { data: prof } = await supabase.from("profiles").select("xp, coins").eq("id", userId).maybeSingle();
        await supabase.from("profiles").update({
          xp: (prof?.xp ?? 0) + earned,
          coins: (prof?.coins ?? 0) + score * 5,
        }).eq("id", userId);
        toast.success(`+${earned} XP earned!`);
      }
    }
  };

  if (submitted) {
    const pct = Math.round((score / questions.length) * 100);
    return (
      <main className="mx-auto flex min-h-[80vh] max-w-2xl items-center px-4 py-10">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
          className="glass-strong w-full rounded-3xl p-10 text-center shadow-elevated">
          <div className="mx-auto mb-4 inline-flex h-20 w-20 items-center justify-center rounded-full bg-gradient-nova glow-nova">
            <Trophy className="h-10 w-10 text-nova-foreground" />
          </div>
          <h1 className="font-display text-3xl font-bold">Quiz complete!</h1>
          <div className="text-gradient-nova mt-4 font-display text-6xl font-bold">{pct}%</div>
          <p className="mt-2 text-muted-foreground">
            You got <span className="font-semibold text-foreground">{score}</span> of <span className="font-semibold text-foreground">{questions.length}</span> correct.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button onClick={() => { setAnswers({}); setCurrent(0); setSubmitted(false); }}
              className="glass rounded-xl px-5 py-2.5 text-sm font-medium hover:bg-white/10">Retake</button>
            {quiz.courses && (
              <Link to="/courses/$slug" params={{ slug: quiz.courses.slug }}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-5 py-2.5 text-sm font-semibold text-nova-foreground glow-nova">
                Back to course <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </motion.div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <div className="mb-4 flex items-center justify-between text-sm">
        <div className="text-muted-foreground">Question <span className="text-foreground font-semibold">{current + 1}</span> of {questions.length}</div>
        <div className="rounded-md bg-secondary px-2 py-1 text-xs">{quiz.title}</div>
      </div>
      <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-secondary">
        <div className="h-full bg-gradient-nova transition-all" style={{ width: `${((current + 1) / questions.length) * 100}%` }} />
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={q.id}
          initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
          className="glass-strong rounded-3xl p-8 shadow-elevated">
          <h2 className="font-display text-2xl font-semibold">{q.question}</h2>
          <div className="mt-6 space-y-2">
            {q.options.map((opt, i) => {
              const picked = answers[q.id] === i;
              const isCorrect = i === q.correct_index;
              const show = answered;
              return (
                <button key={i} onClick={() => choose(i)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${
                    !answered ? "border-border bg-secondary/60 hover:border-nova hover:bg-nova/10" :
                    picked && isCorrect ? "border-emerald-500 bg-emerald-500/15" :
                    picked && !isCorrect ? "border-red-500 bg-red-500/15" :
                    isCorrect ? "border-emerald-500/60 bg-emerald-500/5" :
                    "border-border bg-secondary/40 opacity-70"
                  }`}>
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                    !answered ? "bg-secondary" :
                    isCorrect ? "bg-emerald-500 text-white" :
                    picked ? "bg-red-500 text-white" : "bg-secondary"
                  }`}>
                    {show && isCorrect ? <CheckCircle2 className="h-3.5 w-3.5" /> :
                     show && picked ? <XCircle className="h-3.5 w-3.5" /> :
                     String.fromCharCode(65 + i)}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          {answered && q.explanation && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              className="mt-5 rounded-xl border border-nova/30 bg-nova/10 p-4 text-sm">
              <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-nova">
                <Sparkles className="h-3.5 w-3.5" /> Explanation
              </div>
              {q.explanation}
            </motion.div>
          )}

          {answered && (
            <div className="mt-6 flex justify-end">
              <button onClick={next}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-5 py-2.5 text-sm font-semibold text-nova-foreground glow-nova transition hover:scale-105">
                {current === questions.length - 1 ? "See results" : "Next"} <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </main>
  );
}
