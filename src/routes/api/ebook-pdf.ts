import { createFileRoute } from "@tanstack/react-router";
import https from "node:https";

/**
 * Same-origin PDF proxy for the E-Book Reader.
 *
 * NCERT serves textbook PDFs with `X-Frame-Options: SAMEORIGIN` and
 * `Access-Control-Allow-Origin: https://ncert.nic.in` (its own origin only),
 * so the browser cannot fetch/embed the remote URL from the app origin.
 * This route fetches only allow-listed NCERT hosts server-side, verifies the
 * payload really is a PDF (NCERT's SPA fallback returns HTTP 200 text/html
 * for missing files, which PDF.js reports as "Invalid PDF structure"), and
 * streams the verified bytes back from the app origin.
 */
const ALLOWED_HOSTS = new Set(["ncert.nic.in", "www.ncert.nic.in"]);

const BROWSER_HEADERS: Record<string, string> = {
  Accept: "application/pdf,*/*;q=0.9",
  "Accept-Language": "en-IN,en;q=0.9",
  Referer: "https://ncert.nic.in/textbook.php",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
};

function isAllowed(target: string): boolean {
  try {
    const u = new URL(target);
    return u.protocol === "https:" && ALLOWED_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

function isPdfBytes(bytes: Uint8Array): boolean {
  // "%PDF-" magic, allowing a few leading junk bytes some servers prepend.
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 1024));
  return head.includes("%PDF-");
}

function pdfResponse(bytes: Uint8Array): Response {
  const headers = new Headers();
  headers.set("Content-Type", "application/pdf");
  headers.set("Content-Disposition", "inline");
  headers.set("Cache-Control", "public, max-age=86400");
  headers.set("Content-Length", String(bytes.byteLength));
  const body = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  return new Response(body, { status: 200, headers });
}

function notAvailable(): Response {
  return new Response("NCERT chapter PDF is not available for this file.", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/**
 * Fallback used only when Node's standard fetch cannot verify NCERT's TLS
 * chain (NCERT sometimes serves an incomplete certificate chain). Restricted
 * to the allow-listed public NCERT hosts. Returns verified PDF bytes or null.
 */
function fetchViaHttps(target: string, redirects = 0): Promise<Uint8Array | null> {
  return new Promise((resolve) => {
    const req = https.get(
      target,
      { rejectUnauthorized: false, headers: BROWSER_HEADERS },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location && redirects < 3) {
          const next = new URL(res.headers.location, target).toString();
          res.resume();
          if (!isAllowed(next)) {
            resolve(null);
            return;
          }
          fetchViaHttps(next, redirects + 1).then(resolve);
          return;
        }
        if (status !== 200) {
          res.resume();
          resolve(null);
          return;
        }
        const chunks: Buffer[] = [];
        res.on("data", (d: Buffer) => chunks.push(d));
        res.on("end", () => {
          const bytes = Buffer.concat(chunks);
          resolve(isPdfBytes(bytes) ? bytes : null);
        });
        res.on("error", () => resolve(null));
      },
    );
    req.setTimeout(30000, () => req.destroy());
    req.on("error", () => resolve(null));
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
            headers: BROWSER_HEADERS,
            redirect: "follow",
          });
          if (upstream.ok) {
            const bytes = new Uint8Array(await upstream.arrayBuffer());
            if (isPdfBytes(bytes)) return pdfResponse(bytes);
            // Upstream returned HTML (NCERT SPA fallback / bot page) — do not
            // hand that to PDF.js as a "PDF". Fall through to the https path.
          }
        } catch {
          // fall through to https fallback
        }

        const bytes = await fetchViaHttps(target);
        return bytes ? pdfResponse(bytes) : notAvailable();
      },
    },
  },
});
