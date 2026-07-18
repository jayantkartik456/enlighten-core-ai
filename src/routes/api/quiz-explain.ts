import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/quiz-explain")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env.LOVABLE_API_KEY;
        if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });

        const body = (await request.json()) as {
          question?: string;
          user_answer?: unknown;
          correct_answer?: unknown;
          was_correct?: boolean;
        };

        const prompt = `A student answered a quiz question. Give a short, encouraging explanation (2-4 sentences, plain Markdown) covering WHY the correct answer is right and WHY the student's answer was wrong if it was.

Question: ${body.question ?? ""}
Student's answer: ${JSON.stringify(body.user_answer)}
Correct answer: ${JSON.stringify(body.correct_answer)}
Was correct: ${body.was_correct ? "yes" : "no"}`;

        const upstream = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "google/gemini-3.5-flash",
            messages: [
              { role: "system", content: "You are a kind, precise tutor. Reply in Markdown, 2-4 sentences max." },
              { role: "user", content: prompt },
            ],
          }),
        });

        if (!upstream.ok) {
          const text = await upstream.text().catch(() => "");
          return new Response(text || "AI upstream failed", { status: upstream.status });
        }
        const data = (await upstream.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content ?? "";
        return Response.json({ explanation: content });
      },
    },
  },
});
