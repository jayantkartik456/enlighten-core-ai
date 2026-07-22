import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

async function requireUser(request: Request): Promise<string | null> {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return null;
  const token = auth.slice(7);
  if (token.split(".").length !== 3) return null;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  const supa = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supa.auth.getClaims(token);
  if (error || !data?.claims?.sub) return null;
  return data.claims.sub as string;
}

const PROMPTS: Record<string, string> = {
  summarize: "Summarize the following note into a concise bullet list of key points. Reply in Markdown.",
  improve: "Improve the following note: fix grammar, clarify wording, structure it with headings and bullets. Return only the improved Markdown.",
  expand: "Expand the following note with more detail, examples, and context. Reply in Markdown.",
  outline: "Turn the following note into a clean study outline with headings, subheadings, and bullets. Reply in Markdown.",
  flashcards: "Turn the following note into 5-10 Q/A flashcards. Format each as `**Q:** ...` then `**A:** ...` on a new line. Reply in Markdown.",
};

export const Route = createFileRoute("/api/notebook-ai")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });
        const key = process.env.LOVABLE_API_KEY;
        if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });
        const body = (await request.json()) as { action?: string; content?: string; instruction?: string };
        const sys = PROMPTS[body.action ?? ""] ?? body.instruction ?? PROMPTS.summarize;
        const upstream = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash",
            stream: true,
            messages: [
              { role: "system", content: "You are a precise study assistant. Reply in clean Markdown only." },
              { role: "user", content: `${sys}\n\n---\n${body.content ?? ""}` },
            ],
          }),
        });
        if (!upstream.ok || !upstream.body) {
          const text = await upstream.text().catch(() => "");
          return new Response(text || "AI upstream failed", { status: upstream.status });
        }
        return new Response(upstream.body, {
          headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" },
        });
      },
    },
  },
});
