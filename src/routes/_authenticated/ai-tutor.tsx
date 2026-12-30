import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  Send,
  Sparkles,
  Bot,
  User,
  Loader2,
  Globe,
  Search,
  Paperclip,
  X,
  Volume2,
  VolumeX,
  Square,
  Mic,
  MicOff,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { readAiTextStream } from "@/lib/ai-stream";
import { apiFetch } from "@/lib/api-client";
import { extractTextFromFile, isReadableFile } from "@/lib/file-text";

type Msg = { role: "user" | "assistant"; content: string };

type TutorSearch = { q?: string; web?: boolean };

export const Route = createFileRoute("/_authenticated/ai-tutor")({
  head: () => ({
    meta: [
      {
        name: "description",
        content: "Discuss your learning questions with your EduNova AI tutor.",
      },
      { property: "og:title", content: "AI Tutor — EduNova AI" },
      {
        property: "og:description",
        content: "Discuss your learning questions with your EduNova AI tutor.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "AI Tutor — EduNova AI" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): TutorSearch => ({
    q: typeof search.q === "string" && search.q.trim() ? search.q.slice(0, 6000) : undefined,
    web:
      search.web === undefined
        ? undefined
        : search.web === true || search.web === "1" || search.web === "true",
  }),
  component: AiTutor,
});

const SUGGESTIONS = [
  "Explain recursion with a simple example",
  "What's the difference between let, const and var?",
  "Help me understand neural networks",
  "Who won the latest Cricket World Cup? Search the web and cite sources.",
  "Analyze this website: https://en.wikipedia.org/wiki/Photosynthesis",
];

function useVoiceTutor() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<SpeechSynthesisVoice | null>(null);
  const pendingRef = useRef(0);

  // Load voices on mount
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const loadVoices = () => {
      const v = window.speechSynthesis.getVoices();
      setVoices(v);
      if (!v.length) return;
      const pick =
        v.find((x) => x.lang?.toLowerCase().startsWith("en-in")) ||
        v.find((x) => /google us english/i.test(x.name)) ||
        v.find((x) => x.lang?.toLowerCase().startsWith("en")) ||
        v[0];
      if (pick) setSelectedVoice(pick);
    };
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
      window.speechSynthesis.cancel();
    };
  }, []);

  /**
   * Speak `text` once, sentence by sentence. Callers must NOT call this per
   * streamed chunk (cancel+restart per chunk caused synthesis errors).
   * "interrupted"/"canceled" errors from our own stop() are not failures.
   */
  const speak = (text: string, rate = 1) => {
    if (!("speechSynthesis" in window)) return;
    const clean = text
      .replace(/[*_`#>[\]()]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!clean) return;
    try {
      window.speechSynthesis.cancel();
      pendingRef.current = 0;
      const sentences = clean.match(/[^.!?]+[.!?]+["')]?|[^.!?]+$/g) ?? [clean];
      const chunks = sentences.length > 1 ? sentences : [clean];
      chunks.forEach((chunk, i) => {
        const utt = new SpeechSynthesisUtterance(chunk.trim());
        utt.rate = rate;
        utt.pitch = 1;
        utt.volume = 1;
        utt.lang = selectedVoice?.lang || "en-IN";
        if (selectedVoice) utt.voice = selectedVoice;
        pendingRef.current += 1;
        utt.onstart = () => setIsSpeaking(true);
        utt.onend = () => {
          pendingRef.current -= 1;
          if (pendingRef.current <= 0) setIsSpeaking(false);
        };
        utt.onerror = (event: any) => {
          pendingRef.current -= 1;
          if (pendingRef.current <= 0) setIsSpeaking(false);
          const err = String(event?.error || "");
          if (err && err !== "canceled" && err !== "interrupted" && i === 0) {
            toast.error(`Speech synthesis couldn't play (${err}). The text reply is shown above.`);
          }
        };
        window.speechSynthesis.speak(utt);
      });
    } catch {
      setIsSpeaking(false);
    }
  };

  const stop = () => {
    if ("speechSynthesis" in window) {
      pendingRef.current = 0;
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  return { isSpeaking, speak, stop, voices, selectedVoice, setSelectedVoice };
}

function AiTutor() {
  const search = Route.useSearch();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [web, setWeb] = useState(search.web ?? true);
  const endRef = useRef<HTMLDivElement>(null);
  const bootedRef = useRef(false);
  const { isSpeaking, speak, stop } = useVoiceTutor();
  const [voiceOn, setVoiceOn] = useState(true);
  const [attachment, setAttachment] = useState<{
    name: string;
    text: string;
    readable: boolean;
  } | null>(null);
  const [extracting, setExtracting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Speech-to-text (mic) — appends the transcript into the input box.
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  useEffect(() => {
    const w = window as any;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec: any = new Ctor();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = "en-IN";
    rec.onresult = (event: any) => {
      let transcript = "";
      for (let i = event.resultIndex ?? 0; i < event.results.length; i++) {
        transcript += event.results[i][0]?.transcript ?? "";
      }
      transcript = transcript.trim();
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    return () => {
      try {
        rec.stop();
      } catch {
        /* not started */
      }
      recognitionRef.current = null;
    };
  }, []);
  const toggleMic = () => {
    const rec = recognitionRef.current;
    if (!rec) {
      toast.info("Voice input is not supported in this browser — type your question instead.");
      return;
    }
    if (listening) {
      try {
        rec.stop();
      } catch {
        /* ignore */
      }
      setListening(false);
    } else {
      stop();
      try {
        rec.lang = "en-IN";
        rec.start();
        setListening(true);
      } catch {
        setListening(false);
        toast.error("Could not start the microphone. Check browser permission.");
      }
    }
  };

  const onAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 30 * 1024 * 1024) {
      toast.error("File is too large (max 30 MB).");
      return;
    }
    const readable = isReadableFile(file);
    setExtracting(true);
    try {
      const text = readable ? await extractTextFromFile(file) : "";
      setAttachment({ name: file.name, text, readable });
      toast.success(
        readable && text
          ? `Read ${file.name} (${text.length.toLocaleString()} characters) — now ask about it.`
          : `Attached ${file.name}. Images are referenced by name; PDFs and text files are read in full.`,
      );
    } catch {
      setAttachment({ name: file.name, text: "", readable: false });
      toast.error(`Attached ${file.name}, but its text could not be read.`);
    } finally {
      setExtracting(false);
    }
  };

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const send = async (text: string, webOverride?: boolean) => {
    const t = text.trim();
    if (!t || loading) return;
    setInput("");
    const nextMsgs: Msg[] = [...messages, { role: "user", content: t }];
    setMessages(nextMsgs);
    setLoading(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error("Please sign in to use the AI Tutor.");
      const apiMessages = nextMsgs.map((m, i) =>
        i === nextMsgs.length - 1 && attachment
          ? {
              role: m.role,
              content: attachment.text
                ? `[Attached file "${attachment.name}" — full extracted text follows]\n${attachment.text}\n[End of attached file]\n\n${m.content}`
                : `[The student attached a file named "${attachment.name}" (image/other — no readable text). If asked about it, say what you can see from the name and ask them to describe it or upload a PDF/text version.]\n\n${m.content}`,
            }
          : m,
      );
      const res = await apiFetch("/api/ai-tutor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ messages: apiMessages, web: webOverride ?? web }),
      });
      if (!res.ok || !res.body) {
        if (res.status === 429) throw new Error("Rate limit hit — try again in a moment.");
        if (res.status === 402) throw new Error("AI credits exhausted for this workspace.");
        if (res.status === 401) throw new Error("Please sign in again to use the AI Tutor.");
        const detail = await res.text().catch(() => "");
        throw new Error(detail.slice(0, 300) || `AI request failed (${res.status})`);
      }
      setMessages((m) => [...m, { role: "assistant", content: "" }]);
      let finalText = "";
      await readAiTextStream(res.body, (text: string) => {
        finalText = text;
        setMessages((m) => {
          const copy = [...m];
          copy[copy.length - 1] = { role: "assistant", content: text };
          return copy;
        });
      });
      // Speak ONCE with the completed reply (speaking per streamed chunk
      // repeatedly cancelled/restarted synthesis — the reported error).
      if (voiceOn && finalText.trim()) speak(finalText);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
      setMessages((m) => {
        const last = m[m.length - 1];
        if (last?.role === "assistant" && !last.content) return m.slice(0, -1);
        return m;
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (bootedRef.current || !search.q) return;
    bootedRef.current = true;
    void send(search.q, search.web ?? true);
  }, [search.q]);

  return (
    <main className="mx-auto flex h-[calc(100vh-4rem)] max-w-4xl flex-col px-4 sm:px-6">
      <div className="border-b border-border/50 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-nova inline-flex h-10 w-10 items-center justify-center rounded-xl">
              <Bot className="h-5 w-5 text-nova-foreground" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold">AI Tutor</h1>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" /> Online — ask
                anything
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setWeb((v) => !v)}
            aria-pressed={web}
            title="Let the tutor search the web and read links you paste"
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${web}
              ? "border-primary/50 bg-primary/10 text-primary"
              : "border-border bg-card text-muted-foreground hover:text-foreground"`}
          >
            <Globe className="h-4 w-4" />
            Web research {web ? "ON" : "OFF"}
          </button>

          <button
            type="button"
            onClick={() => {
              if (voiceOn) stop();
              setVoiceOn((v) => !v);
            }}
            aria-pressed={voiceOn}
            title={
              voiceOn
                ? "Replies are read aloud — click to mute (also stops current speech)"
                : "Replies are silent — click to hear them read aloud"
            }
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              voiceOn
                ? "border-primary/50 bg-primary/10 text-primary"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            {voiceOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            Voice {voiceOn ? "ON" : "OFF"}
          </button>
          {isSpeaking && (
            <button
              type="button"
              onClick={stop}
              className="inline-flex items-center gap-2 rounded-xl border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive"
            >
              <Square className="h-3.5 w-3.5" /> Stop
            </button>
          )}
        </div>

        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Search className="h-3 w-3" />
          {web
            ? "Google Search grounding + live page reading are enabled. Paste any website link to have it analyzed."
            : "Web research is off — answers come from the model's own knowledge."}
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto py-6">
        {messages.length === 0 ? (
          <div className="mx-auto max-w-lg py-10 text-center">
            <div className="mx-auto mb-4 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-nova glow-nova animate-glow-pulse">
              <Sparkles className="h-8 w-8 text-nova-foreground" />
            </div>
            <h2 className="font-display text-2xl font-bold">How can I help you learn?</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Ask about any concept, paste a link for website analysis, or search for current facts.
            </p>
            <div className="mt-6 grid gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => void send(s)}
                  className="glass rounded-xl px-4 py-3 text-left text-sm transition hover:bg-white/10"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {messages.map((m, i) => (
              <div key={i} className={`flex gap-3 ${m.role === "user" ? "justify-end" : ""}`}>
                {m.role === "user" && (
                  <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary">
                    <User className="h-4 w-4" />
                  </div>
                )}
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                    m.role === "user" ? "bg-nova/20 border border-nova/30" : "glass"
                  }`}
                >
                  <div className="prose prose-invert prose-sm max-w-none prose-code:rounded prose-code:bg-background/60 prose-code:px-1.5 prose-pre:rounded-xl prose-pre:border prose-pre:border-border prose-pre:bg-background/80 prose-a:text-sky-300 prose-a:underline">
                    <ReactMarkdown
                      components={{
                        a: ({ node: _node, ...props }) => (
                          <a {...props} target="_blank" rel="noopener noreferrer" />
                        ),
                      }}
                    >
                      {m.content || "…"}
                    </ReactMarkdown>
                  </div>
                </div>
              </div>
            ))}
            {loading && messages[messages.length - 1]?.role === "user" && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />{" "}
                {web ? "Researching and thinking…" : "Thinking…"}
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {attachment && (
        <div className="mb-2 flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 text-xs">
          <Paperclip className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 truncate font-medium">{attachment.name}</span>
          <span className="shrink-0 text-muted-foreground">
            {attachment.text
              ? `${attachment.text.length.toLocaleString()} chars read`
              : "reference only"}
          </span>
          <button
            type="button"
            onClick={() => setAttachment(null)}
            aria-label="Remove attachment"
            className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-background hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="glass-strong sticky bottom-4 flex items-center gap-2 rounded-2xl p-2 shadow-elevated"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.txt,.md,.csv,.json,.log,.png,.jpg,.jpeg,.webp"
          className="hidden"
          onChange={onAttachFile}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={extracting || loading}
          title="Attach a PDF or text file — its text is read and sent to the tutor with your question"
          aria-label="Attach file"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition hover:text-foreground disabled:opacity-50"
        >
          {extracting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Paperclip className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={toggleMic}
          disabled={loading}
          title={listening ? "Stop listening" : "Ask by voice"}
          aria-label={listening ? "Stop voice input" : "Voice input"}
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition disabled:opacity-50 ${
            listening
              ? "border-destructive/60 bg-destructive/10 text-destructive"
              : "border-border bg-card text-muted-foreground hover:text-foreground"
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            listening
              ? "Listening… speak now"
              : web
                ? "Ask anything, attach a file, or paste a website link…"
                : "Ask anything, or attach a file…"
          }
          disabled={loading}
          className="flex-1 bg-transparent px-4 py-3 text-sm outline-none placeholder:text-muted-foreground"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center justify-center rounded-xl bg-gradient-nova px-4 py-3 text-nova-foreground glow-nova transition disabled:opacity-40"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
    </main>
  );
}
