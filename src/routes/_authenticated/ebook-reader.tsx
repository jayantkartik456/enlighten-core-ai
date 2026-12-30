import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  Globe,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { languageLabel, useI18n } from "@/lib/i18n";
import { apiFetch } from "@/lib/api-client";
import { readAiTextStream } from "@/lib/ai-stream";
import { NCERT_BY_GRADE, ncertChapterUrl, chapterPdfUrl } from "@/lib/ebooks";
import { PdfViewer } from "@/components/PdfViewer";
import { extractTextFromFile } from "@/lib/file-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ChatMsg = { role: "user" | "assistant"; content: string };

type UploadedFile = {
  name: string;
  size: number;
  kind: "pdf" | "image" | "text" | "other";
  url?: string;
  text?: string;
};

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

const GRADES = Array.from({ length: 12 }, (_, i) => i + 1);

const SPEECH_LOCALE: Record<string, string> = {
  en: "en-US",
  hi: "hi-IN",
  bn: "bn-IN",
  ta: "ta-IN",
  te: "te-IN",
  mr: "mr-IN",
  ur: "ur-PK",
  es: "es-ES",
  fr: "fr-FR",
  ar: "ar-SA",
};

const QUICK_QUESTIONS = [
  "Summarize this chapter",
  "List the key formulas",
  "Quiz me on this chapter",
  "Give a real-life example",
];

export const Route = createFileRoute("/_authenticated/ebook-reader")({
  head: () => ({
    meta: [
      { title: "E-Book Reader with AI Tutor — EduNova AI" },
      { name: "description", content: "Read NCERT textbooks with an AI tutor beside you." },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (
    search: Record<string, unknown>,
  ): { grade?: number; code?: string; chapter?: number } => {
    const g = Number(search.grade);
    const c = Number(search.chapter);
    return {
      grade: Number.isFinite(g) && g >= 1 && g <= 12 ? Math.floor(g) : undefined,
      code: typeof search.code === "string" && search.code ? search.code : undefined,
      chapter: Number.isFinite(c) && c >= 1 ? Math.floor(c) : undefined,
    };
  },
  component: EbookReaderPage,
});

function EbookReaderPage() {
  const search = Route.useSearch();
  const { lang } = useI18n();

  const initialGrade = search.grade ?? 10;
  const initialBooks = NCERT_BY_GRADE[initialGrade] ?? [];
  const initialBook = initialBooks.find((b) => b.code === search.code) ?? initialBooks[0];
  const initialChapter = Math.min(Math.max(1, search.chapter ?? 1), initialBook?.chapters ?? 1);

  const [grade, setGrade] = useState(initialGrade);
  const [bookCode, setBookCode] = useState(initialBook?.code ?? "");
  const [chapter, setChapter] = useState(initialChapter);

  // Uploaded file (previewed in-app, not in a new tab)
  const [uploaded, setUploaded] = useState<UploadedFile | null>(null);
  const uploadUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // AI tutor state
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [web, setWeb] = useState(true);

  // Voice-to-text state
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const endRef = useRef<HTMLDivElement>(null);

  const books = NCERT_BY_GRADE[grade] ?? [];
  const book = books.find((b) => b.code === bookCode) ?? books[0];
  const totalChapters = book?.chapters ?? 0;
  const chapterUrl = book ? ncertChapterUrl(book.code, chapter) : "";
  // Same-origin proxy: NCERT blocks cross-origin fetches/embeds (CORS +
  // X-Frame-Options), and the proxy verifies the payload is a real PDF.
  const pdfSrc = book
    ? `/api/ebook-pdf?url=${encodeURIComponent(chapterPdfUrl(book.code, chapter))}`
    : "";

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  // Set up speech recognition when supported
  useEffect(() => {
    const w = window as any;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec: SpeechRecognitionLike = new Ctor();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = SPEECH_LOCALE[lang] ?? "en-US";
    rec.onresult = (event: any) => {
      let transcript = "";
      for (let i = event.resultIndex ?? 0; i < event.results.length; i++) {
        transcript += event.results[i][0]?.transcript ?? "";
      }
      transcript = transcript.trim();
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => {
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
    };
    recognitionRef.current = rec;
    setVoiceSupported(true);

    return () => {
      try {
        rec.stop();
      } catch {
        /* not started */
      }
      recognitionRef.current = null;
    };
  }, [lang]);

  // Revoke any object URL on unmount
  useEffect(() => {
    return () => {
      if (uploadUrlRef.current) URL.revokeObjectURL(uploadUrlRef.current);
    };
  }, []);

  const changeGrade = (next: number) => {
    const list = NCERT_BY_GRADE[next] ?? [];
    setGrade(next);
    setBookCode(list[0]?.code ?? "");
    setChapter(1);
    clearUpload();
  };

  const changeBook = (nextCode: string) => {
    setBookCode(nextCode);
    setChapter(1);
  };

  const goChapter = (next: number) => {
    const clamped = Math.min(Math.max(1, next), Math.max(1, totalChapters));
    setChapter(clamped);
  };

  function clearUpload() {
    if (uploadUrlRef.current) {
      URL.revokeObjectURL(uploadUrlRef.current);
      uploadUrlRef.current = null;
    }
    setUploaded(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  const onFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 30 * 1024 * 1024) {
      toast.error("File is too large (max 30 MB).");
      e.target.value = "";
      return;
    }

    clearUpload();

    const lower = file.name.toLowerCase();
    const isPdf = file.type === "application/pdf" || lower.endsWith(".pdf");
    const isImage = file.type.startsWith("image/");
    const isText = file.type.startsWith("text/") || lower.endsWith(".txt") || lower.endsWith(".md");

    try {
      if (isPdf || isImage) {
        const url = URL.createObjectURL(file);
        uploadUrlRef.current = url;
        setUploaded({
          name: file.name,
          size: file.size,
          kind: isPdf ? "pdf" : "image",
          url,
        });
        if (isPdf) {
          // Read the PDF's text in the background so the tutor answers from
          // the actual content, not just the file name.
          extractTextFromFile(file)
            .then((text) => {
              if (text) {
                setUploaded((prev) => (prev && prev.name === file.name ? { ...prev, text } : prev));
              }
            })
            .catch(() => {
              /* preview still works; tutor falls back to file-name context */
            });
        }
      } else if (isText) {
        const text = await file.text();
        setUploaded({
          name: file.name,
          size: file.size,
          kind: "text",
          text: text.slice(0, 40000),
        });
      } else {
        setUploaded({ name: file.name, size: file.size, kind: "other" });
      }
      toast.success(`Opened ${file.name}`);
    } catch {
      toast.error("Could not open that file.");
    }
  };

  const toggleVoice = () => {
    const rec = recognitionRef.current;
    if (!rec) return;
    if (listening) {
      try {
        rec.stop();
      } catch {
        /* ignore */
      }
      setListening(false);
    } else {
      try {
        rec.lang = SPEECH_LOCALE[lang] ?? "en-US";
        rec.start();
        setListening(true);
      } catch {
        setListening(false);
        toast.error("Could not start voice input.");
      }
    }
  };

  const send = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || busy) return;
    setInput("");

    const nextMessages: ChatMsg[] = [...messages, { role: "user", content: text }];
    setMessages(nextMessages);
    setBusy(true);

    try {
      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session) throw new Error("Please sign in again to use the AI tutor.");

      const contextLabel = uploaded
        ? `Uploaded file "${uploaded.name}"`
        : `Grade ${grade} ${book?.title ?? book?.subject ?? "textbook"} (NCERT), Chapter ${chapter}`;

      const uploadedText = uploaded?.text?.trim();
      const apiMessages = nextMessages.map((m, i) =>
        i === nextMessages.length - 1
          ? {
              role: m.role,
              content: uploadedText
                ? `[Study context: ${contextLabel} — extracted text follows]\n${uploadedText.slice(0, 12000)}\n[End of extracted text]\n\n${m.content}`
                : `[Study context: ${contextLabel}]\n\n${m.content}`,
            }
          : { role: m.role, content: m.content },
      );

      const res = await apiFetch("/api/ai-tutor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sess.session.access_token}`,
        },
        body: JSON.stringify({ messages: apiMessages, web }),
      });

      if (!res.ok || !res.body) {
        if (res.status === 429) throw new Error("Rate limit hit — try again in a moment.");
        if (res.status === 401) throw new Error("Please sign in again to use the AI tutor.");
        const detail = await res.text().catch(() => "");
        throw new Error(detail || `AI request failed (${res.status})`);
      }

      setMessages((m) => [...m, { role: "assistant", content: "" }]);
      await readAiTextStream(res.body, (partial) => {
        setMessages((m) => {
          const copy = [...m];
          copy[copy.length - 1] = { role: "assistant", content: partial };
          return copy;
        });
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "AI tutor unavailable — try again.");
      setMessages((m) => {
        // Drop an empty assistant placeholder if the stream failed mid-way
        const last = m[m.length - 1];
        if (last && last.role === "assistant" && !last.content) return m.slice(0, -1);
        return m;
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-[1600px] px-3 py-5 sm:px-6">
      {/* Header + textbook selectors */}
      <header className="glass-strong shadow-elevated mb-5 rounded-3xl border border-border/60 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-gradient-nova p-2.5 text-nova-foreground">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold sm:text-2xl">E-Book Reader</h1>
              <p className="text-xs text-muted-foreground sm:text-sm">
                Read NCERT textbooks in-app with your AI tutor beside you · {languageLabel(lang)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Grade"
              value={grade}
              onChange={(e) => changeGrade(Number(e.target.value))}
              className="h-9 rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-nova"
            >
              {GRADES.map((g) => (
                <option key={g} value={g}>
                  Class {g}
                </option>
              ))}
            </select>

            <select
              aria-label="Textbook"
              value={book?.code ?? ""}
              onChange={(e) => changeBook(e.target.value)}
              className="h-9 max-w-[220px] rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-nova"
            >
              {books.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.emoji} {b.subject} — {b.title}
                </option>
              ))}
            </select>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.md,.jpg,.jpeg,.png,.webp"
              className="hidden"
              onChange={onFileChange}
            />
            <Button
              variant="outline"
              size="sm"
              className="h-9 rounded-xl"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="mr-1.5 h-4 w-4" /> Upload file
            </Button>
          </div>
        </div>
      </header>

      {/* 70 / 30 split: textbook on the left, AI tutor on the right */}
      <section className="grid gap-4 sm:grid-cols-[minmax(0,7fr)_minmax(260px,3fr)]">
        {/* LEFT 70% — reader */}
        <div className="glass shadow-elevated flex min-w-0 flex-col rounded-2xl border border-border/60 p-3 sm:p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-semibold sm:text-lg">
                {uploaded ? uploaded.name : `${book?.title ?? "Textbook"} · Chapter ${chapter}`}
              </h2>
              <p className="text-xs text-muted-foreground">
                {uploaded
                  ? `${(uploaded.size / 1024).toFixed(1)} KB · your uploaded file`
                  : `Class ${grade} · ${book?.subject ?? ""} · Chapter ${chapter} of ${totalChapters}`}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              {uploaded ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={clearUpload}
                  className="h-8 rounded-lg text-xs"
                >
                  <X className="mr-1 h-3.5 w-3.5" /> Back to textbook
                </Button>
              ) : (
                <>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 rounded-lg"
                    onClick={() => goChapter(chapter - 1)}
                    disabled={chapter <= 1}
                    aria-label="Previous chapter"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <select
                    aria-label="Chapter"
                    value={chapter}
                    onChange={(e) => goChapter(Number(e.target.value))}
                    className="h-8 rounded-lg border border-border bg-background px-2 text-xs outline-none focus:border-nova"
                  >
                    {Array.from({ length: totalChapters }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        Chapter {n}
                      </option>
                    ))}
                  </select>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 rounded-lg"
                    onClick={() => goChapter(chapter + 1)}
                    disabled={chapter >= totalChapters}
                    aria-label="Next chapter"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </>
              )}
            </div>
          </div>

          {uploaded ? (
            <UploadedPreview uploaded={uploaded} />
          ) : (
            <PdfViewer
              key={pdfSrc}
              src={pdfSrc}
              title={`${book?.title ?? "Textbook"} — Chapter ${chapter}`}
              fallbackHref={chapterUrl}
            />
          )}
        </div>

        {/* RIGHT 30% — AI tutor */}
        <aside className="glass shadow-elevated flex min-w-0 flex-col rounded-2xl border border-border/60 border-l-4 border-l-primary p-3 sm:p-4">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <div className="rounded-lg bg-primary/15 p-1.5 text-primary">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold">AI Tutor</h2>
                <p className="truncate text-[11px] text-muted-foreground">
                  {uploaded
                    ? `Asking about: ${uploaded.name}`
                    : `Grade ${grade} · ${book?.subject ?? "Textbook"} · Ch ${chapter}`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setWeb((v) => !v)}
              aria-pressed={web}
              title="Web research lets the tutor search the web and read links you paste"
              className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                web
                  ? "border-primary/50 bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              <Globe className="h-3.5 w-3.5" /> Web {web ? "ON" : "OFF"}
            </button>
          </div>

          <div className="mb-2 min-h-[220px] flex-1 space-y-2 overflow-y-auto rounded-xl border border-border/60 bg-card/60 p-2.5 text-sm sm:max-h-[46vh]">
            {messages.length === 0 && (
              <div className="py-3 text-xs text-muted-foreground">
                <p className="mb-1 font-medium text-foreground">Ask about this chapter</p>
                <p>Tap a quick question below, type your own, or use the mic.</p>
              </div>
            )}

            {messages.map((msg, i) => (
              <div
                key={i}
                className={
                  msg.role === "user"
                    ? "ml-auto w-fit max-w-[92%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-gradient-nova px-3 py-2 text-xs text-nova-foreground"
                    : "mr-auto w-fit max-w-[95%] rounded-2xl rounded-bl-sm bg-muted px-3 py-2 text-xs text-foreground"
                }
              >
                {msg.role === "assistant" ? (
                  <div className="leading-relaxed [&_code]:rounded [&_code]:bg-background/60 [&_code]:px-1 [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-4 [&_p]:my-1 [&_pre]:my-1.5 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-background/60 [&_pre]:p-2 [&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-4">
                    <ReactMarkdown>{msg.content || "…"}</ReactMarkdown>
                  </div>
                ) : (
                  msg.content
                )}
              </div>
            ))}

            {busy && messages[messages.length - 1]?.role === "user" && (
              <div className="mr-auto flex w-fit items-center gap-1.5 rounded-2xl rounded-bl-sm bg-muted px-3 py-2 text-xs text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" /> {web ? "Researching…" : "Thinking…"}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Quick questions */}
          {messages.length < 4 && !busy && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => send(q)}
                  className="rounded-full border border-border bg-background px-2 py-1 text-[11px] font-medium text-muted-foreground transition hover:border-nova hover:text-foreground"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Input row */}
          <div className="flex items-center gap-1.5">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder={
                listening ? "Listening…" : web ? "Ask or paste a website link…" : "Ask anything…"
              }
              disabled={busy}
              className="h-9 min-w-0 flex-1 rounded-xl bg-background text-sm"
            />
            <Button
              variant="outline"
              size="icon"
              className={`h-9 w-9 shrink-0 rounded-xl ${listening ? "border-destructive text-destructive" : ""}`}
              onClick={toggleVoice}
              disabled={!voiceSupported || busy}
              title={
                voiceSupported
                  ? listening
                    ? "Stop voice input"
                    : "Voice input"
                  : "Voice input is not supported in this browser"
              }
              aria-label={listening ? "Stop voice input" : "Voice input"}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </Button>
            <Button
              size="icon"
              className="h-9 w-9 shrink-0 rounded-xl"
              onClick={() => send()}
              disabled={!input.trim() || busy}
              aria-label="Send message"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
          {listening && (
            <p className="mt-1.5 text-[11px] text-muted-foreground">Listening… speak now</p>
          )}
        </aside>
      </section>
    </main>
  );
}

function UploadedPreview({ uploaded }: { uploaded: UploadedFile }) {
  if (uploaded.kind === "pdf" && uploaded.url) {
    return (
      <PdfViewer
        key={uploaded.url}
        src={uploaded.url}
        title={uploaded.name}
        fallbackHref={uploaded.url}
      />
    );
  }
  if (uploaded.kind === "image" && uploaded.url) {
    return (
      <div className="flex max-h-[62vh] min-h-[300px] items-center justify-center overflow-auto rounded-xl border border-border bg-card p-3">
        <img
          src={uploaded.url}
          alt={uploaded.name}
          className="max-h-full max-w-full rounded-lg object-contain"
        />
      </div>
    );
  }
  if (uploaded.kind === "text" && uploaded.text !== undefined) {
    return (
      <pre className="max-h-[62vh] min-h-[300px] overflow-auto whitespace-pre-wrap rounded-xl border border-border bg-card p-4 text-sm leading-relaxed">
        {uploaded.text}
      </pre>
    );
  }
  return (
    <div className="flex min-h-[300px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
      <FileText className="h-8 w-8" />
      <p className="font-medium text-foreground">{uploaded.name}</p>
      <p>
        Preview isn&apos;t available for this file type, but you can still ask the AI tutor
        questions about it.
      </p>
    </div>
  );
}
