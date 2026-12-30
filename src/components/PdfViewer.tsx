import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { Button } from "@/components/ui/button";

type PdfViewerProps = {
  src: string;
  title?: string;
  /** Optional URL for the "Open in new tab" fallback link. */
  fallbackHref?: string;
};

/**
 * Renders PDF pages onto a canvas with PDF.js, so e-books work in-app
 * regardless of the browser's built-in PDF plugin.
 */
export function PdfViewer({ src, title, fallbackHref }: PdfViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<any>(null);

  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageNum, setPageNum] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resizeTick, setResizeTick] = useState(0);
  const [retryTick, setRetryTick] = useState(0);
  const [useBrowserViewer, setUseBrowserViewer] = useState(false);

  // Re-render when the reader panel changes width.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let raf: number | null = null;
    const ro = new ResizeObserver(() => {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setResizeTick((t) => t + 1));
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  // Load the PDF document.
  useEffect(() => {
    let cancelled = false;
    let loadingTask: any = null;
    setLoading(true);
    setError(null);
    setNumPages(0);
    setPageNum(1);
    setZoom(1);
    setPdfDoc(null);
    setUseBrowserViewer(false);

    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
        loadingTask = pdfjs.getDocument({ url: src });
        const pdf = await loadingTask.promise;
        if (cancelled) {
          try {
            pdf.destroy();
          } catch {
            /* ignore */
          }
          return;
        }
        setPdfDoc(pdf);
        setNumPages(pdf.numPages);
      } catch (err: any) {
        if (!cancelled) {
          console.error("PDF load failed:", err);
          setError(err?.message || "Could not load this PDF.");
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      try {
        loadingTask?.destroy();
      } catch {
        /* ignore */
      }
      try {
        renderTaskRef.current?.cancel();
      } catch {
        /* ignore */
      }
    };
  }, [src, retryTick]);

  // Render the current page onto the canvas.
  useEffect(() => {
    const pdf = pdfDoc;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!pdf || !canvas || !container) return;

    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const page = await pdf.getPage(pageNum);
        if (cancelled) return;

        try {
          renderTaskRef.current?.cancel();
        } catch {
          /* ignore */
        }

        const unscaled = page.getViewport({ scale: 1 });
        const availableWidth = Math.max(container.clientWidth - 40, 240);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const fitScale = availableWidth / unscaled.width;
        const viewport = page.getViewport({ scale: fitScale * zoom * dpr });

        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
        canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas is not supported in this browser");

        const task = page.render({ canvas, canvasContext: ctx, viewport });
        renderTaskRef.current = task;
        await task.promise;

        if (!cancelled) {
          setError(null);
          setLoading(false);
        }
      } catch (err: any) {
        if (cancelled || err?.name === "RenderingCancelledException") return;
        console.error("PDF render failed:", err);
        setError(err?.message || "Could not render this page.");
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      try {
        renderTaskRef.current?.cancel();
      } catch {
        /* ignore */
      }
    };
  }, [pdfDoc, pageNum, zoom, resizeTick]);

  // Jump back to the top when changing page or document.
  useEffect(() => {
    containerRef.current?.scrollTo({ top: 0 });
  }, [pageNum, src]);

  const fallback = fallbackHref || src;

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
      <div
        ref={containerRef}
        className="relative h-[60vh] min-h-[420px] w-full overflow-auto bg-muted/40 p-2 sm:p-3"
      >
        {useBrowserViewer ? (
          <>
            <iframe
              src={src}
              title={title || "PDF document"}
              className="h-full min-h-[420px] w-full rounded-md bg-white"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setUseBrowserViewer(false);
                setRetryTick((t) => t + 1);
              }}
              className="absolute right-3 top-3 rounded-lg text-xs shadow"
            >
              Back to page view
            </Button>
          </>
        ) : (
          <canvas
            ref={canvasRef}
            className="mx-auto block rounded-md bg-white shadow-sm"
            aria-label={title ? `${title} — page ${pageNum}` : "E-book page"}
          />
        )}

        {loading && !error && !useBrowserViewer && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/40">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}

        {error && !useBrowserViewer && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/80 p-6 text-center text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Couldn’t display this PDF</p>
            <p className="max-w-md text-xs">
              {/404|Unexpected server response|Invalid PDF structure/i.test(error)
                ? "NCERT isn’t serving this chapter file right now (it may have been renumbered). Try Retry, the browser viewer, or open it on NCERT."
                : error}
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRetryTick((t) => t + 1)}
                className="rounded-lg text-xs"
              >
                Retry
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setError(null);
                  setUseBrowserViewer(true);
                }}
                className="rounded-lg text-xs"
              >
                Open in browser viewer
              </Button>
              <a
                href={fallback}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-primary px-3 py-1.5 text-xs text-primary hover:underline"
              >
                <ExternalLink className="h-3 w-3" /> Open on NCERT
              </a>
            </div>
          </div>
        )}
      </div>

      {numPages > 0 && (
        <div className="flex items-center justify-between gap-2 border-t border-border bg-background/60 px-2 py-1.5">
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              disabled={pageNum <= 1}
              onClick={() => setPageNum((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[96px] text-center text-xs text-muted-foreground">
              Page {pageNum} of {numPages}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              disabled={pageNum >= numPages}
              onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
              aria-label="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </Button>
            <button
              onClick={() => setZoom(1)}
              className="rounded px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-secondary"
              title="Fit width"
            >
              {Math.round(zoom * 100)}%
            </button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.15).toFixed(2)))}
              aria-label="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
