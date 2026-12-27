import { createFileRoute } from "@tanstack/react-router";
import { requireUser, jsonChat, languageFromRequest } from "@/lib/ai.server";

const SYSTEM = `You generate concise, well-structured mind maps for learners.
Return ONLY a JSON object matching this schema — no prose, no markdown fences:
{
  "title": string,                                  // short title of the mind map
  "nodes": [                                        // 12-24 nodes total
    { "id": string, "label": string, "detail": string, "group": "root"|"branch"|"leaf" }
  ],
  "edges": [
    { "source": string, "target": string, "label"?: string }
  ]
}
Rules:
- Exactly ONE node has group "root" and is the central concept.
- "branch" nodes are main sub-topics that connect from the root.
- "leaf" nodes are concrete examples, formulas, or details that connect from a branch.
- Labels are 1-5 words. Detail is one short sentence (max ~120 chars).
- IDs are short slugs like "n1","n2",... All edge source/target must reference a node id.
- Prefer breadth (4-6 branches) with 2-4 leaves each.`;

type MindMapPayload = {
  title: string;
  nodes: Array<{ id: string; label: string; detail?: string; group?: "root" | "branch" | "leaf" }>;
  edges: Array<{ source: string; target: string; label?: string }>;
};

export const Route = createFileRoute("/api/mind-map")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });

        const body = (await request.json()) as { topic?: string; context?: string };
        const topic = (body.topic || "").trim();
        if (!topic) return new Response("Missing topic", { status: 400 });

        const userPrompt = `Topic: ${topic}\n${body.context ? `Context:\n${body.context}\n` : ""}Generate a mind map JSON as instructed.`;

        const result = await jsonChat<MindMapPayload>(
          [
            { role: "system", content: SYSTEM },
            { role: "user", content: userPrompt },
          ],
          { language: languageFromRequest(request) },
        );
        if (!result.ok) return result.response;
        const parsed = result.data;
        if (!parsed?.nodes?.length || !Array.isArray(parsed.edges)) {
          return new Response("AI returned an unparseable mind map", { status: 502 });
        }
        return Response.json(parsed);
      },
    },
  },
});
