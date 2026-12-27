import { createFileRoute } from "@tanstack/react-router";
import { streamChat, requireUser, languageFromRequest, type ChatMsg } from "@/lib/ai.server";

const SYSTEM = `You are an encouraging but rigorous school teacher grading a homework submission.
Write concise markdown feedback with these sections:
**What's correct** — specific praise.
**Mistakes** — each error, why it's wrong, and the correct approach.
**Suggested marks** — a mark out of the stated maximum with one-line justification.
**Next step** — one concrete practice action.
Never invent content the student did not write.`;

export const Route = createFileRoute("/api/homework-feedback")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });

        const body = (await request.json()) as {
          title?: string;
          instructions?: string;
          answer?: string;
          maxMarks?: number;
        };
        if (!body.answer?.trim()) return new Response("Missing submission", { status: 400 });

        const messages: ChatMsg[] = [
          { role: "system", content: SYSTEM },
          {
            role: "user",
            content: `Homework: ${body.title || "Untitled"}
Max marks: ${body.maxMarks ?? 10}
Instructions: ${body.instructions || "(none provided)"}

Student submission:
${body.answer}`,
          },
        ];

        return streamChat(messages, { language: languageFromRequest(request) });
      },
    },
  },
});
