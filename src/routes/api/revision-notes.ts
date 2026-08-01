import { createFileRoute } from "@tanstack/react-router";
import { requireUser, jsonChat } from "@/lib/ai.server";

const SYSTEM = `You write exam-ready revision notes.
Return ONLY a JSON object:
{
  "title": string,
  "summary": string,            // 3-5 sentence overview
  "key_points": [ { "point": string, "why": string } ],   // 5-9 items
  "formulas": [ { "name": string, "expression": string, "when": string } ], // [] if none apply
  "exam_notes": string          // markdown: likely exam questions, traps, and a 60-second recap
}
Rules: precise, dense, zero filler. Expressions in plain text/LaTeX-free notation.`;

export const Route = createFileRoute("/api/revision-notes")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });

        const body = (await request.json()) as { topic?: string; content?: string };
        const topic = (body.topic ?? "").trim().slice(0, 300);
        if (!topic) return new Response("Missing topic", { status: 400 });

        const result = await jsonChat<{
          title: string;
          summary: string;
          key_points: Array<{ point: string; why?: string }>;
          formulas: Array<{ name: string; expression: string; when?: string }>;
          exam_notes: string;
        }>([
          { role: "system", content: SYSTEM },
          {
            role: "user",
            content: `Topic: ${topic}
${body.content ? `Lesson material:\n${body.content.slice(0, 14000)}` : ""}`,
          },
        ]);

        if (!result.ok) return result.response;
        return Response.json(result.data);
      },
    },
  },
});
