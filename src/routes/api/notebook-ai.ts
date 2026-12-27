import { createFileRoute } from "@tanstack/react-router";
import { requireUser, streamChat, languageFromRequest } from "@/lib/ai.server";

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
        const body = (await request.json()) as { action?: string; content?: string; instruction?: string };
        const sys = PROMPTS[body.action ?? ""] ?? body.instruction ?? PROMPTS.summarize;
        return streamChat(
          [
            { role: "system", content: "You are a precise study assistant. Reply in clean Markdown only." },
            { role: "user", content: `${sys}\n\n---\n${body.content ?? ""}` },
          ],
          { language: languageFromRequest(request) },
        );
      },
    },
  },
});
