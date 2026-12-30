import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { splitSentences } from "@/lib/studio-lessons";

interface PlayOptions {
  onSentence?: (index: number) => void;
  onEnd?: () => void;
}

function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  return (
    voices.find((v) => v.lang?.toLowerCase().startsWith("en-in")) ||
    voices.find((v) => /google us english/i.test(v.name)) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith("en")) ||
    voices[0] ||
    null
  );
}

/**
 * Narration engine shared by the guided player and the AI classroom.
 * Speaks sentence-by-sentence (so captions can highlight per sentence),
 * supports pause/resume/replay, and falls back to a timed "simulated voice"
 * when speech synthesis is unavailable or fails — lessons always progress.
 */
export function useNarrator(opts?: { pitch?: number }) {
  const pitchRef = useRef(opts?.pitch ?? 1);
  pitchRef.current = opts?.pitch ?? 1;

  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [sentenceIndex, setSentenceIndex] = useState(0);
  const [rate, setRate] = useState(1);

  const sentencesRef = useRef<string[]>([]);
  const timerRef = useRef<number | null>(null);
  const callbacksRef = useRef<PlayOptions>({});
  const runIdRef = useRef(0);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    setSupported(true);
    const load = () => {
      voiceRef.current = pickVoice(window.speechSynthesis.getVoices());
    };
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", load);
      runIdRef.current += 1;
      window.speechSynthesis.cancel();
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const clearTimer = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const finishRun = useCallback((runId: number) => {
    if (runId !== runIdRef.current) return;
    setSpeaking(false);
    setPaused(false);
    callbacksRef.current.onEnd?.();
  }, []);

  /** Timed fallback when TTS is unavailable/fails: advances sentence by sentence. */
  const playSimulated = useCallback(
    (sentences: string[], startIndex: number, rateValue: number, runId: number) => {
      let i = startIndex;
      const step = () => {
        if (runId !== runIdRef.current) return;
        if (i >= sentences.length) {
          finishRun(runId);
          return;
        }
        setSentenceIndex(i);
        callbacksRef.current.onSentence?.(i);
        const words = sentences[i].split(/\s+/).length;
        const ms = Math.max(1400, (words / (2.4 * rateValue)) * 1000);
        timerRef.current = window.setTimeout(() => {
          i += 1;
          step();
        }, ms);
      };
      step();
    },
    [finishRun],
  );

  const play = useCallback(
    (sentences: string[], rateValue = rate, startIndex = 0, options?: PlayOptions) => {
      const clean = sentences.map((s) => s.trim()).filter(Boolean);
      if (!clean.length) return;
      callbacksRef.current = options ?? {};
      const runId = ++runIdRef.current;
      clearTimer();
      sentencesRef.current = clean;
      setRate(rateValue);
      setSpeaking(true);
      setPaused(false);
      setSentenceIndex(startIndex);

      if (!("speechSynthesis" in window)) {
        playSimulated(clean, startIndex, rateValue, runId);
        return;
      }

      try {
        window.speechSynthesis.cancel();
        let failed = false;
        let endedCount = 0;
        const total = clean.length - startIndex;
        for (let idx = startIndex; idx < clean.length; idx++) {
          const utt = new SpeechSynthesisUtterance(clean[idx]);
          utt.rate = rateValue;
          utt.pitch = pitchRef.current;
          utt.volume = 1;
          utt.lang = voiceRef.current?.lang || "en-IN";
          if (voiceRef.current) utt.voice = voiceRef.current;
          const captured = idx;
          utt.onstart = () => {
            if (runId !== runIdRef.current) return;
            setSentenceIndex(captured);
            callbacksRef.current.onSentence?.(captured);
          };
          utt.onend = () => {
            if (runId !== runIdRef.current) return;
            endedCount += 1;
            if (endedCount >= total) finishRun(runId);
          };
          utt.onerror = (event) => {
            const err = String(event?.error || "");
            if (err === "canceled" || err === "interrupted") return;
            if (!failed) {
              failed = true;
              // Real TTS failed mid-lesson: degrade gracefully to timed captions.
              try {
                window.speechSynthesis.cancel();
              } catch {
                /* ignore */
              }
              playSimulated(clean, startIndex, rateValue, runId);
            }
          };
          window.speechSynthesis.speak(utt);
        }
      } catch {
        playSimulated(clean, startIndex, rateValue, runId);
      }
    },
    [finishRun, playSimulated, rate],
  );

  const pause = useCallback(() => {
    if ("speechSynthesis" in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      setPaused(true);
    }
  }, []);

  const resume = useCallback(() => {
    if ("speechSynthesis" in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setPaused(false);
    }
  }, []);

  const stop = useCallback(() => {
    runIdRef.current += 1;
    clearTimer();
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* ignore */
      }
    }
    setSpeaking(false);
    setPaused(false);
  }, []);

  /** One-off speech (key words, persona voice preview). Never throws. */
  const speakOnce = useCallback((text: string, rateValue = 1) => {
    const clean = text.trim();
    if (!clean) return;
    if (!("speechSynthesis" in window)) {
      toast.info("Speech isn’t available in this browser.");
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(clean);
      utt.rate = rateValue;
      utt.pitch = pitchRef.current;
      utt.lang = voiceRef.current?.lang || "en-IN";
      if (voiceRef.current) utt.voice = voiceRef.current;
      utt.onerror = (event) => {
        const err = String(event?.error || "");
        if (err && err !== "canceled" && err !== "interrupted") {
          toast.error("Couldn’t play audio in this browser.");
        }
      };
      window.speechSynthesis.speak(utt);
    } catch {
      toast.error("Couldn’t play audio in this browser.");
    }
  }, []);

  const replay = useCallback(() => {
    if (sentencesRef.current.length) play(sentencesRef.current, rate, 0, callbacksRef.current);
  }, [play, rate]);

  return {
    supported,
    speaking,
    paused,
    sentenceIndex,
    rate,
    setRate,
    play,
    pause,
    resume,
    stop,
    replay,
    speakOnce,
    sentences: sentencesRef.current,
  };
}

/** Minimal SpeechRecognition shape (not in Microsoft's lib.dom). */
interface SpeechRecognitionLikeEvent {
  resultIndex?: number;
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionLikeEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

/** Speech-to-text hook: toggles the microphone, appends transcripts via callback. */
export function useSpeechInput(onText: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  useEffect(() => {
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    setSupported(true);
    const rec: SpeechRecognitionLike = new Ctor();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = "en-IN";
    rec.onresult = (event) => {
      let transcript = "";
      for (let i = event.resultIndex ?? 0; i < event.results.length; i++) {
        transcript += event.results[i][0]?.transcript ?? "";
      }
      transcript = transcript.trim();
      if (transcript) onTextRef.current(transcript);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    return () => {
      try {
        rec.stop();
      } catch {
        /* not started */
      }
      recRef.current = null;
    };
  }, []);

  const toggle = useCallback(() => {
    const rec = recRef.current;
    if (!rec) {
      toast.info("Voice input isn’t supported in this browser — type your message instead.");
      return;
    }
    if (listening) {
      try {
        rec.stop();
      } catch {
        /* ignore */
      }
      setListening(false);
      return;
    }
    try {
      rec.lang = "en-IN";
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      toast.error("Couldn’t start the microphone. Check the browser permission prompt.");
    }
  }, [listening]);

  return { supported, listening, toggle };
}

export { splitSentences };
