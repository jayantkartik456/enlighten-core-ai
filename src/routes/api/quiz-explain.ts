import { createFileRoute } from "@tanstack/react-router";
import { requireUser, jsonChat, languageFromRequest } from "@/lib/ai.server";

export const Route = createFileRoute("/api/quiz-explain")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });

        const body = (await request.json()) as {
          question?: string;
          user_answer?: unknown;
          correct_answer?: unknown;
          was_correct?: boolean;
        };

        const prompt = `A student answered a quiz question. Give a short, encouraging explanation covering WHY the correct answer is right and WHY the student's answer was wrong if it was.

Question: ${body.question ?? ""}
Student's answer: ${JSON.stringify(body.user_answer)}
Correct answer: ${JSON.stringify(body.correct_answer)}
Was correct: ${body.was_correct ? "yes" : "no"}`;

        const result = await jsonChat<{ explanation?: string }>(
          [
            {
              role: "system",
              content:
                'You are a kind, precise tutor. Reply with ONLY a JSON object: {"explanation": string} where explanation is 2-4 short sentences in Markdown.',
            },
            { role: "user", content: prompt },
          ],
          { language: languageFromRequest(request) },
        );
        if (!result.ok) return result.response;
        return Response.json({ explanation: result.data.explanation ?? "" });
      },
    },
  },
});
