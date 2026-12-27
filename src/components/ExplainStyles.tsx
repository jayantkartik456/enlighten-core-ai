import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import {
  Baby,
  BookOpenCheck,
  GraduationCap,
  Image as ImageIcon,
  BookText,
  Coffee,
  Loader2,
  Save,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { apiFetch } from "@/lib/api-client";
import { readAiTextStream } from "@/lib/ai-stream";
import { saveExplanation } from "@/lib/learning.functions";

export const STYLE_OPTIONS = [
  { key: "eli10", label: "Explain Like I'm 10", icon: Baby },
  { key: "detailed", label: "Detailed", icon: BookOpenCheck },
  { key: "exam", label: "Exam Answer", icon: GraduationCap },
  { key: "visual", label: "Visual", icon: ImageIcon },
  { key: "story", label: "Story Mode", icon: BookText },
  { key: "reallife", label: "Real Life", icon: Coffee },
] as const;

type StyleKey = (typeof STYLE_OPTIONS)[number]["key"];

interface Props {
  topic: string;
  context?: string;
  lessonId?: string | null;
  compact?: boolean;
}

export function ExplainStyles({ topic, context, lessonId, compact }: Props) {
  const [active, setActive] = useState<StyleKey | null>(null);
  const [loading, setLoading] = useState<StyleKey | null>(null);
  const [answers, setAnswers] = useState<Partial<Record<StyleKey, string>>>({});

  const run = async (style: StyleKey) => {
    setActive(style);
    if (answers[style] || loading) return;
    setLoading(style);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const res = await apiFetch("/api/explain", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(sess.session ? { Authorization: `Bearer ${sess.session.access_token}` } : {}),
        },
        body: JSON.stringify({ topic, style, context }),
      });
      if (!res.ok || !res.body) throw new Error(await res.text().catch(() => "AI failed"));
      await readAiTextStream(res.body, (text) =>
        setAnswers((a) => ({ ...a, [style]: text })),
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not generate explanation");
      setAnswers((a) => {
        const copy = { ...a };
        delete copy[style];
        return copy;
      });
      setActive(null);
    } finally {
      setLoading(null);
    }
  };

  const save = async () => {
    if (!active || !answers[active]) return;
    try {
      await saveExplanation({
        data: { topic, style: active, content: answers[active]!, lessonId: lessonId ?? null },
      });
      toast.success("Saved to your explanations");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display text-sm font-bold uppercase tracking-wider text-muted-foreground">
          Explain in a different way
        </h3>
        <div className={`mt-3 grid gap-2 ${compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3"}`}>
          {STYLE_OPTIONS.map((s) => {
            const isActive = active === s.key;
            return (
              <button
                key={s.key}
                onClick={() => run(s.key)}
                disabled={!!loading}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition disabled:opacity-60 ${
                  isActive
                    ? "border-transparent bg-gradient-nova text-nova-foreground glow-nova"
                    : "border-border/60 bg-card hover:bg-hover"
                }`}
              >
                {loading === s.key ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                ) : (
                  <s.icon className="h-4 w-4 shrink-0" />
                )}
                <span className="truncate">{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {active && (
        <div className="glass rounded-2xl p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {STYLE_OPTIONS.find((s) => s.key === active)?.label}
            </span>
            {answers[active] && !loading && (
              <button
                onClick={save}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 px-2.5 py-1 text-xs font-semibold hover:bg-hover"
              >
                <Save className="h-3.5 w-3.5" /> Save
              </button>
            )}
          </div>
          <div className="prose prose-sm max-w-none dark:prose-invert prose-pre:rounded-xl prose-pre:border prose-pre:border-border prose-code:rounded prose-code:px-1">
            <ReactMarkdown>{answers[active] || "Thinking…"}</ReactMarkdown>
          </div>
        </div>
      )}
    </div>
  );
}
