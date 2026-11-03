import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { submitQuizAttempt } from "@/lib/quiz.functions";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import {
  CheckCircle2,
  XCircle,
  Loader2,
  Trophy,
  ArrowRight,
  Sparkles,
  Timer,
  Play,
  RotateCw,
  Coins,
  Zap,
  Award,
} from "lucide-react";


export const Route = createFileRoute("/_authenticated/quiz/$id")({
  head: () => ({
    meta: [
      { name: "description", content: "Test your course knowledge and review your quiz results." },
      { property: "og:title", content: "Quiz — EduNova AI" },
      { property: "og:description", content: "Test your course knowledge and review your quiz results." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },{ title: "Quiz — EduNova AI" }, { name: "robots", content: "noindex" }],
  }),
  component: QuizPage,
});

// ---------- Types ----------
type QType = "mcq" | "true_false" | "fill_blank" | "match_pairs" | "code";

interface Question {
  id: string;
  question: string;
  question_type: QType;
  options: string[] | null;
  // Non-answer metadata only (from quiz_questions_safe view):
  pairs: Array<{ left: string }> | null;
  match_options: string[] | null;
  starter_code: string | null;
  language: string | null;
}

// Per-question reveal returned by the server after submit
interface Reveal {
  question_id: string;
  is_correct: boolean;
  correct_index: number | null;
  correct_answer: { answers?: string[]; expected_output?: string } | null;
  pairs: Array<{ left: string; right: string }> | null;
  explanation: string | null;
}

interface SubmitResult {
  attempt_id: string;
  score: number;
  total: number;
  earned_xp: number;
  earned_coins: number;
  results: Reveal[];
}

type Answer =
  | { type: "mcq" | "true_false"; index: number }
  | { type: "fill_blank"; text: string }
  | { type: "match_pairs"; mapping: Record<string, string> } // left -> right
  | { type: "code"; code: string };

// ---------- Display helpers (post-submit, uses server-provided reveal) ----------
function humanAnswer(q: Question, a: Answer | undefined): string {
  if (!a) return "(no answer)";
  if (a.type === "mcq" || a.type === "true_false") {
    return q.options?.[a.index] ?? String(a.index);
  }
  if (a.type === "fill_blank") return a.text || "(blank)";
  if (a.type === "match_pairs")
    return Object.entries(a.mapping).map(([l, r]) => `${l} → ${r}`).join(", ");
  if (a.type === "code") return a.code;
  return "";
}

function correctHuman(q: Question, r: Reveal | undefined): string {
  if (!r) return "";
  if (q.question_type === "mcq" || q.question_type === "true_false") {
    return q.options?.[r.correct_index ?? 0] ?? "";
  }
  if (q.question_type === "fill_blank") return (r.correct_answer?.answers ?? []).join(" / ");
  if (q.question_type === "match_pairs")
    return (r.pairs ?? []).map((p) => `${p.left} → ${p.right}`).join(", ");
  if (q.question_type === "code") return r.correct_answer?.expected_output ?? "";
  return "";
}

// ---------- Component ----------
function QuizPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [userId, setUserId] = useState<string | null>(null);
  const [phase, setPhase] = useState<"start" | "playing" | "review">("start");
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [remaining, setRemaining] = useState<number>(0);
  const [aiExpl, setAiExpl] = useState<Record<string, string>>({});
  const [aiLoading, setAiLoading] = useState<string | null>(null);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const startTs = useRef<number>(0);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const { data: quiz } = useQuery({
    queryKey: ["quiz", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("quizzes")
        .select("*, courses(slug, title)")
        .eq("id", id)
        .maybeSingle();
      return data as
        | (Record<string, unknown> & {
            title: string;
            description: string | null;
            time_limit_seconds: number;
            xp_reward: number;
            coin_reward: number;
            courses: { slug: string; title: string } | null;
          })
        | null;
    },
  });

  const { data: questions } = useQuery({
    queryKey: ["quiz_questions_safe", id],
    queryFn: async () => {
      // Read from the safe view — answer columns are not exposed to the client.
      const { data } = await (supabase as unknown as {
        from: (t: string) => {
          select: (c: string) => {
            eq: (col: string, val: string) => {
              order: (col: string) => Promise<{ data: unknown[] | null }>;
            };
          };
        };
      })
        .from("quiz_questions_safe")
        .select("*")
        .eq("quiz_id", id)
        .order("sort_order");
      return (data ?? []) as unknown as Question[];
    },
  });

  const revealMap = useMemo(() => {
    const m: Record<string, Reveal> = {};
    result?.results.forEach((r) => (m[r.question_id] = r));
    return m;
  }, [result]);

  // Timer
  useEffect(() => {
    if (phase !== "playing" || !quiz) return;
    const iv = window.setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          window.clearInterval(iv);
          submit();
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, quiz?.id]);

  if (!quiz || !questions) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-nova" />
      </div>
    );
  }

  const total = questions.length;
  const score = result?.score ?? 0;

  const startQuiz = () => {
    setAnswers({});
    setCurrent(0);
    setAiExpl({});
    setResult(null);
    setRemaining(quiz.time_limit_seconds);
    startTs.current = Date.now();
    setPhase("playing");
  };

  const submitQuizAttemptFn = useServerFn(submitQuizAttempt);
  const submit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setPhase("review");
    if (!userId) {
      setSubmitting(false);
      return;
    }
    const timeTaken = Math.round((Date.now() - startTs.current) / 1000);
    try {
      const data = await submitQuizAttemptFn({
        data: {
          quizId: id,
          answers: JSON.parse(JSON.stringify(answers)),
          timeTakenSeconds: timeTaken,
        },
      });
      setResult(data as unknown as SubmitResult);
      toast.success(`+${data.earned_xp} XP · +${data.earned_coins} coins`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not submit quiz");
    } finally {
      setSubmitting(false);
    }
  };


  const askAi = async (q: Question) => {
    setAiLoading(q.id);
    try {
      const reveal = revealMap[q.id];
      const { data: sess } = await supabase.auth.getSession();
      const res = await fetch("/api/quiz-explain", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(sess.session ? { Authorization: `Bearer ${sess.session.access_token}` } : {}),
        },
        body: JSON.stringify({
          question: q.question,
          user_answer: humanAnswer(q, answers[q.id]),
          correct_answer: correctHuman(q, reveal),
          was_correct: reveal?.is_correct ?? false,

        }),
      });
      const data = (await res.json()) as { explanation?: string };
      setAiExpl((prev) => ({ ...prev, [q.id]: data.explanation ?? "" }));
    } catch {
      toast.error("AI explanation failed");
    } finally {
      setAiLoading(null);
    }
  };

  // ---------- START ----------
  if (phase === "start") {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-strong rounded-3xl p-10 text-center shadow-elevated"
        >
          <div className="mx-auto mb-6 inline-flex h-20 w-20 items-center justify-center rounded-full bg-gradient-nova glow-nova">
            <Award className="h-10 w-10 text-nova-foreground" />
          </div>
          <h1 className="font-display text-4xl font-bold">{quiz.title}</h1>
          {quiz.description && (
            <p className="mx-auto mt-3 max-w-md text-muted-foreground">{quiz.description}</p>
          )}
          <div className="mt-8 grid grid-cols-3 gap-3">
            <StatTile icon={<Timer className="h-4 w-4" />} label="Time" value={`${Math.round(quiz.time_limit_seconds / 60)} min`} />
            <StatTile icon={<Sparkles className="h-4 w-4" />} label="Questions" value={`${total}`} />
            <StatTile icon={<Zap className="h-4 w-4" />} label="Reward" value={`${quiz.xp_reward} XP`} />
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              onClick={startQuiz}
              disabled={total === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-6 py-3 text-sm font-semibold text-nova-foreground glow-nova transition hover:scale-105 disabled:opacity-50"
            >
              <Play className="h-4 w-4" /> Start quiz
            </button>
            <Link
              to="/leaderboard"
              className="inline-flex items-center gap-2 rounded-xl glass px-6 py-3 text-sm font-medium hover:bg-white/10"
            >
              <Trophy className="h-4 w-4" /> Leaderboard
            </Link>
          </div>
          {total === 0 && (
            <p className="mt-4 text-xs text-red-400">This quiz has no questions yet.</p>
          )}
        </motion.div>
      </main>
    );
  }

  // ---------- REVIEW ----------
  if (phase === "review") {
    const pct = Math.round((score / total) * 100);
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-strong mb-6 rounded-3xl p-8 text-center shadow-elevated"
        >
          <div className="mx-auto mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-gradient-nova glow-nova">
            <Trophy className="h-8 w-8 text-nova-foreground" />
          </div>
          <div className="text-gradient-nova font-display text-6xl font-bold">{pct}%</div>
          <p className="mt-2 text-muted-foreground">
            {score} of {total} correct
          </p>
          <div className="mt-4 flex justify-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-nova/15 px-3 py-1 text-nova">
              <Zap className="h-3 w-3" /> +{Math.round(quiz.xp_reward * (score / total))} XP
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 text-amber-400">
              <Coins className="h-3 w-3" /> +{Math.round(quiz.coin_reward * (score / total))}
            </span>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={startQuiz}
              className="inline-flex items-center gap-2 rounded-xl glass px-5 py-2.5 text-sm font-medium hover:bg-white/10"
            >
              <RotateCw className="h-4 w-4" /> Retry
            </button>
            {quiz.courses && (
              <Link
                to="/courses/$slug"
                params={{ slug: quiz.courses.slug }}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-5 py-2.5 text-sm font-semibold text-nova-foreground glow-nova"
              >
                Back to course <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            <button
              onClick={() => navigate({ to: "/leaderboard" })}
              className="inline-flex items-center gap-2 rounded-xl glass px-5 py-2.5 text-sm font-medium hover:bg-white/10"
            >
              <Trophy className="h-4 w-4" /> Leaderboard
            </button>
          </div>
        </motion.div>

        {/* Review each question */}
        <div className="space-y-4">
          {questions.map((q, i) => {
            const reveal = revealMap[q.id];
            const ok = reveal?.is_correct ?? false;
            return (
              <div key={q.id} className="glass rounded-2xl p-5">
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                      ok ? "bg-emerald-500/20 text-emerald-400" : "bg-red-500/20 text-red-400"
                    }`}
                  >
                    {ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-muted-foreground">
                      Question {i + 1} · {q.question_type.replace("_", " ")}
                    </div>
                    <div className="mt-1 font-medium">{q.question}</div>
                    <div className="mt-3 grid gap-1.5 text-sm">
                      <div className="text-muted-foreground">
                        Your answer:{" "}
                        <span className={ok ? "text-emerald-400" : "text-red-400"}>
                          {humanAnswer(q, answers[q.id])}
                        </span>
                      </div>
                      {!ok && (
                        <div className="text-muted-foreground">
                          Correct: <span className="text-emerald-400">{correctHuman(q, reveal)}</span>
                        </div>
                      )}
                    </div>
                    {reveal?.explanation && (
                      <div className="mt-3 rounded-lg border border-nova/25 bg-nova/10 p-3 text-xs">
                        {reveal.explanation}
                      </div>
                    )}
                    {aiExpl[q.id] ? (
                      <div className="mt-3 rounded-lg border border-cyber/30 bg-cyber/5 p-3 text-xs">
                        <div className="mb-1 flex items-center gap-1.5 font-semibold text-cyber">
                          <Sparkles className="h-3 w-3" /> AI tutor
                        </div>
                        <div className="prose prose-sm prose-invert max-w-none">
                          <ReactMarkdown>{aiExpl[q.id]}</ReactMarkdown>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => askAi(q)}
                        disabled={aiLoading === q.id}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-lg glass px-3 py-1.5 text-xs hover:bg-white/10 disabled:opacity-50"
                      >
                        {aiLoading === q.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Sparkles className="h-3 w-3" />
                        )}
                        Explain with AI
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </main>
    );
  }

  // ---------- PLAYING ----------
  const q = questions[current];
  const answer = answers[q.id];
  const canNext = !!answer;
  const timePct = (remaining / quiz.time_limit_seconds) * 100;
  const timeLow = remaining < 30;

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      {/* Timer + progress */}
      <div className="mb-4 flex items-center justify-between text-sm">
        <div className="text-muted-foreground">
          Question <span className="font-semibold text-foreground">{current + 1}</span> of {total}
        </div>
        <div
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-mono font-semibold ${
            timeLow ? "bg-red-500/20 text-red-400 animate-pulse" : "bg-secondary text-foreground"
          }`}
        >
          <Timer className="h-3.5 w-3.5" />
          {formatTime(remaining)}
        </div>
      </div>
      <div className="mb-2 h-1 overflow-hidden rounded-full bg-secondary">
        <div
          className="h-full bg-gradient-nova transition-all"
          style={{ width: `${((current + 1) / total) * 100}%` }}
        />
      </div>
      <div className="mb-6 h-0.5 overflow-hidden rounded-full bg-secondary/50">
        <div
          className={`h-full transition-all ${timeLow ? "bg-red-500" : "bg-cyber"}`}
          style={{ width: `${timePct}%` }}
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={q.id}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          className="glass-strong rounded-3xl p-8 shadow-elevated"
        >
          <div className="mb-2 inline-block rounded-md bg-nova/15 px-2 py-0.5 text-xs font-medium uppercase tracking-wide text-nova">
            {q.question_type.replace("_", " ")}
          </div>
          <h2 className="font-display text-2xl font-semibold leading-tight">{q.question}</h2>

          <div className="mt-6">
            <QuestionInput
              q={q}
              answer={answer}
              onChange={(a) => setAnswers({ ...answers, [q.id]: a })}
            />
          </div>

          <div className="mt-6 flex justify-between">
            <button
              onClick={() => setCurrent(Math.max(0, current - 1))}
              disabled={current === 0}
              className="rounded-xl glass px-4 py-2 text-sm hover:bg-white/10 disabled:opacity-40"
            >
              Back
            </button>
            {current === total - 1 ? (
              <button
                onClick={submit}
                disabled={!canNext}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-5 py-2.5 text-sm font-semibold text-nova-foreground glow-nova transition hover:scale-105 disabled:opacity-50"
              >
                Submit <Trophy className="h-4 w-4" />
              </button>
            ) : (
              <button
                onClick={() => setCurrent(current + 1)}
                disabled={!canNext}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-5 py-2.5 text-sm font-semibold text-nova-foreground glow-nova transition hover:scale-105 disabled:opacity-50"
              >
                Next <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </main>
  );
}

// ---------- Per-type input ----------
function QuestionInput({
  q,
  answer,
  onChange,
}: {
  q: Question;
  answer: Answer | undefined;
  onChange: (a: Answer) => void;
}) {
  if (q.question_type === "mcq" || q.question_type === "true_false") {
    const opts = q.options ?? [];
    const picked =
      answer && (answer.type === "mcq" || answer.type === "true_false") ? answer.index : -1;
    return (
      <div className="space-y-2">
        {opts.map((opt, i) => (
          <button
            key={i}
            onClick={() => onChange({ type: q.question_type as "mcq" | "true_false", index: i })}
            className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${
              picked === i
                ? "border-nova bg-nova/15"
                : "border-border bg-secondary/60 hover:border-nova/60 hover:bg-nova/5"
            }`}
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                picked === i ? "bg-nova text-nova-foreground" : "bg-secondary"
              }`}
            >
              {String.fromCharCode(65 + i)}
            </span>
            <span>{opt}</span>
          </button>
        ))}
      </div>
    );
  }

  if (q.question_type === "fill_blank") {
    const val = answer?.type === "fill_blank" ? answer.text : "";
    return (
      <input
        type="text"
        value={val}
        onChange={(e) => onChange({ type: "fill_blank", text: e.target.value })}
        placeholder="Type your answer..."
        className="w-full rounded-xl border border-border bg-secondary/60 px-4 py-3 text-base outline-none transition focus:border-nova focus:bg-nova/5"
        autoFocus
      />
    );
  }

  if (q.question_type === "match_pairs") {
    const pairs = q.pairs ?? [];
    const rights = q.match_options ?? [];
    const mapping = answer?.type === "match_pairs" ? answer.mapping : {};
    return (
      <div className="space-y-2">
        {pairs.map((p) => (
          <div
            key={p.left}
            className="flex items-center gap-3 rounded-xl border border-border bg-secondary/60 p-3"
          >
            <div className="flex-1 text-sm font-medium">{p.left}</div>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
            <select
              value={mapping[p.left] ?? ""}
              onChange={(e) =>
                onChange({
                  type: "match_pairs",
                  mapping: { ...mapping, [p.left]: e.target.value },
                })
              }
              className="min-w-[140px] rounded-lg border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-nova"
            >
              <option value="">Pick one...</option>
              {rights.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    );
  }

  if (q.question_type === "code") {
    const val = answer?.type === "code" ? answer.code : q.starter_code ?? "";
    return (
      <div>
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="rounded-md bg-secondary px-2 py-0.5 font-mono uppercase tracking-wide text-muted-foreground">
            {q.language ?? "code"}
          </span>
        </div>
        <textarea
          value={val}
          onChange={(e) => onChange({ type: "code", code: e.target.value })}
          rows={6}
          className="w-full rounded-xl border border-border bg-[#0a0a12] px-4 py-3 font-mono text-sm text-cyber outline-none focus:border-nova"
          spellCheck={false}
        />
        <p className="mt-2 text-xs text-muted-foreground">
          Write your solution. We grade it on submission.
        </p>
      </div>
    );
  }

  return null;
}

function StatTile({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-secondary/40 p-3">
      <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        {icon}
        {label}
      </div>
      <div className="mt-1 font-display text-lg font-semibold">{value}</div>
    </div>
  );
}

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}
