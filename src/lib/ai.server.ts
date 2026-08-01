import { createClient } from "@supabase/supabase-js";

const GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";

/** Validate the Supabase bearer token on an incoming API request. */
export async function requireUser(request: Request): Promise<string | null> {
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

export type ChatContent =
  | string
  | Array<
      | { type: "text"; text: string }
      | { type: "image_url"; image_url: { url: string } }
      | { type: "file"; file: { filename: string; file_data: string } }
    >;

export interface ChatMsg {
  role: "system" | "user" | "assistant";
  content: ChatContent;
}

function gatewayError(status: number, text: string) {
  if (status === 429) return new Response("Rate limit hit — try again shortly.", { status: 429 });
  if (status === 402)
    return new Response("AI credits exhausted for this workspace.", { status: 402 });
  return new Response(text || "AI request failed", { status });
}

/** Streamed chat completion — returns the raw SSE stream to forward to the client. */
export async function streamChat(
  messages: ChatMsg[],
  model = "google/gemini-2.5-flash",
): Promise<Response> {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });

  const upstream = await fetch(GATEWAY, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, stream: true, messages }),
  });

  if (!upstream.ok || !upstream.body) {
    return gatewayError(upstream.status, await upstream.text().catch(() => ""));
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

/** Non-streaming JSON-object completion. Returns parsed JSON or a Response error. */
export async function jsonChat<T>(
  messages: ChatMsg[],
  model = "google/gemini-2.5-flash",
): Promise<{ ok: true; data: T } | { ok: false; response: Response }> {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) return { ok: false, response: new Response("Missing LOVABLE_API_KEY", { status: 500 }) };

  const upstream = await fetch(GATEWAY, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, response_format: { type: "json_object" }, messages }),
  });

  if (!upstream.ok) {
    return {
      ok: false,
      response: gatewayError(upstream.status, await upstream.text().catch(() => "")),
    };
  }

  const json = (await upstream.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const raw = json.choices?.[0]?.message?.content ?? "";
  const parsed = extractJson<T>(raw);
  if (!parsed) {
    return { ok: false, response: new Response("AI returned unparseable output", { status: 502 }) };
  }
  return { ok: true, data: parsed };
}

export function extractJson<T>(raw: string): T | null {
  const cleaned = raw.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end < 0) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}
