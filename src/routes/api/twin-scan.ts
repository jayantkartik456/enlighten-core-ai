import { createFileRoute } from "@tanstack/react-router";
import { requireUser, jsonChat, languageFromRequest } from "@/lib/ai.server";

const SYSTEM = `You are a learner's AI Twin — a model of HOW THEY LEARN, built from their real activity data.
Speak about the learner in second person ("you"), warm but blunt. Never invent activity that is not in the data.
If data is sparse, say so and recommend the smallest next step.

Return ONLY a JSON object:
{
  "headline": string,              // one punchy sentence about their current learning state (max 90 chars)
  "summary": string,               // 4-7 sentences of markdown: what the data shows, patterns, trajectory
  "focus": number,                 // 0-100 estimate, justified by consistency/active days/overdue tasks
  "memory": number,                // 0-100, justified by flashcard recall and revisit behaviour
  "speed": number,                 // 0-100, justified by lessons+quizzes per active day
  "confidence": number,            // 0-100, justified by scores vs attempt counts
  "strengths": [ { "topic": string, "why": string } ],                                  // 2-4
  "weaknesses": [ { "topic": string, "why": string, "fix": string } ],                  // 2-4
  "forgetting_risks": [ { "topic": string, "days_until_forgotten": number, "action": string } ], // 2-5
  "next_actions": [ { "action": string, "minutes": number, "why": string } ],           // 3-5, today-sized
  "project_ideas": [ { "title": string, "pitch": string } ]                             // 2-3, tied to their interests
}
Rules: every number is an integer. Topics must come from the learner's actual courses, quizzes, cards or notes.`;

export const Route = createFileRoute("/api/twin-scan")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });

        const body = (await request.json()) as { signals?: unknown; persona?: string };
        if (!body.signals) return new Response("Missing signals", { status: 400 });

        const result = await jsonChat<Record<string, unknown>>(
          [
            { role: "system", content: SYSTEM },
            {
              role: "user",
              content: `Teaching style preference: ${body.persona ?? "technical-mentor"}.
Learner activity data (JSON):
${JSON.stringify(body.signals).slice(0, 20000)}`,
            },
          ],
          { model: "gemini-3.5-flash-lite", language: languageFromRequest(request) },
        );

        if (!result.ok) return result.response;
        return Response.json(result.data);
      },
    },
  },
});
