/**
 * Server-side web research helpers used by the AI Tutor.
 *
 * Google Search grounding via Gemini is tried first (see ai.server.ts). When
 * that is unavailable for the configured API keys, these helpers give the
 * tutor real, fetched web material instead of letting it guess:
 *   - fetchWebPage(): reads a URL shared by the student so the tutor can
 *     analyse the actual page content.
 *   - searchWeb(): looks up encyclopedic + recent-news results for the
 *     student's question.
 */

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 EduNovaAI/1.0";

const BLOCKED_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata",
  "instance-data",
]);

function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return true;
  if (BLOCKED_HOSTS.has(host)) return true;
  if (host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".localhost")) return true;
  if (host === "::1" || host === "::" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80")) {
    return true;
  }
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

/** Only public http(s) URLs may be fetched by the server. */
export function isSafePublicUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (u.username || u.password) return null;
    if (isPrivateHost(u.hostname)) return null;
    return u;
  } catch {
    return null;
  }
}

export function extractUrls(text: string): string[] {
  const matches = String(text || "").match(/https?:\/\/[^\s<>"'`)\]]+/gi) ?? [];
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const raw of matches) {
    const cleaned = raw.replace(/[.,;:!?]+$/g, "").replace(/&amp;/g, "&");
    const safe = isSafePublicUrl(cleaned);
    if (!safe) continue;
    const key = safe.toString();
    if (seen.has(key)) continue;
    seen.add(key);
    urls.push(key);
    if (urls.length >= 3) break;
  }
  return urls;
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  copy: "©",
  reg: "®",
  trade: "™",
};

function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : "";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const n = parseInt(dec, 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : "";
    })
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[String(name).toLowerCase()] ?? m);
}

function htmlToText(html: string): { title: string; text: string } {
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const title = titleMatch ? decodeEntities(titleMatch[1].replace(/\s+/g, " ")).trim() : "";
  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|canvas|template|iframe|nav|footer|header|form|aside)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/?(p|div|section|article|main|h[1-6]|li|ul|ol|tr|table|br|hr|blockquote|pre)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  const text = decodeEntities(cleaned)
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n")
    .slice(0, 9000);
  return { title, text };
}

export type PageResult = {
  url: string;
  title: string;
  text: string;
  ok: boolean;
  error?: string;
};

/** Fetch a public web page and return readable text for the tutor. */
export async function fetchWebPage(rawUrl: string): Promise<PageResult> {
  const safe = isSafePublicUrl(rawUrl);
  if (!safe) return { url: rawUrl, title: "", text: "", ok: false, error: "Blocked URL" };
  try {
    const res = await fetch(safe.toString(), {
      headers: {
        "User-Agent": UA,
        Accept: "text/html,application/xhtml+xml,application/json,text/plain;q=0.9,*/*;q=0.5",
        "Accept-Language": "en-US,en;q=0.9",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) {
      return { url: safe.toString(), title: "", text: "", ok: false, error: `HTTP ${res.status}` };
    }
    // A redirect could land on a private host; re-validate the final URL.
    if (!isSafePublicUrl(res.url)) {
      return { url: safe.toString(), title: "", text: "", ok: false, error: "Blocked redirect" };
    }
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (ct && !/text\/|json|xml|html/.test(ct)) {
      return { url: res.url, title: "", text: "", ok: false, error: `Unsupported content type (${ct})` };
    }
    const raw = (await res.text()).slice(0, 450000);
    if (/json/.test(ct)) {
      return { url: res.url, title: safe.hostname, text: raw.slice(0, 7000), ok: true };
    }
    if (!/html/.test(ct) && !/<html|<body|<title/i.test(raw)) {
      return { url: res.url, title: safe.hostname, text: raw.trim().slice(0, 9000), ok: true };
    }
    const { title, text } = htmlToText(raw);
    return { url: res.url, title: title || safe.hostname, text, ok: !!text.trim() };
  } catch (err) {
    return { url: safe.toString(), title: "", text: "", ok: false, error: errorMessage(err) };
  }
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    if (err.name === "TimeoutError" || /aborted|timeout/i.test(err.message)) return "Timed out";
    return err.message.slice(0, 160);
  }
  return String(err).slice(0, 160);
}

export type SearchResult = { title: string; url: string; snippet: string; source: string };

function stripHtml(s: string): string {
  return decodeEntities(String(s || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function firstTag(xml: string, tag: string): string {
  const m = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i").exec(xml);
  if (!m) return "";
  return m[1].replace(/^<!\[CDATA\[|\]\]>$/g, "").trim();
}

/** Wikipedia search (encyclopedic background). */
async function wikipediaSearch(query: string, limit = 4): Promise<SearchResult[]> {
  const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    query,
  )}&format=json&srlimit=${limit}&srprop=snippet`;
  const res = await fetch(url, {
    headers: { "User-Agent": "EduNovaAI/1.0 (educational app; contact: support@edunova.ai)" },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) return [];
  const json = (await res.json()) as {
    query?: { search?: Array<{ title: string; snippet: string }> };
  };
  return (json.query?.search ?? []).map((r) => ({
    title: r.title,
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(r.title.replace(/ /g, "_"))}`,
    snippet: stripHtml(r.snippet).slice(0, 220),
    source: "Wikipedia",
  }));
}

/** DuckDuckGo Instant Answer topic summary. */
async function duckDuckGoSummary(query: string): Promise<SearchResult[]> {
  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
  const res = await fetch(url, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return [];
  const json = (await res.json()) as {
    AbstractText?: string;
    AbstractURL?: string;
    Heading?: string;
    RelatedTopics?: Array<{ Text?: string; FirstURL?: string; Topics?: Array<{ Text?: string; FirstURL?: string }> }>;
  };
  const results: SearchResult[] = [];
  if (json.AbstractText && json.AbstractURL) {
    results.push({
      title: json.Heading || "Overview",
      url: json.AbstractURL,
      snippet: json.AbstractText.slice(0, 280),
      source: "DuckDuckGo",
    });
  }
  for (const topic of json.RelatedTopics ?? []) {
    const items = topic.Topics ?? [topic];
    for (const item of items) {
      if (!item.FirstURL || !item.Text) continue;
      results.push({
        title: item.Text.split(" - ")[0].slice(0, 90),
        url: item.FirstURL,
        snippet: item.Text.slice(0, 200),
        source: "DuckDuckGo",
      });
      if (results.length >= 4) break;
    }
    if (results.length >= 4) break;
  }
  return results;
}

/** Google News RSS search (current events). */
async function googleNewsSearch(query: string, limit = 4): Promise<SearchResult[]> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;
  const res = await fetch(url, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) return [];
  const xml = await res.text();
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0, limit);
  return items
    .map((m) => {
      const block = m[1];
      const title = stripHtml(firstTag(block, "title"));
      const link = firstTag(block, "link");
      const pub = firstTag(block, "pubDate");
      const src = stripHtml(firstTag(block, "source"));
      if (!title || !/^https?:\/\//.test(link)) return null;
      return {
        title,
        url: link,
        snippet: `${src ? `${src} · ` : ""}${pub}`.trim() || "Recent news result",
        source: "Google News",
      };
    })
    .filter((x): x is SearchResult => !!x);
}

/** Real web results from public sources; resilient when a source fails. */
export async function searchWeb(query: string): Promise<SearchResult[]> {
  const q = query.replace(/\s+/g, " ").trim().slice(0, 240);
  if (!q) return [];
  const settled = await Promise.allSettled([
    duckDuckGoSummary(q),
    wikipediaSearch(q),
    googleNewsSearch(q),
  ]);
  const seen = new Set<string>();
  const results: SearchResult[] = [];
  for (const s of settled) {
    if (s.status !== "fulfilled") continue;
    for (const r of s.value) {
      const key = r.url.replace(/\/$/, "");
      if (seen.has(key)) continue;
      seen.add(key);
      results.push(r);
    }
  }
  return results.slice(0, 8);
}

/** Condense the latest student message into a search query. */
export function queryFromMessage(text: string): string {
  const withoutUrls = String(text || "")
    .replace(/https?:\/\/[^\s<>"'`)\]]+/gi, " ")
    .replace(/\[Study context:[^\]]*\]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (withoutUrls.length >= 3) return withoutUrls.slice(0, 220);
  return withoutUrls;
}

export function formatPagesForPrompt(pages: PageResult[]): string {
  const ok = pages.filter((p) => p.ok && p.text.trim());
  if (!ok.length) return "";
  return ok
    .map(
      (p, i) =>
        `### Page ${i + 1}: ${p.title}\nURL: ${p.url}\nContent (truncated to readable text):\n${p.text.slice(
          0,
          6500,
        )}`,
    )
    .join("\n\n");
}

export function formatSearchForPrompt(results: SearchResult[]): string {
  if (!results.length) return "";
  return results
    .map(
      (r, i) =>
        `${i + 1}. [${r.title}](${r.url}) (${r.source})${r.snippet ? ` — ${r.snippet}` : ""}`,
    )
    .join("\n");
}

export function sourcesMarkdown(results: SearchResult[]): string {
  if (!results.length) return "";
  const lines = results.slice(0, 6).map((r) => `- [${r.title.replace(/\[|\]/g, "")}](${r.url}) (${r.source})`);
  return `\n\n**Sources**\n${lines.join("\n")}`;
}
