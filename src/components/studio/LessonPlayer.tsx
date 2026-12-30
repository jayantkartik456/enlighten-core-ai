import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Captions,
  CaptionsOff,
  Check,
  Download,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Star,
  Volume2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { StudioLesson } from "@/lib/studio-lessons";
import { splitSentences } from "@/lib/studio-lessons";
import { LessonVisual } from "./LessonVisuals";
import { useNarrator } from "./useNarrator";

export type PlayerMode = "guided" | "explore" | "challenge";

interface CheckState {
  selected: number | null;
  correct: boolean;
  wrongFirstTry: boolean;
}

export function LessonPlayer({
  lesson,
  mode,
  studentName,
  initialScene = 0,
  onExit,
  onFinish,
  onProgress,
  onChallenge,
}: {
  lesson: StudioLesson;
  mode: PlayerMode;
  studentName?: string;
  initialScene?: number;
  onExit: () => void;
  onFinish: (xpEarned: number, completed: boolean) => void;
  onProgress: (sceneIndex: number) => void;
  onChallenge: () => void;
}) {
  const narrator = useNarrator();
  const [sceneIdx, setSceneIdx] = useState(() =>
    Math.min(Math.max(0, initialScene), Math.max(0, lesson.scenes.length - 1)),
  );
  const [captionsOn, setCaptionsOn] = useState(true);
  const [visited, setVisited] = useState<number[]>([sceneIdx]);
  const [checks, setChecks] = useState<Record<string, CheckState>>({});
  const [xp, setXp] = useState(0);
  const [enlarged, setEnlarged] = useState(false);
  const [finished, setFinished] = useState(false);
  const [rating, setRating] = useState(0);
  const [selectedKeyword, setSelectedKeyword] = useState<string | null>(null);
  const [personalNotes, setPersonalNotes] = useState("");
  const finishedRef = useRef(false);
  const xpAwardedRef = useRef<Set<string>>(new Set());
  const sceneIdxRef = useRef(sceneIdx);
  sceneIdxRef.current = sceneIdx;

  const scene = lesson.scenes[sceneIdx];
  const sentences = useMemo(() => splitSentences(scene?.narration ?? ""), [scene]);
  const activeSentence = narrator.speaking ? narrator.sentenceIndex : -1;

  const goToScene = (idx: number, autoplayNarration: boolean) => {
    const clamped = Math.min(Math.max(0, idx), lesson.scenes.length - 1);
    narrator.stop();
    setSceneIdx(clamped);
    setVisited((v) => (v.includes(clamped) ? v : [...v, clamped]));
    setSelectedKeyword(null);
    onProgress(clamped);
    if (autoplayNarration && mode === "guided") {
      const s = splitSentences(lesson.scenes[clamped].narration);
      // Small delay so the new scene paints before narration starts.
      window.setTimeout(() => {
        narrator.play(s, narrator.rate, 0, {
          onEnd: () => {
            // Auto-advance in guided mode unless a quick check is waiting.
            const sc = lesson.scenes[sceneIdxRef.current];
            if (sc?.check && !checks[sc.id]?.correct) return;
            if (sceneIdxRef.current < lesson.scenes.length - 1) {
              const next = sceneIdxRef.current + 1;
              setSceneIdx(next);
              setVisited((v) => (v.includes(next) ? v : [...v, next]));
              onProgress(next);
              window.setTimeout(() => {
                narrator.play(splitSentences(lesson.scenes[next].narration), narrator.rate, 0, {});
              }, 700);
            }
          },
        });
      }, 350);
    }
  };

  // Autoplay on mount in guided mode.
  useEffect(() => {
    if (mode === "guided" && sentences.length) {
      const t = window.setTimeout(() => narrator.play(sentences, 1, 0, {}), 500);
      return () => window.clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => narrator.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const playCurrent = () => {
    narrator.play(sentences, narrator.rate, 0, {});
  };

  const togglePlay = () => {
    if (narrator.speaking && !narrator.paused) narrator.pause();
    else if (narrator.paused) narrator.resume();
    else playCurrent();
  };

  const nextScene = () => {
    if (sceneIdx >= lesson.scenes.length - 1) {
      narrator.stop();
      setFinished(true);
      if (!finishedRef.current) {
        finishedRef.current = true;
        onFinish(xp, true);
      }
      return;
    }
    goToScene(sceneIdx + 1, true);
  };

  const prevScene = () => {
    if (sceneIdx > 0) goToScene(sceneIdx - 1, false);
  };

  const answerCheck = (optIdx: number) => {
    if (!scene?.check) return;
    const prev = checks[scene.id];
    if (prev?.correct) return;
    const correct = optIdx === scene.check.answer;
    setChecks((c) => ({
      ...c,
      [scene.id]: {
        selected: optIdx,
        correct,
        wrongFirstTry: prev?.wrongFirstTry ?? !correct,
      },
    }));
    if (correct) {
      narrator.stop();
      if (!xpAwardedRef.current.has(scene.id)) {
        xpAwardedRef.current.add(scene.id);
        setXp((v) => v + 10);
      }
      toast.success("Correct! +10 XP");
    }
  };

  const checkState = scene?.check ? checks[scene.id] : undefined;
  const revisionScenes = lesson.scenes.filter((s) => checks[s.id]?.wrongFirstTry);

  const notesText = useMemo(() => {
    const lines: string[] = [`# ${lesson.title} — Lesson Notes`, ""];
    for (const idx of [...visited].sort((a, b) => a - b)) {
      const s = lesson.scenes[idx];
      if (!s) continue;
      lines.push(`## ${idx + 1}. ${s.heading}`, ...s.bullets.map((b) => `- ${b}`));
      if (s.formula) lines.push(`- Formula: ${s.formula}`);
      if (s.keywords?.length)
        lines.push(...s.keywords.map((k) => `- **${k.word}**: ${k.definition}`));
      lines.push("");
    }
    if (personalNotes.trim()) lines.push("## My notes", personalNotes.trim());
    return lines.join("\n");
  }, [lesson, visited, personalNotes]);

  const downloadNotes = () => {
    const blob = new Blob([notesText], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${lesson.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-notes.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const currentCaption = captionsOn
    ? scene
      ? narrator.speaking || narrator.paused
        ? (sentences[narrator.sentenceIndex] ?? sentences[0] ?? "")
        : (sentences[0] ?? "")
      : ""
    : "";

  if (finished) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="glass-strong rounded-3xl p-6 text-center shadow-elevated sm:p-8">
          <span className="text-5xl">{lesson.emoji}</span>
          <h2 className="mt-3 font-display text-2xl font-bold sm:text-3xl">
            Lesson complete{studentName ? `, ${studentName}` : ""}!
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {lesson.title} • +{xp} XP from quick checks • {visited.length}/{lesson.scenes.length}{" "}
            sections visited
          </p>
          <div
            className="mt-4 flex items-center justify-center gap-1"
            aria-label="Rate this lesson"
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                aria-label={`${n} star${n > 1 ? "s" : ""}`}
                className="rounded-md p-1 transition hover:scale-110"
              >
                <Star
                  className={`h-7 w-7 ${n <= rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`}
                />
              </button>
            ))}
          </div>
          {rating > 0 && (
            <p className="mt-1 text-xs text-muted-foreground">
              Thanks for rating this lesson {rating}/5!
            </p>
          )}
        </div>

        <div className="glass rounded-2xl p-5">
          <h3 className="font-display text-base font-bold">Lesson recap</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed">
            {lesson.recap.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          {lesson.formulas.length > 0 && (
            <>
              <h4 className="mt-4 text-sm font-bold">Key formulas</h4>
              <p className="mt-1 font-mono text-sm">{lesson.formulas.join("  •  ")}</p>
            </>
          )}
          {revisionScenes.length > 0 && (
            <>
              <h4 className="mt-4 text-sm font-bold">Worth revising</h4>
              <p className="mt-1 text-sm text-muted-foreground">
                You missed a first attempt in: {revisionScenes.map((s) => s.heading).join(", ")}.
                Replay those sections below.
              </p>
            </>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setFinished(false);
              finishedRef.current = false;
              setChecks({});
              xpAwardedRef.current.clear();
              setXp(0);
              goToScene(0, true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold hover:border-nova"
          >
            <RotateCcw className="h-4 w-4" /> Replay lesson
          </button>
          <button
            type="button"
            onClick={downloadNotes}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold hover:border-nova"
          >
            <Download className="h-4 w-4" /> Download notes
          </button>
          <button
            type="button"
            onClick={onChallenge}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-nova px-4 py-2.5 text-sm font-semibold text-nova-foreground"
          >
            🏆 Chapter Challenge
          </button>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold hover:border-nova"
          >
            <ArrowLeft className="h-4 w-4" /> Continue learning
          </button>
        </div>
      </div>
    );
  }

  if (!scene) return null;

  const isPlaying = narrator.speaking && !narrator.paused;

  return (
    <div className="space-y-3">
      {/* Player top bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card px-3 py-2 shadow-card">
        <button
          type="button"
          onClick={() => {
            narrator.stop();
            onExit();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold hover:border-nova"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Chapters
        </button>
        <span className="min-w-0 truncate text-sm font-medium">
          {lesson.subject} · {lesson.bookLabel} · {sceneIdx + 1} of {lesson.scenes.length}
        </span>
        <span className="ml-auto flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-600">
            <Star className="h-3.5 w-3.5" /> {xp} XP
          </span>
          <span className="rounded-full border border-border px-2.5 py-1 text-xs font-semibold">
            {mode === "guided"
              ? "Guided lesson"
              : mode === "explore"
                ? "My own pace"
                : "Chapter Challenge"}
          </span>
        </span>
      </div>

      {mode === "challenge" && (
        <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
          🏆 <strong>Chapter Challenge:</strong> work through the sections and answer each quick
          check to earn XP.
        </p>
      )}

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Main teaching column */}
        <div className="min-w-0 space-y-3">
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
            <div className="relative aspect-[16/9] max-h-[380px] w-full">
              <LessonVisual lesson={lesson} step={sceneIdx} />
              <button
                type="button"
                onClick={() => setEnlarged(true)}
                className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg bg-white/90 px-2.5 py-1.5 text-xs font-semibold text-slate-800 shadow hover:bg-white"
              >
                <Maximize2 className="h-3.5 w-3.5" /> Enlarge
              </button>
            </div>
            <div className="p-4 sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-widest text-nova">
                {String(sceneIdx + 1).padStart(2, "0")} — {scene.pathLabel}
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold sm:text-3xl">{scene.heading}</h2>
              <div className="mt-4 space-y-2.5">
                {scene.bullets.map((b, i) => {
                  const active =
                    isPlaying &&
                    Math.min(i, sentences.length - 1) ===
                      Math.min(activeSentence, sentences.length - 1) &&
                    i <= Math.max(activeSentence, 0);
                  const current =
                    isPlaying && i === Math.min(activeSentence, scene.bullets.length - 1);
                  return (
                    <div
                      key={b}
                      className={`flex gap-3 rounded-xl border-l-4 px-4 py-3 text-[15px] leading-relaxed transition ${
                        current
                          ? "border-l-emerald-500 bg-emerald-500/10 font-medium"
                          : active
                            ? "border-l-emerald-300 bg-emerald-500/5"
                            : "border-l-transparent bg-muted/40"
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${current ? "bg-emerald-500 text-white" : "bg-card text-muted-foreground"}`}
                      >
                        {i + 1}
                      </span>
                      <span>{b}</span>
                    </div>
                  );
                })}
              </div>
              {scene.formula && (
                <p className="mt-4 rounded-xl bg-slate-900 px-4 py-3 font-mono text-sm font-semibold text-emerald-300">
                  {scene.formula}
                </p>
              )}
              {scene.keywords && scene.keywords.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Key words — tap to hear &amp; define
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {scene.keywords.map((k) => (
                      <button
                        key={k.word}
                        type="button"
                        onClick={() => {
                          setSelectedKeyword(selectedKeyword === k.word ? null : k.word);
                          narrator.speakOnce(`${k.word}. ${k.definition}`, narrator.rate);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                          selectedKeyword === k.word
                            ? "border-nova bg-nova/20"
                            : "border-border bg-card hover:border-nova"
                        }`}
                      >
                        <Volume2 className="h-3.5 w-3.5 text-nova" /> {k.word}
                      </button>
                    ))}
                  </div>
                  {selectedKeyword && (
                    <div className="mt-2 rounded-xl border border-nova/30 bg-nova/5 p-3 text-sm">
                      {(() => {
                        const k = scene.keywords.find((x) => x.word === selectedKeyword);
                        if (!k) return null;
                        return (
                          <>
                            <p>
                              <strong>{k.word}:</strong> {k.definition}
                            </p>
                            <p className="mt-1 text-muted-foreground">
                              <em>Example:</em> {k.example}
                            </p>
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}

              {scene.check && (
                <div className="mt-5 rounded-2xl border border-nova/30 bg-nova/5 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-nova">Quick check</p>
                  <p className="mt-1.5 font-medium">{scene.check.question}</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {scene.check.options.map((opt, i) => {
                      const isSelected = checkState?.selected === i;
                      const isAnswer = i === scene.check!.answer;
                      const showCorrect = checkState?.correct && isAnswer;
                      const showWrong = isSelected && checkState && !checkState.correct;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={checkState?.correct}
                          onClick={() => answerCheck(i)}
                          className={`rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition ${
                            showCorrect
                              ? "border-emerald-500 bg-emerald-500/15"
                              : showWrong
                                ? "border-red-400 bg-red-500/10"
                                : "border-border bg-card hover:border-nova"
                          }`}
                        >
                          {String.fromCharCode(65 + i)}. {opt}
                        </button>
                      );
                    })}
                  </div>
                  {checkState && (
                    <p
                      className={`mt-3 text-sm ${checkState.correct ? "font-medium text-emerald-600" : "text-red-500"}`}
                    >
                      {checkState.correct ? "✓ Correct! " : "Not quite — try again. "}
                      {checkState.correct ? scene.check.explain : ""}
                    </p>
                  )}
                  {checkState?.correct && (
                    <p className="mt-1 text-sm text-muted-foreground">{scene.check.explain}</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Narration bar */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-slate-900 px-3 py-3 text-white shadow-elevated">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-nova text-lg"
              title="Your EduNova tutor"
            >
              🧑‍🏫
            </span>
            <div className="min-w-[220px] flex-1">
              {captionsOn ? (
                <p className="text-sm leading-snug" aria-live="polite">
                  {currentCaption || "Press play and listen along…"}
                </p>
              ) : (
                <p className="text-sm italic text-white/60">Captions off — sound only</p>
              )}
            </div>
            <button
              type="button"
              onClick={prevScene}
              disabled={sceneIdx === 0}
              className="rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold transition hover:bg-white/20 disabled:opacity-40"
            >
              ← Back
            </button>
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-bold text-white transition hover:bg-emerald-400"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {isPlaying ? "Pause" : narrator.paused ? "Resume" : "Play"}
            </button>
            <button
              type="button"
              onClick={playCurrent}
              title="Replay this section"
              aria-label="Replay section"
              className="rounded-lg bg-white/10 p-2 transition hover:bg-white/20"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextScene}
              className="rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold transition hover:bg-white/20"
            >
              {sceneIdx >= lesson.scenes.length - 1 ? "Finish ✓" : "Next →"}
            </button>
            <label className="flex items-center gap-1.5 text-xs text-white/70">
              Speed
              <select
                value={narrator.rate}
                onChange={(e) => {
                  const r = Number(e.target.value);
                  narrator.setRate(r);
                  if (narrator.speaking) narrator.play(sentences, r, narrator.sentenceIndex, {});
                }}
                className="rounded-lg bg-white/10 px-2 py-1.5 text-sm text-white outline-none"
                aria-label="Narration speed"
              >
                {[0.75, 1, 1.25, 1.5].map((r) => (
                  <option key={r} value={r} className="text-slate-900">
                    {r}×
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => setCaptionsOn((v) => !v)}
              aria-pressed={captionsOn}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-2 text-xs font-semibold transition hover:bg-white/20"
            >
              {captionsOn ? <Captions className="h-4 w-4" /> : <CaptionsOff className="h-4 w-4" />}
              CC {captionsOn ? "on" : "off"}
            </button>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-gradient-nova transition-all duration-500"
              style={{
                width: `${((sceneIdx + (narrator.speaking ? (narrator.sentenceIndex + 1) / Math.max(1, sentences.length) : 0)) / lesson.scenes.length) * 100}%`,
              }}
            />
          </div>
        </div>

        {/* Right column: Today's Path + Notes */}
        <div className="space-y-3">
          <div className="rounded-2xl border border-dashed border-border bg-card p-4">
            <h3 className="font-display text-sm font-bold">Today’s Path</h3>
            <ol className="mt-2 space-y-1.5">
              {lesson.scenes.map((s, i) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => goToScene(i, mode === "explore")}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition ${
                      i === sceneIdx
                        ? "bg-nova/15 font-semibold"
                        : visited.includes(i)
                          ? "text-muted-foreground hover:bg-muted/60"
                          : "text-muted-foreground hover:bg-muted/60"
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${visited.includes(i) && i !== sceneIdx ? "bg-emerald-500 text-white" : i === sceneIdx ? "bg-gradient-nova text-nova-foreground" : "bg-muted"}`}
                    >
                      {visited.includes(i) && i !== sceneIdx ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        i + 1
                      )}
                    </span>
                    <span className="truncate">{s.pathLabel}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold">Lesson notes</h3>
              <span className="flex gap-1.5">
                <button
                  type="button"
                  onClick={downloadNotes}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1.5 text-xs font-medium hover:border-nova"
                >
                  <Download className="h-3.5 w-3.5" /> Export
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(notesText);
                      toast.success("Notes copied");
                    } catch {
                      toast.error("Copy failed — use Export instead.");
                    }
                  }}
                  className="rounded-lg border border-border px-2 py-1.5 text-xs font-medium hover:border-nova"
                >
                  Copy
                </button>
              </span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Auto-built from sections you visit. Add your own below — it saves into the export.
            </p>
            <div className="mt-2 max-h-64 space-y-2 overflow-y-auto rounded-xl bg-muted/40 p-3 text-[13px] leading-relaxed">
              {[...visited]
                .sort((a, b) => a - b)
                .map((idx) => {
                  const s = lesson.scenes[idx];
                  if (!s) return null;
                  return (
                    <div key={s.id}>
                      <p className="font-bold">
                        {idx + 1}. {s.heading}
                      </p>
                      <ul className="list-disc pl-4 text-muted-foreground">
                        {s.bullets.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                      {s.formula && <p className="mt-0.5 font-mono text-xs">{s.formula}</p>}
                    </div>
                  );
                })}
            </div>
            <textarea
              value={personalNotes}
              onChange={(e) => setPersonalNotes(e.target.value)}
              placeholder="Add your own notes…"
              rows={3}
              className="mt-2 w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-nova"
              aria-label="Your personal notes"
            />
          </div>
        </div>
      </div>

      {enlarged && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged diagram"
        >
          <div className="w-full max-w-4xl rounded-2xl bg-card p-4 shadow-elevated">
            <div className="mb-2 flex items-center justify-between">
              <p className="font-display font-bold">{scene.heading} — diagram</p>
              <button
                type="button"
                onClick={() => setEnlarged(false)}
                aria-label="Close enlarged view"
                className="rounded-lg border border-border p-1.5 hover:border-nova"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="aspect-[16/9] w-full overflow-auto">
              <LessonVisual lesson={lesson} step={sceneIdx} />
            </div>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {scene.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
