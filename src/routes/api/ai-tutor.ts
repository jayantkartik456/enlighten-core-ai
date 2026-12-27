import { createFileRoute } from "@tanstack/react-router";
import {
  requireUser,
  streamChat,
  languageFromRequest,
  type ChatMsg,
} from "@/lib/ai.server";
import {
  extractUrls,
  fetchWebPage,
  formatPagesForPrompt,
  formatSearchForPrompt,
  queryFromMessage,
  searchWeb,
  sourcesMarkdown,
  type PageResult,
  type SearchResult,
} from "@/lib/web-research.server";

function todayLabel(): string {
  try {
    return new Date().toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

const SYSTEM = `You are EduNova AI Tutor — a warm, encouraging, brilliant teacher.
- Explain step by step, use analogies when helpful.
- Use Markdown for structure; fenced code blocks for code with language tags.
- Keep answers focused and skimmable. Prefer clarity over length.
- If a student is stuck, offer a hint before the full answer.
- Today's date is ${todayLabel()}. Use it when a question depends on current events.

WEB RESEARCH & WEBSITE ANALYSIS:
- When the student shares a link and "WEBSITE CONTENT" is provided below, ground your answer in that actual page text, say what the page/site says, and point out anything important or missing.
- When "WEB SEARCH RESULTS" are provided, use them for current or factual questions and cite the links inline as Markdown links.
- Never invent URLs, statistics, quotes, or claims that you did not receive or cannot verify. If a page could not be read or results are missing, say so clearly and suggest what to check instead.
- If both Google Search grounding and supplied web results are absent, answer from your own knowledge and clearly flag anything time-sensitive as unverified.`;

function firstSystem(messages: ChatMsg[], extra: string): ChatMsg[] {
  if (!extra.trim()) return messages;
  const copy = [...messages];
  const idx = copy.findIndex((m) => m.role === "system" && typeof m.content === "string");
  if (idx >= 0) {
    copy[idx] = {
      ...copy[idx],
      content: `${copy[idx].content as string}\n\n${extra}`,
    };
  } else {
    copy.unshift({ role: "system", content: extra });
  }
  return copy;
}

function pageContextBlock(pages: PageResult[], failedUrls: string[]): string {
  const text = formatPagesForPrompt(pages);
  const failed = pages.filter((p) => !p.ok).map((p) => `${p.url} (${p.error || "could not be read"})`);
  const parts: string[] = [];
  if (text) {
    parts.push(
      `WEBSITE CONTENT (fetched live by the app from links in the student's message — analyse this actual text, do not guess):\n${text}`,
    );
  }
  if (failed.length || failedUrls.length) {
    const list = [...failed, ...failedUrls].slice(0, 4).join("; ");
    parts.push(
      `Some links could not be fetched: ${list}. If the student asked about one of them, say you could not read it and suggest pasting the relevant text or trying another public link.`,
    );
  }
  return parts.join("\n\n");
}

function searchContextBlock(query: string, results: SearchResult[]): string {
  const header = `WEB SEARCH RESULTS (live results fetched by the app for: "${query}"):`;
  if (!results.length) {
    return `${header}\nNo results were returned. Answer from your own knowledge and say that live results were unavailable for this query.`;
  }
  return `${header}\n${formatSearchForPrompt(
    results,
  )}\n\nUse these real results where relevant, cite them as Markdown links, and tell the student if they do not answer the question. Sources list:\n${sourcesMarkdown(
    results,
  )}`;
}

function shouldSearch(query: string): boolean {
  const q = query.trim();
  if (q.length < 4) return false;
  if (/^(hi|hello|hey|yo|thanks|thank you|ok|okay|sure|help)([!. ]|$)/i.test(q) && q.length < 24) {
    return false;
  }
  return true;
}

/**
 * Make sure every researched answer ends with a Sources list, even if the
 * model forgot to include one. Appends an SSE delta just before completion.
 */
function withSourceFooter(res: Response, sources: SearchResult[]): Response {
  if (!res.ok || !res.body || !sources.length) return res;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let acc = "";
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { value, done } = await reader.read();
      if (done) {
        const footer = sourcesMarkdown(sources);
        const already =
          /\*\*sources\*\*/i.test(acc) || (sources.length > 0 && /\*\*sources\*\*/i.test(acc));
        if (!already) {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ choices: [{ delta: { content: footer } }] })}\n\n`,
            ),
          );
        }
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
        return;
      }
      // Accumulate assistant text to detect an existing Sources section.
      const decoded = decoder.decode(value, { stream: true });
      for (const line of decoded.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const obj = JSON.parse(payload) as { choices?: Array<{ delta?: { content?: string } }> };
          acc += obj.choices?.[0]?.delta?.content ?? "";
        } catch {
          /* ignore */
        }
      }
      controller.enqueue(value);
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });
  return new Response(stream, { status: res.status, headers: res.headers });
}

export const Route = createFileRoute("/api/ai-tutor")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });

        const body = (await request.json().catch(() => ({}))) as {
          messages?: Array<{ role: string; content: string }>;
          web?: boolean;
          topic?: string;
        };
        const messages = Array.isArray(body.messages) ? body.messages : [];
        const safe: ChatMsg[] = messages
          .filter(
            (m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string",
          )
          .slice(-24)
          .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

        if (!safe.length) return new Response("Missing messages", { status: 400 });

        const webEnabled = body.web !== false;
        const language = languageFromRequest(request);

        if (!webEnabled) {
          return streamChat([{ role: "system", content: SYSTEM }, ...safe], { language });
        }

        const lastUser = [...safe].reverse().find((m) => m.role === "user");
        const lastText = typeof lastUser?.content === "string" ? lastUser.content : "";
        const urls = extractUrls(lastText);
        const topicHint = typeof body.topic === "string" ? body.topic.trim().slice(0, 200) : "";
        const query = (topicHint || queryFromMessage(lastText)).slice(0, 240);

        let base: ChatMsg[] = [{ role: "system", content: SYSTEM }, ...safe];
        // Sources to cite in the footer when Google grounding is unavailable.
        const collectedSources: SearchResult[] = [];

        // 1) Read any website links the student shared (works on every provider).
        if (urls.length) {
          const pages = await Promise.all(urls.slice(0, 2).map((u) => fetchWebPage(u)));
          const block = pageContextBlock(pages, urls.slice(2));
          if (block) base = firstSystem(base, block);
          for (const p of pages) {
            if (p.ok && /^https?:\/\//i.test(p.url)) {
              collectedSources.push({
                title: p.title || p.url,
                url: p.url,
                snippet: "",
                source: "Page read",
              });
            }
          }
        }

        // 2) Try Gemini Google Search grounding; if unavailable, fetch real
        //    results from app-side sources and give them to the model.
        let fallbackUsed = false;
        const onGroundingUnavailable = async (): Promise<ChatMsg[]> => {
          if (!shouldSearch(query)) return base;
          const results = await searchWeb(query);
          fallbackUsed = true;
          for (const r of results) {
            if (!collectedSources.some((s) => s.url === r.url)) collectedSources.push(r);
          }
          return firstSystem(base, searchContextBlock(query, results));
        };

        const res = await streamChat(base, {
          language,
          googleSearch: true,
          onGroundingUnavailable,
        });

        // When the model added its own Sources (or Google grounding succeeded),
        // the footer helper sees it and skips duplication.
        return fallbackUsed || collectedSources.length ? withSourceFooter(res, collectedSources) : res;
      },
    },
  },
});
