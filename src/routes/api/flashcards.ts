import { createFileRoute } from "@tanstack/react-router";
import { requireUser, jsonChat, languageFromRequest } from "@/lib/ai.server";

const SYSTEM = `You create high-quality study flashcards.
Return ONLY a JSON object:
{ "title": string, "cards": [ { "front": string, "back": string, "hint": string } ] }
Rules:
- One single fact, definition, formula or relationship per card.
- "front" is a question or prompt (under 120 chars). "back" is the crisp answer (under 300 chars).
- "hint" is a 3-8 word nudge that does not give away the answer.
- Cover the whole material, ordered from foundational to advanced. No duplicates.`;

export const Route = createFileRoute("/api/flashcards")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });

        const body = (await request.json()) as {
          topic?: string;
          content?: string;
          count?: number;
        };
        const topic = (body.topic ?? "").trim().slice(0, 300);
        if (!topic) return new Response("Missing topic", { status: 400 });
        const count = Math.max(5, Math.min(30, Math.floor(body.count ?? 12)));

        const result = await jsonChat<{
          title: string;
          cards: Array<{ front: string; back: string; hint?: string }>;
        }>([
          { role: "system", content: SYSTEM },
          {
            role: "user",
            content: `Create exactly ${count} flashcards.
Topic: ${topic}
${body.content ? `Material:\n${body.content.slice(0, 12000)}` : ""}`,
          },
        ], { language: languageFromRequest(request) });

        if (!result.ok) return result.response;
        return Response.json(result.data);
      },
    },
  },
});
