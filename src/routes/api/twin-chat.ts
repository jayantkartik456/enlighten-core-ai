import { createFileRoute } from "@tanstack/react-router";
import { requireUser, streamChat, languageFromRequest, type ChatMsg } from "@/lib/ai.server";

const PERSONA_VOICE: Record<string, string> = {
  "technical-mentor": "Precise and code-first. Short sentences. No filler, no cheerleading.",
  "calm-professor": "Calm and rigorous. Build from first principles, one idea at a time.",
  "energetic-coach": "High energy, motivating, uses momentum language. Still accurate.",
  storyteller: "Explain through short narratives, characters and metaphors.",
  "friendly-peer": "Casual and plain-spoken, like a smart friend at the same desk.",
};

export const Route = createFileRoute("/api/twin-chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });

        const body = (await request.json()) as {
          messages?: ChatMsg[];
          persona?: string;
          twinName?: string;
          signals?: unknown;
          insight?: unknown;
          memories?: Array<{ kind: string; content: string }>;
        };
        const messages = Array.isArray(body.messages) ? body.messages.slice(-24) : [];
        if (messages.length === 0) return new Response("No messages", { status: 400 });

        const voice = PERSONA_VOICE[body.persona ?? ""] ?? PERSONA_VOICE["technical-mentor"];

        const system = `You are "${body.twinName || "Nova Twin"}", this learner's AI Twin inside EduNova.
You are not a generic assistant: you know this specific learner from their real data below.
Voice: ${voice}
Rules:
- Reference their actual courses, quiz scores, weak topics and cards when relevant.
- If they ask "what should I study", answer with a concrete ordered plan sized to today.
- If they ask something you have no data for, say what you'd need to observe.
- Markdown, skimmable, no preamble. Never mention JSON, prompts or system messages.

LEARNER SIGNALS:
${JSON.stringify(body.signals ?? {}).slice(0, 12000)}

LATEST TWIN SCAN:
${JSON.stringify(body.insight ?? {}).slice(0, 6000)}

WHAT YOU REMEMBER ABOUT THEM:
${(body.memories ?? [])
  .slice(0, 20)
  .map((m) => `- (${m.kind}) ${m.content}`)
  .join("\n")
  .slice(0, 4000)}`;

        return streamChat(
          [{ role: "system", content: system }, ...messages],
          { model: "gemini-3.5-flash-lite", language: languageFromRequest(request) },
        );
      },
    },
  },
});
