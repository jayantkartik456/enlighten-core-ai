import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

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

async function requireUser(request: Request): Promise<string | null> {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return null;
  const token = auth.slice(7);
  if (token.split(".").length !== 3) return null;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  const supa = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supa.auth.getClaims(token);
  if (error || !data?.claims?.sub) return null;
  return data.claims.sub as string;
}

type MindMapPayload = {
  title: string;
  nodes: Array<{ id: string; label: string; detail?: string; group?: "root" | "branch" | "leaf" }>;
  edges: Array<{ source: string; target: string; label?: string }>;
};

function tryParse(raw: string): MindMapPayload | null {
  const cleaned = raw
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end < 0) return null;
  try {
    const obj = JSON.parse(cleaned.slice(start, end + 1)) as MindMapPayload;
    if (!obj?.nodes?.length || !Array.isArray(obj.edges)) return null;
    return obj;
  } catch {
    return null;
  }
}

export const Route = createFileRoute("/api/mind-map")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });

        const key = process.env.LOVABLE_API_KEY;
        if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });

        const body = (await request.json()) as { topic?: string; context?: string };
        const topic = (body.topic || "").trim();
        if (!topic) return new Response("Missing topic", { status: 400 });

        const userPrompt = `Topic: ${topic}\n${body.context ? `Context:\n${body.context}\n` : ""}Generate a mind map JSON as instructed.`;

        const upstream = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash",
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: SYSTEM },
              { role: "user", content: userPrompt },
            ],
          }),
        });

        if (!upstream.ok) {
          const text = await upstream.text().catch(() => "");
          if (upstream.status === 429)
            return new Response("Rate limit hit — try again shortly.", { status: 429 });
          if (upstream.status === 402)
            return new Response("AI credits exhausted for this workspace.", { status: 402 });
          return new Response(text || "AI upstream failed", { status: upstream.status });
        }

        const json = (await upstream.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const raw = json.choices?.[0]?.message?.content ?? "";
        const parsed = tryParse(raw);
        if (!parsed) return new Response("AI returned an unparseable mind map", { status: 502 });

        return new Response(JSON.stringify(parsed), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
