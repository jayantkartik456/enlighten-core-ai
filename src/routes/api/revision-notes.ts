import { createFileRoute } from "@tanstack/react-router";
import { requireUser, jsonChat, languageFromRequest } from "@/lib/ai.server";

const SYSTEM = `You write exam-ready revision notes and Notes Books.
Return ONLY a JSON object:
{
  "title": string,
  "summary": string,            // 3-5 sentence overview
  "key_points": [ { "point": string, "why": string } ],   // 5-9 items (up to 12 for a whole-course Notes Book)
  "formulas": [ { "name": string, "expression": string, "when": string } ], // [] if none apply
  "exam_notes": string          // markdown: likely exam questions, traps, and a 60-second recap
}
Rules: precise, dense, zero filler. Expressions in plain text (no LaTeX delimiters).
If the material covers several lessons or a whole course, make it a complete Notes Book: in "exam_notes" include "## Lesson-by-lesson recap" with a short heading for each lesson and its key idea, worked example or formula, and one practice question. Never invent facts that contradict the supplied material.`;

export const Route = createFileRoute("/api/revision-notes")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });

        const body = (await request.json()) as { topic?: string; content?: string };
        const topic = (body.topic ?? "").trim().slice(0, 400);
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
${body.content ? `Lesson material:\n${String(body.content).slice(0, 30000)}` : ""}`,
          },
        ], { language: languageFromRequest(request) });

        if (!result.ok) return result.response;
        const data = result.data;
        // Guarantee the shape the UI relies on even if the model omits a field.
        return Response.json({
          title: typeof data?.title === "string" && data.title.trim() ? data.title : topic,
          summary: typeof data?.summary === "string" ? data.summary : "",
          key_points: Array.isArray(data?.key_points) ? data.key_points : [],
          formulas: Array.isArray(data?.formulas) ? data.formulas : [],
          exam_notes: typeof data?.exam_notes === "string" ? data.exam_notes : "",
        });
      },
    },
  },
});
