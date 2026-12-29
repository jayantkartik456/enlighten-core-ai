import { createClient } from "@supabase/supabase-js";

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

export interface ChatOptions {
  model?: string;
  language?: string | null;
  /** Try Gemini's native Google Search grounding first (falls back silently). */
  googleSearch?: boolean;
  /**
   * When Google Search grounding is unavailable, may return replacement
   * messages enriched with app-side search results before the plain request.
   */
  onGroundingUnavailable?: () => Promise<ChatMsg[]>;
}

/* ---------------------------------------------------- Google Search grounding */

/** After a full grounding failure (quota/tool unavailable) skip the probe for a while. */
let groundingCooldownUntil = 0;
const GROUNDING_COOLDOWN_MS = 10 * 60_000;

export function isGroundingAvailable(): boolean {
  return Date.now() >= groundingCooldownUntil;
}

export function markGroundingUnavailable(): void {
  groundingCooldownUntil = Date.now() + GROUNDING_COOLDOWN_MS;
}

type GroundingSource = { uri: string; title: string };

function mergeSystem(messages: ChatMsg[], extra: string): ChatMsg[] {
  const note = `\n\n${extra}`;
  const copy = [...messages];
  const idx = copy.findIndex((m) => m.role === "system" && typeof m.content === "string");
  if (idx >= 0) {
    copy[idx] = { ...copy[idx], content: `${copy[idx].content as string}${note}` };
  } else {
    copy.unshift({ role: "system", content: extra });
  }
  return copy;
}

type Provider = "gemini" | "lovable" | "openrouter" | "openai" | "custom";

interface AiConfig {
  provider: Provider;
  key: string;
  /** OpenAI-compatible chat completions endpoint. */
  endpoint: string;
  /** Native Gemini API root (only for provider === "gemini"). */
  nativeBase?: string;
  model: string;
}

const GEMINI_DEFAULT_MODEL = "gemini-3.5-flash-lite";
/** Models that are known to answer quickly and still exist on the Gemini API. */
const GEMINI_FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
];

/** Retired Gemini models that old routes or saved settings may still ask for. */
const RETIRED_GEMINI_MODELS: Record<string, string> = {
  "gemini-2.0-flash": GEMINI_DEFAULT_MODEL,
  "gemini-2.0-flash-lite": GEMINI_DEFAULT_MODEL,
  "gemini-2.5-flash": GEMINI_DEFAULT_MODEL,
  "gemini-2.5-flash-lite": GEMINI_DEFAULT_MODEL,
  "gemini-2.5-flash-preview": GEMINI_DEFAULT_MODEL,
  "gemini-2.5-pro": GEMINI_DEFAULT_MODEL,
  "gemini-3-flash": GEMINI_DEFAULT_MODEL,
  "gemini-3-pro": GEMINI_DEFAULT_MODEL,
  // gemini-3.8-flash returns 503 for free-tier keys; map it to a working model.
  "gemini-3.8-flash": GEMINI_DEFAULT_MODEL,
};

/**
 * Resolve every configured AI provider, primary first.
 *
 * Gemini supports a pool of keys: `GEMINI_API_KEY` followed by
 * `GEMINI_API_KEY_BACKUP_1..9` (or a comma-separated `GEMINI_API_KEYS`).
 * When one key hits its quota or is rejected we transparently try the next.
 * The remaining providers behave as single-configuration fallbacks:
 * LOVABLE_API_KEY → OPENROUTER_API_KEY → OPENAI_API_KEY → AI_API_KEY + AI_BASE_URL.
 */
export function aiConfigs(): AiConfig[] {
  const env = process.env;
  const geminiKeyList = [
    env.GEMINI_API_KEY,
    env.GOOGLE_API_KEY,
    env.GOOGLE_GENERATIVE_AI_API_KEY,
    ...Array.from({ length: 9 }, (_, i) => env[`GEMINI_API_KEY_BACKUP_${i + 1}`]),
    // Numbered keys as commonly configured in .env (GEMINI_API_KEY1, _2, ...)
    ...Array.from({ length: 9 }, (_, i) => env[`GEMINI_API_KEY${i + 1}`]),
    ...(env.GEMINI_API_KEYS ? env.GEMINI_API_KEYS.split(",") : []),
  ]
    .map((k) => (k || "").trim().replace(/^["']|["']$/g, ""))
    // Ignore template placeholders ("your_gemini_key", ...) committed to the
    // repo — otherwise a deployment with no real secret set tries the junk
    // placeholder key and Google rejects it, instead of falling through to
    // the Lovable/OpenRouter/OpenAI providers below.
    .filter((k) => Boolean(k) && !/^your[_-]/i.test(k)) as string[];

  const uniqueGeminiKeys = Array.from(new Set(geminiKeyList));
  if (uniqueGeminiKeys.length > 0) {
    const base = (env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta")
      .trim()
      .replace(/^["']|["']$/g, "")
      .replace(/\/+$/, "");
    const configuredModel = (env.AI_MODEL || GEMINI_DEFAULT_MODEL).trim().replace(/^["']|["']$/g, "");
    return uniqueGeminiKeys.map((key) => ({
      provider: "gemini" as const,
      key,
      endpoint: `${base}/openai/chat/completions`,
      nativeBase: base,
      model: configuredModel,
    }));
  }
  // Same placeholder guard as the Gemini pool above ("your_openai_key" etc.).
  const realKey = (v?: string) => (v && !/^your[_-]/i.test(v.trim()) ? v : undefined);
  const lovableKey = realKey(env.LOVABLE_API_KEY);
  const openrouterKey = realKey(env.OPENROUTER_API_KEY);
  const openaiKey = realKey(env.OPENAI_API_KEY);
  if (lovableKey) {
    return [
      {
        provider: "lovable",
        key: lovableKey,
        endpoint: "https://ai.gateway.lovable.dev/v1/chat/completions",
        model: env.AI_MODEL || "google/gemini-2.5-flash",
      },
    ];
  }
  if (openrouterKey) {
    return [
      {
        provider: "openrouter",
        key: openrouterKey,
        endpoint: "https://openrouter.ai/api/v1/chat/completions",
        model: env.AI_MODEL || "google/gemini-2.5-flash",
      },
    ];
  }
  if (openaiKey) {
    const base = (env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
    return [
      {
        provider: "openai",
        key: openaiKey,
        endpoint: `${base}/chat/completions`,
        model: env.AI_MODEL || "gpt-4o-mini",
      },
    ];
  }
  if (env.AI_API_KEY && env.AI_BASE_URL) {
    const base = env.AI_BASE_URL.replace(/\/+$/, "");
    return [
      {
        provider: "custom",
        key: env.AI_API_KEY,
        endpoint: base.endsWith("/chat/completions") ? base : `${base}/chat/completions`,
        model: env.AI_MODEL || "gpt-4o-mini",
      },
    ];
  }
  return [];
}

export function aiConfig(): AiConfig | null {
  return aiConfigs()[0] ?? null;
}

export function isAiConfigured(): boolean {
  return aiConfigs().length > 0;
}

export function aiNotConfiguredMessage(): string {
  return "AI isn't connected yet. Add a free GEMINI_API_KEY (from aistudio.google.com/apikey) to the .env file and restart the app.";
}

export function missingAiResponse(): Response {
  return new Response(aiNotConfiguredMessage(), { status: 503 });
}

function normalizeModelName(name: string): string {
  return name.trim().replace(/^["']|["']$/g, "").replace(/^models\//, "");
}

/**
 * Returns the ordered list of models to try for one provider/key. Requests for
 * retired Gemini models are mapped to a current replacement, then current
 * fallbacks are appended so a model retirement cannot take the app offline.
 */
function resolveModels(cfg: AiConfig, requested?: string): string[] {
  const req = normalizeModelName(requested || cfg.model || "");
  if (!req) return cfg.provider === "gemini" ? [GEMINI_DEFAULT_MODEL] : [cfg.model];

  if (cfg.provider === "gemini") {
    const bare = normalizeModelName(req.replace(/^google\//, ""));
    const explicit = process.env.AI_MODEL
      ? normalizeModelName(process.env.AI_MODEL).replace(/^google\//, "")
      : "";
    // A retired AI_MODEL in .env should not override a valid per-request model.
    const explicitValid = explicit && !RETIRED_GEMINI_MODELS[explicit] ? explicit : "";
    const wanted = explicitValid || bare;
    const mapped = RETIRED_GEMINI_MODELS[wanted] ?? wanted;
    const ordered = /^gemini-[a-z0-9.\-]+$/i.test(mapped)
      ? [mapped, ...GEMINI_FALLBACK_MODELS]
      : [GEMINI_DEFAULT_MODEL, ...GEMINI_FALLBACK_MODELS];
    return Array.from(new Set(ordered));
  }

  if (cfg.provider === "lovable" || cfg.provider === "openrouter") {
    return [/^gemini-/.test(req) ? `google/${req}` : req];
  }
  if (cfg.provider === "openai") {
    return [/^(gpt|o\d|chatgpt)/i.test(req) ? req : cfg.model];
  }
  return [req];
}

// ---------------------------------------------------------------- languages

export const AI_LANGUAGES: Record<string, string> = {
  en: "English",
  hi: "Hindi",
  bn: "Bengali",
  ta: "Tamil",
  te: "Telugu",
  mr: "Marathi",
  gu: "Gujarati",
  kn: "Kannada",
  ml: "Malayalam",
  pa: "Punjabi",
  ur: "Urdu",
  es: "Spanish",
  fr: "French",
  de: "German",
  pt: "Portuguese",
  ar: "Arabic",
  zh: "Chinese",
  ja: "Japanese",
  id: "Indonesian",
  ru: "Russian",
};

export function normalizeLanguage(code?: string | null): string {
  const c = String(code || "").trim().toLowerCase().split(/[-_]/)[0];
  return c && AI_LANGUAGES[c] ? c : "en";
}

export function languageName(code?: string | null): string {
  return AI_LANGUAGES[normalizeLanguage(code)] ?? "English";
}

export function languageFromRequest(request: Request): string {
  return normalizeLanguage(request.headers.get("x-app-language") || "en");
}

export function languageInstruction(code?: string | null): string {
  const c = normalizeLanguage(code);
  if (c === "en") return "";
  return `\n\nLANGUAGE: Write every human-readable value (headings, explanations, bullets, titles, questions, answers, notes) in ${AI_LANGUAGES[c]} using its native script. Keep JSON keys, code blocks, formulas, symbols and URLs unchanged.`;
}

export function withLanguage(messages: ChatMsg[], language?: string | null): ChatMsg[] {
  const instruction = languageInstruction(language);
  if (!instruction) return messages;
  const copy = messages.map((m) => ({ ...m }));
  const sys = copy.find((m) => m.role === "system" && typeof m.content === "string");
  if (sys) {
    sys.content = `${sys.content as string}${instruction}`;
  } else {
    copy.unshift({ role: "system", content: instruction.trim() });
  }
  return copy;
}

// ------------------------------------------------------------------ errors

function upstreamError(status: number, text: string): Response {
  const raw = (text || "").trim();
  let detail = "";
  try {
    const parsed = JSON.parse(raw) as
      | { error?: { message?: string } | string; message?: string }
      | Array<{ error?: { message?: string } | string; message?: string }>;
    const first = (Array.isArray(parsed) ? parsed[0] : parsed) as
      | { error?: { message?: string } | string; message?: string }
      | undefined;
    detail =
      (typeof first?.error === "string" ? first.error : first?.error?.message) ||
      first?.message ||
      "";
  } catch {
    detail = raw;
  }
  detail = detail.slice(0, 400);
  if (status === 429) {
    return new Response(
      "Every configured AI key is busy or has reached its rate limit. Please try again in a minute.",
      { status: 429 },
    );
  }
  if (status === 402) {
    return new Response(
      "AI allowance is exhausted for the configured account. Add another key or check your billing.",
      { status: 402 },
    );
  }
  if (
    status === 401 ||
    status === 403 ||
    /api key not valid|api_key_invalid|invalid api key/i.test(raw)
  ) {
    return new Response(
      "The AI provider rejected the API key. Check GEMINI_API_KEY (and its backups) in the .env file and restart the app.",
      { status: 502 },
    );
  }
  if (status === 404 || /no longer available to new users|model.*not found/i.test(raw)) {
    return new Response(
      "The configured AI model is unavailable. Update AI_MODEL in .env to a current Gemini model and restart.",
      { status: 502 },
    );
  }
  return new Response(detail || `AI request failed (${status})`, {
    status: status >= 400 ? status : 502,
  });
}

/** A model-level failure: try the next model or key before giving up. */
function isModelUnavailable(status: number, text: string): boolean {
  return (
    status === 404 ||
    /no longer available to new users|model.*not found|not found for api version|is not supported for generatecontent/i.test(
      text,
    )
  );
}

/** A key-level failure: move on to the next configured key. */
function isKeyOrQuotaFailure(status: number, text: string): boolean {
  return (
    status === 429 ||
    status === 402 ||
    status === 401 ||
    status === 403 ||
    /api key not valid|api_key_invalid|invalid api key|exceeded your current quota|quota exceeded|rate.?limit|billing/i.test(
      text,
    )
  );
}

function isRetryableStatus(status: number): boolean {
  return [408, 409, 425, 500, 502, 503, 504].includes(status);
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

// --------------------------------------------------------------- streaming

const SSE_HEADERS = {
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache",
  Connection: "keep-alive",
};

function dataUrlToInline(url: string): { mimeType: string; data: string } | null {
  const m = /^data:([^;,]+);base64,([\s\S]+)$/.exec(url);
  if (!m) return null;
  return { mimeType: m[1], data: m[2] };
}

function needsNativeGemini(messages: ChatMsg[]): boolean {
  return messages.some(
    (m) => Array.isArray(m.content) && m.content.some((p) => p.type === "file"),
  );
}

function toNativeContents(messages: ChatMsg[]) {
  const systemParts: string[] = [];
  const contents: Array<{ role: "user" | "model"; parts: Array<Record<string, unknown>> }> = [];
  for (const msg of messages) {
    if (msg.role === "system") {
      if (typeof msg.content === "string") systemParts.push(msg.content);
      else systemParts.push(msg.content.filter((p) => p.type === "text").map((p) => (p as { text: string }).text).join("\n"));
      continue;
    }
    const parts: Array<Record<string, unknown>> = [];
    if (typeof msg.content === "string") {
      parts.push({ text: msg.content });
    } else {
      for (const p of msg.content) {
        if (p.type === "text") parts.push({ text: p.text });
        else if (p.type === "image_url") {
          const inline = dataUrlToInline(p.image_url.url);
          if (inline) parts.push({ inlineData: inline });
          else parts.push({ fileData: { fileUri: p.image_url.url } });
        } else if (p.type === "file") {
          const inline = dataUrlToInline(p.file.file_data);
          if (inline) parts.push({ inlineData: inline });
        }
      }
    }
    contents.push({ role: msg.role === "assistant" ? "model" : "user", parts });
  }
  return { systemParts, contents };
}

type NativeStreamOptions = {
  tools?: Array<Record<string, unknown>>;
  /** Collect Google Search grounding citations and append them as Sources. */
  collectSources?: boolean;
};

async function streamGeminiNative(
  cfg: AiConfig,
  model: string,
  messages: ChatMsg[],
  nativeOpts: NativeStreamOptions = {},
): Promise<Response> {
  const { systemParts, contents } = toNativeContents(messages);
  const url = `${cfg.nativeBase}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(cfg.key)}`;
  const upstream = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...(systemParts.length
        ? { systemInstruction: { parts: [{ text: systemParts.join("\n\n") }] } }
        : {}),
      contents,
      ...(nativeOpts.tools?.length ? { tools: nativeOpts.tools } : {}),
      generationConfig: { temperature: 0.4, maxOutputTokens: 8192 },
    }),
  });
  // Callers inspect the raw response and rotate keys/models when it fails.
  if (!upstream.ok || !upstream.body) return upstream;
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";
  const sources: GroundingSource[] = [];
  const seenSources = new Set<string>();
  const transform = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      buffer += decoder.decode(chunk, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        let text = "";
        let finished = false;
        try {
          const obj = JSON.parse(payload) as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string }> };
              finishReason?: string;
              groundingMetadata?: {
                groundingChunks?: Array<{
                  web?: { uri?: string; title?: string };
                }>;
              };
            }>;
          };
          const cand = obj.candidates?.[0];
          text = (cand?.content?.parts ?? []).map((p) => p.text ?? "").join("");
          finished = !!cand?.finishReason;
          if (nativeOpts.collectSources) {
            for (const g of cand?.groundingMetadata?.groundingChunks ?? []) {
              const uri = g.web?.uri || "";
              const title = (g.web?.title || "").trim() || uri;
              if (!/^https?:\/\//i.test(uri) || seenSources.has(uri)) continue;
              seenSources.add(uri);
              sources.push({ uri, title });
            }
          }
        } catch {
          continue;
        }
        if (text) {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`),
          );
        }
        if (finished) controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      }
    },
    flush(controller) {
      if (nativeOpts.collectSources && sources.length) {
        const list = sources
          .slice(0, 6)
          .map((s) => `- [${s.title.replace(/\[|\]/g, "")}](${s.uri})`)
          .join("\n");
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ choices: [{ delta: { content: `\n\n**Sources**\n${list}` } }] })}\n\n`,
          ),
        );
      }
      controller.enqueue(encoder.encode("data: [DONE]\n\n"));
    },
  });
  return new Response(upstream.body.pipeThrough(transform), { headers: SSE_HEADERS });
}

/** Streamed chat completion — returns an OpenAI-style SSE stream for the client. */
export async function streamChat(messages: ChatMsg[], opts: ChatOptions = {}): Promise<Response> {
  const configs = aiConfigs();
  if (!configs.length) return missingAiResponse();
  const localized = withLanguage(messages, opts.language);

  let plainMessages = localized;

  if (opts.googleSearch) {
    if (isGroundingAvailable() && configs[0]?.provider === "gemini" && !needsNativeGemini(localized)) {
      let attempts = 0;
      const MAX_GROUNDING_ATTEMPTS = 7;
      let grounded = false;
      outer: for (const cfg of configs) {
        if (cfg.provider !== "gemini") continue;
        for (const model of resolveModels(cfg, opts.model)) {
          if (attempts >= MAX_GROUNDING_ATTEMPTS) break outer;
          attempts++;
          try {
            const upstream = await streamGeminiNative(cfg, model, localized, {
              tools: [{ google_search: {} }],
              collectSources: true,
            });
            if (upstream.ok && upstream.body) {
              grounded = true;
              return upstream;
            }
            const text = await upstream.text().catch(() => "");
            // Grounding failures are non-fatal: try another key/model, then
            // fall back to a plain answer with app-side web research.
            const retryable =
              isModelUnavailable(upstream.status, text) ||
              isKeyOrQuotaFailure(upstream.status, text) ||
              isRetryableStatus(upstream.status) ||
              upstream.status === 400;
            if (!retryable) break outer;
          } catch {
            // network error — try next key
          }
        }
      }
      if (!grounded) markGroundingUnavailable();
    }
    // App-side fallback context (real search results) when Google grounding
    // was unavailable or cooling down.
    if (opts.onGroundingUnavailable) {
      try {
        plainMessages = await opts.onGroundingUnavailable();
      } catch {
        /* keep original messages */
      }
    }
  }

  let lastStatus = 502;
  let lastText = "";
  for (const cfg of configs) {
    for (const model of resolveModels(cfg, opts.model)) {
      try {
        const useNative = cfg.provider === "gemini" && needsNativeGemini(plainMessages);
        const upstream = useNative
          ? await streamGeminiNative(cfg, model, plainMessages)
          : await fetch(cfg.endpoint, {
              method: "POST",
              headers: {
                Authorization: `Bearer ${cfg.key}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ model, stream: true, messages: plainMessages }),
            });

        if (upstream.ok && upstream.body) {
          return useNative
            ? upstream
            : new Response(upstream.body, { headers: SSE_HEADERS });
        }

        const text = await upstream.text().catch(() => "");
        lastStatus = upstream.ok ? 502 : upstream.status;
        lastText = text;
        if (isModelUnavailable(lastStatus, text)) continue;
        if (isKeyOrQuotaFailure(lastStatus, text) || isRetryableStatus(lastStatus)) break;
        return upstreamError(lastStatus, text);
      } catch (err) {
        // Network error / timeout — try the next key.
        lastStatus = 502;
        lastText = errorText(err);
        break;
      }
    }
  }
  return upstreamError(lastStatus, lastText);
}

// ------------------------------------------------------------- JSON chatting

/** Non-streaming JSON-object completion. Returns parsed JSON or a Response error. */
export async function jsonChat<T>(
  messages: ChatMsg[],
  opts: ChatOptions = {},
): Promise<{ ok: true; data: T } | { ok: false; response: Response }> {
  const configs = aiConfigs();
  if (!configs.length) return { ok: false, response: missingAiResponse() };
  const base = withLanguage(messages, opts.language);
  // Gemini's OpenAI-compatible layer is tried with response_format first and
  // retried with an explicit instruction if the model rejects JSON mode.
  const jsonModeFallback = base.map((m, i) => {
    if (i !== 0 || m.role !== "system" || typeof m.content !== "string") return m;
    return {
      ...m,
      content: `${m.content}\n\nReturn ONLY a single valid JSON object, with no prose or markdown fences.`,
    };
  });

  let lastStatus = 502;
  let lastText = "";
  let parseFailures = 0;

  for (const cfg of configs) {
    for (const model of resolveModels(cfg, opts.model)) {
      try {
        const attempt = (useJsonMode: boolean) => {
          const body: Record<string, unknown> = {
            model,
            messages: useJsonMode ? base : jsonModeFallback,
          };
          if (useJsonMode) body.response_format = { type: "json_object" };
          if (cfg.provider === "openrouter") body.usage = { include: true };
          return fetch(cfg.endpoint, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${cfg.key}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
          });
        };

        let upstream = await attempt(true);
        if (upstream.status === 400) {
          const text = await upstream.text().catch(() => "");
          if (/response_format|json_object|response mime/i.test(text)) {
            upstream = await attempt(false);
          } else {
            lastStatus = 400;
            lastText = text;
            if (isKeyOrQuotaFailure(400, text)) break;
            return { ok: false, response: upstreamError(400, text) };
          }
        }

        if (!upstream.ok) {
          const text = await upstream.text().catch(() => "");
          lastStatus = upstream.status;
          lastText = text;
          if (isModelUnavailable(upstream.status, text)) continue;
          if (isKeyOrQuotaFailure(upstream.status, text) || isRetryableStatus(upstream.status)) {
            break;
          }
          return { ok: false, response: upstreamError(upstream.status, text) };
        }

        const json = (await upstream.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const raw = json.choices?.[0]?.message?.content ?? "";
        const parsed = extractJson<T>(raw);
        if (!parsed) {
          parseFailures++;
          lastStatus = 502;
          lastText = "AI returned unparseable output";
          if (parseFailures >= 3) {
            return { ok: false, response: new Response(lastText, { status: 502 }) };
          }
          continue;
        }
        return { ok: true, data: parsed };
      } catch (err) {
        lastStatus = 502;
        lastText = errorText(err);
        break;
      }
    }
  }

  return { ok: false, response: upstreamError(lastStatus, lastText) };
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
