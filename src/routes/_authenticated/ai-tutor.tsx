import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Send, Sparkles, Bot, User, Loader2, Globe, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { readAiTextStream } from "@/lib/ai-stream";
import { apiFetch } from "@/lib/api-client";

type Msg = { role: "user" | "assistant"; content: string };

type TutorSearch = { q?: string; web?: boolean };

export const Route = createFileRoute("/_authenticated/ai-tutor")({
  head: () => ({
    meta: [
      { name: "description", content: "Discuss your learning questions with your EduNova AI tutor." },
      { property: "og:title", content: "AI Tutor — EduNova AI" },
      { property: "og:description", content: "Discuss your learning questions with your EduNova AI tutor." },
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
  const [utterance, setUtterance] = useState<SpeechSynthesisUtterance | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<SpeechSynthesisVoice | null>(null);

  // Load voices on mount
  useEffect(() => {
    if (!("speechSynthesis" in window)) {
      toast.info("Text-to-speech not supported in this browser.");
      return;
    }
    const loadVoices = () => {
      const v = (window as any).speechSynthesis.getVoices();
      setVoices(v);
      // Try to find a good educational voice
      const engVoice = v.find((v: any) => v.name.includes("Google") || v.name.includes("en-US"));
      if (engVoice) setSelectedVoice(engVoice);
    };
    loadVoices();
    (window as any).speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => (window as any).speechSynthesis.removeEventListener("voiceschanged", loadVoices);
  }, []);

  const speak = (text: string) => {
    if (!("speechSynthesis" in window)) {
      toast.info("Text-to-speech not supported in this browser.");
      return;
    }
    (window as any).speechSynthesis.cancel();

    const utt = new SpeechSynthesisUtterance(text);
    utt.rate = 1; // Normal speed
    utt.pitch = 1; // Normal pitch
    utt.volume = 1; // Full volume
    utt.lang = "en-US";

    if (selectedVoice) {
      utt.voice = selectedVoice;
    }

    setIsSpeaking(true);
    setUtterance(utt);

    utt.onend = () => {
      setIsSpeaking(false);
      setUtterance(null);
    };

    utt.onerror = (event: any) => {
      setIsSpeaking(false);
      setUtterance(null);
      toast.error("Speech synthesis error: " + (event.error || "unknown"));
    };

    (window as any).speechSynthesis.speak(utt);
  };

  const stop = () => {
    if ("speechSynthesis" in window) {
      (window as any).speechSynthesis.cancel();
      setIsSpeaking(false);
      setUtterance(null);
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
      const res = await apiFetch("/api/ai-tutor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ messages: nextMsgs, web: webOverride ?? web }),
      });
      if (!res.ok || !res.body) {
        if (res.status === 429) throw new Error("Rate limit hit — try again in a moment.");
        if (res.status === 402) throw new Error("AI credits exhausted for this workspace.");
        if (res.status === 401) throw new Error("Please sign in again to use the AI Tutor.");
        const detail = await res.text().catch(() => "");
        throw new Error(detail.slice(0, 300) || `AI request failed (${res.status})`);
      }
      setMessages((m) => [...m, { role: "assistant", content: "" }]);
      await readAiTextStream(res.body, (text: string) => {
        // Speak the delivered text
        speak(text);
        setMessages((m) => {
          const copy = [...m];
          copy[copy.length - 1] = { role: "assistant", content: text };
          return copy;
        });
      });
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
        </div>

        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Search className="h-3 w-3" />
          {web
            ? "Google Search grounding + live page reading are enabled. Paste any website link to have it analyzed."
            : "Web research is off — answers come from the model's own knowledge."}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto py-6">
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

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="glass-strong sticky bottom-4 flex items-center gap-2 rounded-2xl p-2 shadow-elevated"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={web ? "Ask anything, or paste a website link…" : "Ask anything…"}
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