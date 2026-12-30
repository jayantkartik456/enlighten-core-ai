import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

/**
 * Extract readable text from an uploaded file so it can be sent to the AI
 * tutor as real context (previously uploads only sent the file *name*).
 * PDFs are read with PDF.js in the browser; text-like files via File.text().
 * Returns "" for files we cannot read as text (e.g. images).
 */
export async function extractTextFromFile(file: File, maxChars = 14000): Promise<string> {
  const lower = file.name.toLowerCase();
  const isPdf = file.type === "application/pdf" || lower.endsWith(".pdf");
  const isText =
    file.type.startsWith("text/") ||
    [".txt", ".md", ".csv", ".json", ".log"].some((ext) => lower.endsWith(ext));

  if (isText) {
    const text = await file.text();
    return text.slice(0, maxChars);
  }

  if (isPdf) {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    const data = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data }).promise;
    const parts: string[] = [];
    const pagesToRead = Math.min(pdf.numPages, 20);
    for (let p = 1; p <= pagesToRead; p++) {
      const page = await pdf.getPage(p);
      const content = (await page.getTextContent()) as unknown as {
        items?: Array<{ str?: unknown }>;
      };
      const line = (content.items ?? [])
        .map((it) => (typeof it?.str === "string" ? (it.str as string) : ""))
        .join(" ");
      if (line.trim()) parts.push(line);
      if (parts.join("\n").length >= maxChars) break;
    }
    try {
      await (pdf as unknown as { destroy?: () => Promise<void> }).destroy?.();
    } catch {
      /* ignore */
    }
    return parts.join("\n").slice(0, maxChars);
  }

  return "";
}

export function isReadableFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return (
    file.type === "application/pdf" ||
    file.type.startsWith("text/") ||
    lower.endsWith(".pdf") ||
    [".txt", ".md", ".csv", ".json", ".log"].some((ext) => lower.endsWith(ext))
  );
}
