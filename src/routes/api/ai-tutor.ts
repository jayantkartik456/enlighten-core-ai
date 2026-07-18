import { createFileRoute } from "@tanstack/react-router";

const SYSTEM = `You are EduNova AI Tutor — a warm, encouraging, brilliant teacher.
- Explain step by step, use analogies when helpful.
- Use Markdown for structure; fenced code blocks for code with language tags.
- Keep answers focused and skimmable. Prefer clarity over length.
- If a student is stuck, offer a hint before the full answer.`;

export const Route = createFileRoute("/api/ai-tutor")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env.LOVABLE_API_KEY;
        if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });

        const body = (await request.json()) as { messages?: Array<{ role: string; content: string }> };
        const messages = Array.isArray(body.messages) ? body.messages : [];

        const upstream = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "google/gemini-3.5-flash",
            stream: true,
            messages: [{ role: "system", content: SYSTEM }, ...messages],
          }),
        });

        if (!upstream.ok || !upstream.body) {
          const text = await upstream.text().catch(() => "");
          return new Response(text || "AI upstream failed", { status: upstream.status });
        }

        return new Response(upstream.body, {
          headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            Connection: "keep-alive",
          },
        });
      },
    },
  },
});
