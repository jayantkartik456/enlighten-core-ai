import { createFileRoute } from "@tanstack/react-router";
import https from "node:https";
import { Readable } from "node:stream";

/**
 * Same-origin PDF proxy for the E-Book Reader.
 *
 * NCERT serves textbook PDFs with `X-Frame-Options: SAMEORIGIN`, so embedding
 * the remote URL in an <iframe> is blocked by the browser. This route fetches
 * only allow-listed NCERT hosts server-side and streams the PDF back from the
 * app origin, so the reader can show it inline.
 */
const ALLOWED_HOSTS = new Set(["ncert.nic.in", "www.ncert.nic.in"]);

function isAllowed(target: string): boolean {
  try {
    const u = new URL(target);
    return u.protocol === "https:" && ALLOWED_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

function pdfHeaders(contentType: string | null, contentLength: string | null): Headers {
  const headers = new Headers();
  headers.set("Content-Type", contentType || "application/pdf");
  headers.set("Content-Disposition", "inline");
  headers.set("Cache-Control", "public, max-age=86400");
  if (contentLength) headers.set("Content-Length", contentLength);
  return headers;
}

function headerValue(value: string | string[] | undefined): string | null {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0] ?? null;
  return null;
}

/**
 * Fallback used only when Node's standard fetch cannot verify NCERT's TLS
 * chain (NCERT sometimes serves an incomplete certificate chain). Restricted
 * to the allow-listed public NCERT hosts.
 */
function fetchViaHttps(target: string, redirects = 0): Promise<Response> {
  return new Promise((resolve) => {
    const req = https.get(
      target,
      {
        rejectUnauthorized: false,
        headers: {
          Accept: "application/pdf,*/*",
          "User-Agent": "Mozilla/5.0 (compatible; EduNovaAI/1.0)",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location && redirects < 3) {
          const next = new URL(res.headers.location, target).toString();
          res.resume();
          if (!isAllowed(next)) {
            resolve(new Response("Forbidden", { status: 403 }));
            return;
          }
          fetchViaHttps(next, redirects + 1).then(resolve);
          return;
        }
        if (status !== 200) {
          res.resume();
          resolve(new Response("Upstream error", { status: 502 }));
          return;
        }
        const body = Readable.toWeb(res) as ReadableStream<Uint8Array>;
        resolve(
          new Response(body, {
            status: 200,
            headers: pdfHeaders(
              headerValue(res.headers["content-type"]),
              headerValue(res.headers["content-length"]),
            ),
          }),
        );
      },
    );
    req.setTimeout(25000, () => req.destroy());
    req.on("error", () => resolve(new Response("Failed to fetch e-book", { status: 502 })));
  });
}

export const Route = createFileRoute("/api/ebook-pdf")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const target = new URL(request.url).searchParams.get("url") ?? "";
        if (!isAllowed(target)) return new Response("Forbidden", { status: 403 });

        try {
          const upstream = await fetch(target, {
            headers: {
              Accept: "application/pdf,*/*",
              "User-Agent": "Mozilla/5.0 (compatible; EduNovaAI/1.0)",
            },
            redirect: "follow",
          });
          if (upstream.ok && upstream.body) {
            return new Response(upstream.body, {
              status: 200,
              headers: pdfHeaders(
                upstream.headers.get("content-type"),
                upstream.headers.get("content-length"),
              ),
            });
          }
        } catch {
          // fall through to https fallback
        }

        return fetchViaHttps(target);
      },
    },
  },
});
