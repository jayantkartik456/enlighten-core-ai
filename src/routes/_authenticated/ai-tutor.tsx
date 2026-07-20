import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Send, Sparkles, Bot, User, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { readAiTextStream } from "@/lib/ai-stream";

type Msg = { role: "user" | "assistant"; content: string };

export const Route = createFileRoute("/_authenticated/ai-tutor")({
  head: () => ({
    meta: [
      { title: "AI Tutor — EduNova AI" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: z.object({ q: z.string().optional() }),
  component: AiTutor,
});

const SUGGESTIONS = [
  "Explain recursion with a simple example",
  "What's the difference between let, const and var?",
  "Help me understand neural networks",
  "Give me a quick math trick for percentages",
];

function AiTutor() {
  const { q } = Route.useSearch();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  useEffect(() => {
    if (q && messages.length === 0) send(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || loading) return;
    setInput("");
    const nextMsgs: Msg[] = [...messages, { role: "user", content: t }];
    setMessages(nextMsgs);
    setLoading(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const res = await fetch("/api/ai-tutor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(sess.session ? { Authorization: `Bearer ${sess.session.access_token}` } : {}),
        },
        body: JSON.stringify({ messages: nextMsgs }),
      });
      if (!res.ok || !res.body) {
        if (res.status === 429) throw new Error("Rate limit hit — try again in a moment.");
        if (res.status === 402) throw new Error("AI credits exhausted for this workspace.");
        throw new Error(await res.text().catch(() => "AI request failed"));
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let assistant = "";
      setMessages((m) => [...m, { role: "assistant", content: "" }]);
      let buffer = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const evt of parts) {
          const line = evt.split("\n").find((l) => l.startsWith("data:"));
          if (!line) continue;
          const data = line.slice(5).trim();
          if (data === "[DONE]") continue;
          try {
            const parsed = JSON.parse(data);
            const delta = parsed.choices?.[0]?.delta?.content ?? "";
            if (delta) {
              assistant += delta;
              setMessages((m) => {
                const copy = [...m];
                copy[copy.length - 1] = { role: "assistant", content: assistant };
                return copy;
              });
            }
          } catch { /* ignore */ }
        }
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
      setMessages((m) => m.slice(0, -1));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto flex h-[calc(100vh-4rem)] max-w-4xl flex-col px-4 sm:px-6">
      <div className="border-b border-border/50 py-4">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-nova inline-flex h-10 w-10 items-center justify-center rounded-xl glow-nova">
            <Bot className="h-5 w-5 text-nova-foreground" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold">AI Tutor</h1>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" /> Online — ask anything
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-6">
        {messages.length === 0 ? (
          <div className="mx-auto max-w-lg py-10 text-center">
            <div className="mx-auto mb-4 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-nova glow-nova animate-glow-pulse">
              <Sparkles className="h-8 w-8 text-nova-foreground" />
            </div>
            <h2 className="font-display text-2xl font-bold">How can I help you learn?</h2>
            <p className="mt-2 text-sm text-muted-foreground">Ask about any concept, code, or homework.</p>
            <div className="mt-6 grid gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)}
                  className="glass rounded-xl px-4 py-3 text-left text-sm transition hover:bg-white/10">
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {messages.map((m, i) => (
              <div key={i} className={`flex gap-3 ${m.role === "user" ? "justify-end" : ""}`}>
                {m.role === "assistant" && (
                  <div className="bg-gradient-nova mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
                    <Bot className="h-4 w-4 text-nova-foreground" />
                  </div>
                )}
                <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                  m.role === "user" ? "bg-nova/20 border border-nova/30" : "glass"
                }`}>
                  <div className="prose prose-invert prose-sm max-w-none prose-code:rounded prose-code:bg-background/60 prose-code:px-1.5 prose-pre:rounded-xl prose-pre:bg-background/80 prose-pre:border prose-pre:border-border">
                    <ReactMarkdown>{m.content || "…"}</ReactMarkdown>
                  </div>
                </div>
                {m.role === "user" && (
                  <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))}
            {loading && messages[messages.length - 1]?.role === "user" && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Thinking…
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(input); }}
        className="glass-strong sticky bottom-4 flex items-center gap-2 rounded-2xl p-2 shadow-elevated">
        <input
          value={input} onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything…" disabled={loading}
          className="flex-1 bg-transparent px-4 py-3 text-sm outline-none placeholder:text-muted-foreground"
        />
        <button type="submit" disabled={loading || !input.trim()}
          className="inline-flex items-center justify-center rounded-xl bg-gradient-nova px-4 py-3 text-nova-foreground glow-nova transition disabled:opacity-40">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
    </main>
  );
}
