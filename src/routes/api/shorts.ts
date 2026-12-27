import { createFileRoute } from "@tanstack/react-router";
import {
  requireUser,
  jsonChat,
  isAiConfigured,
  aiNotConfiguredMessage,
  languageFromRequest,
  languageName,
} from "@/lib/ai.server";
import { generateShortsOffline, normalizeShortsContent, type ShortsContent } from "@/lib/shorts";

const SYSTEM = `You turn a school/college topic (and optional learner notes) into a bite-size "shorts" revision kit.
Return ONLY a JSON object — no prose, no markdown fences — matching this schema:
{
  "title": string,                // short title for the kit
  "summary": string,              // 1-2 sentence big-picture overview
  "notes": string[],              // 5-7 ultra-short revision bullets (max ~18 words each)
  "mantras": string[],            // 3-4 memorable one-line rules / memory lines
  "formulas": [                   // real formulas/equations relevant to the topic; [] if none apply
    { "name": string, "expression": string, "note": string } // note = when/how to use it
  ],
  "hacks": string[]               // 3-5 practical memorisation, mnemonic or exam tricks
}
Rules:
- Stay accurate and exam-focused; no filler, no "Lorem", no repetition between bullets.
- If the learner supplies notes, stay faithful to them and compress their key facts.
- If notes are absent, use well-established facts about the topic.
- Formulas must be genuine equations (plain text, e.g. "speed = distance / time"), not descriptions.
- Never wrap the JSON in markdown.`;

export const Route = createFileRoute("/api/shorts")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });

        let body: { topic?: string; source?: string; mode?: "auto" | "offline" };
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return new Response("Invalid request body", { status: 400 });
        }

        const topic = (body.topic ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
        const source = (body.source ?? "").trim().slice(0, 16000);
        if (!topic && !source) return new Response("Add a topic or paste some notes first.", { status: 400 });

        const effectiveTopic = topic || source.split(/\n/)[0]!.replace(/^#+\s*/, "").slice(0, 100).trim() || "Study topic";
        const fallback = generateShortsOffline(effectiveTopic, source);
        const language = languageFromRequest(request);

        if (body.mode === "offline" || !isAiConfigured()) {
          // Tell the learner *why* the fallback ran so "Offline mode" is never a mystery.
          const notice = isAiConfigured() ? undefined : aiNotConfiguredMessage();
          return Response.json({ content: fallback, mode: "offline", notice });
        }

        const userPrompt = `Topic: ${effectiveTopic}
${source ? `Learner notes / source text:\n"""\n${source}\n"""\n` : "No notes supplied — use established facts about the topic.\n"}
Write all human-readable text in ${languageName(language)}. Return the JSON object only.`;

        const result = await jsonChat<ShortsContent>(
          [
            { role: "system", content: SYSTEM },
            { role: "user", content: userPrompt },
          ],
          { language },
        );

        if (!result.ok) {
          const detail = await result.response.text().catch(() => "");
          return Response.json({
            content: fallback,
            mode: "offline",
            notice: detail || "AI is unavailable right now — extracted offline instead.",
          });
        }

        return Response.json({
          content: normalizeShortsContent(result.data, fallback),
          mode: "ai",
        });
      },
    },
  },
});
