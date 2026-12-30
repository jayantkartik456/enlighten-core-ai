import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Hand,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Send,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import type { StudioLesson } from "@/lib/studio-lessons";
import { splitSentences } from "@/lib/studio-lessons";
import { supabase } from "@/integrations/supabase/client";
import { apiFetch } from "@/lib/api-client";
import { readAiTextStream } from "@/lib/ai-stream";
import { LessonVisual } from "./LessonVisuals";
import { useNarrator, useSpeechInput } from "./useNarrator";

export interface TutorPersona {
  id: string;
  name: string;
  emoji: string;
  style: string;
  description: string;
  pitch: number;
  rate: number;
  sample: string;
}

/** Original EduNova AI tutor personalities (not copied from any platform). */
export const TUTOR_PERSONAS: TutorPersona[] = [
  {
    id: "nova",
    name: "Nova",
    emoji: "🌟",
    style: "Friendly & patient",
    description: "Warm, encouraging, never rushes you. Great for first-time learners.",
    pitch: 1.1,
    rate: 1,
    sample: "Hi! I'm Nova. We'll go step by step together — stop me anytime and ask.",
  },
  {
    id: "arun",
    name: "Prof. Arun",
    emoji: "🎓",
    style: "Professional & structured",
    description: "Clear headings, logical steps, exam-ready clarity.",
    pitch: 0.9,
    rate: 0.95,
    sample: "Good day. I teach in structured steps: concept, example, then practice.",
  },
  {
    id: "zoya",
    name: "Zoya",
    emoji: "⚡",
    style: "Energetic & encouraging",
    description: "High energy, lots of examples and quick wins to keep momentum.",
    pitch: 1.2,
    rate: 1.1,
    sample: "Hey hey! Ready? We're going to crack this topic — let's go!",
  },
  {
    id: "kabir",
    name: "Kabir",
    emoji: "🌙",
    style: "Calm & detailed",
    description: "Slow, deep explanations for tricky ideas. Nothing skipped.",
    pitch: 0.85,
    rate: 0.9,
    sample: "Take a breath. We'll explore this slowly, piece by piece.",
  },
];

const PERSONA_KEY = "edunova-studio-tutor-persona";
const STATUS_CYCLE = ["Writing…", "Drawing it for you…", "Visualizing…", "Explaining…"];

type Phase = "setup" | "live" | "ended";
type ChatMsg = { role: "user" | "assistant"; text: string };

export function AiClassroom({
  lesson,
  initialPersonaId,
  onExit,
  onFinish,
}: {
  lesson: StudioLesson;
  initialPersonaId?: string;
  onExit: () => void;
  onFinish: (xpEarned: number) => void;
}) {
  const [phase, setPhase] = useState<Phase>("setup");
  const [persona, setPersona] = useState<TutorPersona>(() => {
    const stored =
      initialPersonaId ||
      (typeof window !== "undefined" ? localStorage.getItem(PERSONA_KEY) : null);
    return TUTOR_PERSONAS.find((p) => p.id === stored) ?? TUTOR_PERSONAS[0];
  });
  const [examLabel, setExamLabel] = useState("");
  const [mode, setMode] = useState<"interactive" | "lecture">("interactive");
  const [sceneIdx, setSceneIdx] = useState(0);
  const [status, setStatus] = useState("");
  const [caption, setCaption] = useState("");
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [rating, setRating] = useState(0);
  const [checkSel, setCheckSel] = useState<number | null>(null);
  const [checkDone, setCheckDone] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const finishedRef = useRef(false);

  const narrator = useNarrator({ pitch: persona.pitch });
  const scene = lesson.scenes[sceneIdx];
  const sentences = useMemo(() => splitSentences(scene?.narration ?? ""), [scene]);

  const speech = useSpeechInput((text) => setInput((prev) => (prev ? `${prev} ${text}` : text)));

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat]);

  useEffect(() => {
    return () => narrator.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const playScene = (idx: number) => {
    const s = lesson.scenes[idx];
    if (!s) return;
    setSceneIdx(idx);
    setCheckSel(null);
    setCheckDone(false);
    setStatus(STATUS_CYCLE[0]);
    const lines = splitSentences(s.narration);
    narrator.play(lines, persona.rate, 0, {
      onSentence: (i) => {
        setStatus(STATUS_CYCLE[Math.min(i, STATUS_CYCLE.length - 1)]);
        setCaption(lines[i] ?? "");
      },
      onEnd: () => {
        setStatus("");
        setCaption(lines[lines.length - 1] ?? "");
        if (mode === "interactive" && s.check) {
          setChat((c) => [
            ...c,
            { role: "assistant", text: "Quick check — answer when you're ready!" },
          ]);
        }
      },
    });
  };

  const startLesson = () => {
    try {
      localStorage.setItem(PERSONA_KEY, persona.id);
    } catch {
      /* ignore */
    }
    setPhase("live");
    setChat([
      {
        role: "assistant",
        text: `Hi, I'm ${persona.name}! ${persona.style} teaching — we'll cover ${lesson.title} today. Ask me anything by voice or text.`,
      },
    ]);
    window.setTimeout(() => playScene(0), 400);
  };

  const advance = () => {
    narrator.stop();
    if (sceneIdx >= lesson.scenes.length - 1) {
      endLesson();
      return;
    }
    playScene(sceneIdx + 1);
  };

  const endLesson = () => {
    narrator.stop();
    setPhase("ended");
    if (!finishedRef.current) {
      finishedRef.current = true;
      onFinish(lesson.xp);
    }
  };

  const localReply = (raw: string): string | null => {
    const t = raw.toLowerCase();
    const s = scene;
    if (!s) return null;
    if (/(again|repeat|say that)/.test(t)) {
      narrator.stop();
      playScene(sceneIdx);
      return "Of course — here it is again.";
    }
    if (/(simpler|easier|explain simply|don't understand|confused)/.test(t)) {
      return s.simpler ?? `Simply put: ${s.bullets[0] ?? s.heading}`;
    }
    if (/(another example|example)/.test(t)) {
      return (
        s.example ?? `Here's another way to see it: ${s.bullets[1] ?? s.bullets[0] ?? s.heading}`
      );
    }
    if (/(why)/.test(t)) {
      return s.why ?? `Because of this key point: ${s.bullets[0] ?? ""}`;
    }
    if (/(diagram|this picture|explain this)/.test(t)) {
      return `Looking at the diagram: ${s.bullets.join(" ")}`;
    }
    if (/(which part|label)/.test(t) && s.keywords?.length) {
      return s.keywords.map((k) => `${k.word} — ${k.definition}`).join(" ");
    }
    return null;
  };

  const ask = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || busy) return;
    setInput("");
    narrator.pause();
    setChat((c) => [...c, { role: "user", text }]);
    setBusy(true);
    setStatus("Thinking…");

    const local = localReply(text);
    if (local) {
      setChat((c) => [...c, { role: "assistant", text: local }]);
      setCaption(local);
      setStatus("");
      setBusy(false);
      narrator.speakOnce(local, persona.rate);
      return;
    }

    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error("Please sign in to use the AI classroom tutor.");
      const context = `[You are ${persona.name}, a ${persona.style.toLowerCase()} EduNova AI tutor teaching a live classroom lesson "${lesson.title}" (${lesson.subject}). Current section: "${scene?.heading}". Narration so far: ${scene?.narration} Key points: ${scene?.bullets.join(" ")}. Answer the student in 2-3 short spoken sentences, warm and clear, staying on this lesson. If they ask something off-topic, briefly answer then guide them back. Student: ${text}]`;
      const res = await apiFetch("/api/ai-tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ messages: [{ role: "user", content: context }], web: false }),
      });
      if (!res.ok || !res.body) throw new Error(`Tutor unavailable (${res.status})`);
      setChat((c) => [...c, { role: "assistant", text: "" }]);
      let finalText = "";
      await readAiTextStream(res.body, (partial) => {
        finalText = partial;
        setChat((c) => {
          const copy = [...c];
          copy[copy.length - 1] = { role: "assistant", text: partial };
          return copy;
        });
      });
      setCaption(finalText);
      narrator.speakOnce(finalText, persona.rate);
    } catch {
      const fallback =
        scene?.simpler ??
        `Great question! On "${scene?.heading}": ${scene?.bullets[0] ?? ""} Ask me for an example or simpler explanation and I'll show you another way.`;
      setChat((c) => [...c, { role: "assistant", text: fallback }]);
      setCaption(fallback);
      narrator.speakOnce(fallback, persona.rate);
    } finally {
      setStatus("");
      setBusy(false);
    }
  };

  const answerCheck = (optIdx: number) => {
    if (!scene?.check || checkDone) return;
    setCheckSel(optIdx);
    if (optIdx === scene.check.answer) {
      setCheckDone(true);
      const msg = `Correct! ${scene.check.explain}`;
      setChat((c) => [...c, { role: "assistant", text: msg }]);
      narrator.speakOnce(msg, persona.rate);
      toast.success("Correct! +10 XP");
    } else {
      toast.error("Not quite — look at the board again and try once more.");
    }
  };

  /* ---------------------------------------------------------- setup phase */
  if (phase === "setup") {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:border-nova"
        >
          <ArrowLeft className="h-4 w-4" /> Back to lessons
        </button>
        <div className="glass-strong rounded-3xl p-6 shadow-elevated sm:p-8">
          <h2 className="font-display text-2xl font-bold">Meet your tutor</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Lesson: <strong className="text-foreground">{lesson.title}</strong> • {lesson.subject}{" "}
            {lesson.classLabel ? `• ${lesson.classLabel}` : ""}
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {TUTOR_PERSONAS.map((p) => (
              <div
                key={p.id}
                className={`rounded-2xl border p-4 transition ${persona.id === p.id ? "border-nova bg-nova/10" : "border-border bg-card/60 hover:border-nova/50"}`}
              >
                <button
                  type="button"
                  onClick={() => setPersona(p)}
                  className="w-full text-left"
                  aria-pressed={persona.id === p.id}
                >
                  <span className="flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-nova text-2xl">
                      {p.emoji}
                    </span>
                    <span>
                      <span className="block font-display font-bold">{p.name}</span>
                      <span className="block text-xs font-medium text-nova">{p.style}</span>
                    </span>
                    {persona.id === p.id && <Check className="ml-auto h-5 w-5 text-nova" />}
                  </span>
                  <span className="mt-2 block text-xs leading-relaxed text-muted-foreground">
                    {p.description}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => narrator.speakOnce(p.sample, p.rate)}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold hover:border-nova"
                >
                  <Play className="h-3.5 w-3.5" /> Hear {p.name}
                </button>
              </div>
            ))}
          </div>

          <label className="mt-5 block text-sm font-medium" htmlFor="classroom-exam">
            Which exam or board is this for?{" "}
            <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <select
            id="classroom-exam"
            value={examLabel}
            onChange={(e) => setExamLabel(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-nova sm:max-w-sm"
          >
            <option value="">General learning</option>
            <option value="CBSE Class 10 Board Exam">CBSE Class 10 Board Exam</option>
            <option value="CBSE Class 12 Board Exam">CBSE Class 12 Board Exam</option>
            <option value="ICSE Class 10">ICSE Class 10</option>
            <option value="Cambridge IGCSE">Cambridge IGCSE</option>
            <option value="School exam / homework">School exam / homework</option>
          </select>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div
              className="inline-flex rounded-full border border-border bg-card p-1"
              role="group"
              aria-label="Teaching mode"
            >
              {(["interactive", "lecture"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  aria-pressed={mode === m}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition ${mode === m ? "bg-gradient-nova text-nova-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {m}
                </button>
              ))}
            </div>
            <span className="text-xs text-muted-foreground">
              {mode === "interactive"
                ? "Tutor asks questions and checks you as you go."
                : "Continuous narration, board fills in as I teach."}
            </span>
          </div>

          <button
            type="button"
            onClick={startLesson}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-nova px-5 py-3 text-sm font-bold text-nova-foreground sm:w-auto"
          >
            <Play className="h-4 w-4" /> Start classroom with {persona.name}
          </button>
        </div>
      </div>
    );
  }

  /* ---------------------------------------------------------- ended phase */
  if (phase === "ended") {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="glass-strong rounded-3xl p-6 text-center shadow-elevated sm:p-8">
          <span className="text-5xl">{persona.emoji}</span>
          <h2 className="mt-3 font-display text-2xl font-bold">How was this lesson?</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {lesson.title} with {persona.name}
            {examLabel ? ` • ${examLabel}` : ""} • +{lesson.xp} XP
          </p>
          <div className="mt-4 flex items-center justify-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                aria-label={`${n} stars`}
                className="rounded-md p-1 transition hover:scale-110"
              >
                <Star
                  className={`h-8 w-8 ${n <= rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`}
                />
              </button>
            ))}
          </div>
          <div className="glass mt-5 rounded-2xl p-4 text-left">
            <h3 className="font-display text-sm font-bold">Lesson recap</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed">
              {lesson.recap.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                finishedRef.current = false;
                setPhase("live");
                setSceneIdx(0);
                window.setTimeout(() => playScene(0), 300);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold hover:border-nova"
            >
              <RotateCcw className="h-4 w-4" /> Replay lesson
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    `${lesson.title}\n\n${lesson.recap.map((r) => `• ${r}`).join("\n")}`,
                  );
                  toast.success("Lesson recap copied — share it anywhere!");
                } catch {
                  toast.error("Copy failed in this browser.");
                }
              }}
              className="rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold hover:border-nova"
            >
              Share recap
            </button>
            <button
              type="button"
              onClick={onExit}
              className="rounded-xl bg-gradient-nova px-4 py-2.5 text-sm font-semibold text-nova-foreground"
            >
              Continue learning
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------------ live phase */
  const handwritten = {
    fontFamily: "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive",
  } as const;
  const isPlaying = narrator.speaking && !narrator.paused;

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-3xl border border-border bg-[#FFFDF4] shadow-elevated">
        {/* Classroom top bar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-amber-900/10 px-3 py-2">
          <button
            type="button"
            onClick={() => {
              narrator.stop();
              onExit();
            }}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-slate-700 hover:bg-amber-100"
          >
            <ArrowLeft className="h-4 w-4" /> Exit
          </button>
          <span className="flex items-center gap-1 text-sm text-slate-600">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.1).toFixed(2)))}
              className="rounded-md px-2 py-1 hover:bg-amber-100"
              aria-label="Zoom out"
            >
              −
            </button>
            <span className="w-12 text-center text-xs font-semibold">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.8, +(z + 0.1).toFixed(2)))}
              className="rounded-md px-2 py-1 hover:bg-amber-100"
              aria-label="Zoom in"
            >
              +
            </button>
          </span>
          <span className="hidden truncate text-sm font-semibold text-slate-800 md:inline">
            {lesson.title}
            {examLabel ? <span className="font-normal text-slate-500"> • {examLabel}</span> : null}
          </span>
          <span className="ml-auto flex items-center gap-2">
            <span
              className="inline-flex rounded-full bg-amber-100 p-1"
              role="group"
              aria-label="Classroom mode"
            >
              {(["interactive", "lecture"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  aria-pressed={mode === m}
                  className={`rounded-full px-3 py-1 text-xs font-bold capitalize transition ${mode === m ? "bg-white text-slate-900 shadow" : "text-slate-500"}`}
                >
                  {m}
                </button>
              ))}
            </span>
            <select
              value={narrator.rate}
              onChange={(e) => narrator.setRate(Number(e.target.value))}
              aria-label="Tutor speed"
              className="rounded-lg border border-amber-900/15 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 outline-none"
            >
              {[0.75, 1, 1.25, 1.5].map((r) => (
                <option key={r} value={r}>
                  {r}×
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={endLesson}
              className="rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-700"
            >
              End Lesson
            </button>
          </span>
        </div>

        {/* Board */}
        <div className="relative min-h-[380px] p-4 sm:p-6" style={{ fontSize: `${zoom * 16}px` }}>
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <div className="min-w-0">
              <h2 className="text-3xl font-bold text-slate-900" style={handwritten}>
                {scene?.heading}
              </h2>
              <div className="mt-3 space-y-2.5">
                {scene?.boardLines.map((line, i) => (
                  <p
                    key={`${sceneIdx}-${i}`}
                    className="text-xl leading-snug text-slate-800"
                    style={handwritten}
                  >
                    {line}
                  </p>
                ))}
                {scene?.formula && (
                  <p className="rounded-xl bg-slate-900 px-3 py-2 font-mono text-sm font-semibold text-emerald-300">
                    {scene.formula}
                  </p>
                )}
              </div>
              {status && (
                <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-amber-700 shadow-sm">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" /> {status}
                </p>
              )}
              {scene?.check && (
                <div className="mt-4 max-w-md rounded-2xl border border-amber-900/15 bg-white/80 p-3.5 shadow-sm">
                  <p className="text-xs font-bold uppercase tracking-wide text-amber-700">
                    Quick Check
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-800">{scene.check.question}</p>
                  <div className="mt-2 space-y-1.5">
                    {scene.check.options.map((opt, i) => {
                      const isSel = checkSel === i;
                      const isAns = i === scene.check!.answer;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => answerCheck(i)}
                          className={`block w-full rounded-lg border px-3 py-2 text-left text-sm transition ${
                            checkDone && isAns
                              ? "border-emerald-500 bg-emerald-50 font-semibold"
                              : isSel && !checkDone
                                ? "border-red-400 bg-red-50"
                                : "border-slate-200 bg-white hover:border-amber-400"
                          }`}
                        >
                          {String.fromCharCode(65 + i)}) {opt}
                        </button>
                      );
                    })}
                  </div>
                  {checkDone && (
                    <p className="mt-2 text-xs text-emerald-700">{scene.check.explain}</p>
                  )}
                </div>
              )}
            </div>
            <div className="relative min-w-0">
              <div className="aspect-[16/9] overflow-hidden rounded-2xl shadow-sm">
                <LessonVisual lesson={lesson} step={sceneIdx} />
              </div>
              {/* Today's Path */}
              <div className="absolute -top-2 right-2 max-w-[230px] rounded-xl border-2 border-dashed border-slate-400/60 bg-white/85 p-2.5 backdrop-blur-sm">
                <p className="text-xs font-bold text-slate-700">Today’s Path</p>
                <ol className="mt-1 space-y-0.5">
                  {lesson.scenes.map((s, i) => (
                    <li
                      key={s.id}
                      className={`truncate text-xs ${i === sceneIdx ? "font-bold text-slate-900" : i < sceneIdx ? "text-emerald-700" : "text-slate-500"}`}
                    >
                      {i + 1}. {s.pathLabel} {i < sceneIdx ? "✓" : ""}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>

        {/* Caption + chat actions */}
        <div className="border-t border-amber-900/10 bg-white/60 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-nova text-xl"
              title={persona.name}
            >
              {persona.emoji}
            </span>
            <p
              className="min-w-[200px] flex-1 text-sm leading-snug text-slate-800"
              aria-live="polite"
            >
              {caption || chat[chat.length - 1]?.text || "Let's begin!"}
            </p>
            <span className="flex gap-1.5">
              {[
                { label: "Ask", action: "Explain the main idea in one line." },
                { label: "Explain this", action: "Explain this diagram step by step." },
                { label: "Simpler", action: "Explain that more simply." },
                { label: "Example", action: "Give me another example." },
                { label: "Copy", action: "__copy__" },
              ].map((b) => (
                <button
                  key={b.label}
                  type="button"
                  onClick={async () => {
                    if (b.action === "__copy__") {
                      try {
                        await navigator.clipboard.writeText(scene?.boardLines.join("\n") ?? "");
                        toast.success("Board text copied");
                      } catch {
                        toast.error("Copy failed in this browser.");
                      }
                      return;
                    }
                    void ask(b.action);
                  }}
                  className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-amber-500"
                >
                  {b.label}
                </button>
              ))}
            </span>
          </div>
          <div className="mt-2 flex max-h-28 flex-wrap items-center gap-2 overflow-y-auto">
            {chat.map((m, i) => (
              <p
                key={i}
                className={`max-w-full rounded-2xl px-3 py-1.5 text-xs leading-relaxed ${
                  m.role === "user" ? "bg-slate-900 text-white" : "bg-amber-100 text-slate-800"
                }`}
              >
                {m.text}
              </p>
            ))}
            <div ref={chatEndRef} />
          </div>
        </div>

        {/* Input row */}
        <div className="flex items-center gap-2 border-t border-amber-900/10 bg-white px-3 py-2.5">
          <button
            type="button"
            onClick={() =>
              isPlaying
                ? narrator.pause()
                : narrator.paused
                  ? narrator.resume()
                  : playScene(sceneIdx)
            }
            aria-label={isPlaying ? "Pause tutor" : "Play tutor"}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white transition hover:bg-slate-700"
          >
            {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          </button>
          <form
            className="flex flex-1 items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void ask();
            }}
          >
            <div className="flex flex-1 items-center gap-2 rounded-full border border-slate-300 bg-[#FFFDF4] px-4 py-1">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  speech.listening ? "Listening… speak now" : "Type a message, or tap the mic…"
                }
                disabled={busy}
                className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-slate-800 outline-none placeholder:text-slate-400"
                aria-label="Ask the tutor"
              />
              <button
                type="button"
                onClick={speech.toggle}
                aria-label={speech.listening ? "Stop voice input" : "Ask by voice"}
                title={
                  speech.supported ? "Ask by voice" : "Voice input not supported in this browser"
                }
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
                  speech.listening
                    ? "bg-red-500 text-white"
                    : "bg-red-500/90 text-white hover:bg-red-500"
                }`}
              >
                {speech.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
            </div>
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send message"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-nova text-nova-foreground transition disabled:opacity-40"
            >
              <Send className="h-5 w-5" />
            </button>
          </form>
          <button
            type="button"
            onClick={() => {
              narrator.pause();
              setStatus("Listening to you… ask me anything");
              toast.info(`${persona.name} is listening — type or speak your question.`);
            }}
            aria-label="Raise hand — pause and ask"
            title="Raise hand (pause tutor)"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 transition hover:border-amber-500"
          >
            <Hand className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={advance}
            className="shrink-0 rounded-full bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-700"
          >
            {sceneIdx >= lesson.scenes.length - 1 ? "Finish →" : "Next →"}
          </button>
        </div>
      </div>
      {scene?.check && !checkDone && mode === "lecture" && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          Lecture mode: quick checks are hidden until Interactive mode.
        </p>
      )}
    </div>
  );
}
