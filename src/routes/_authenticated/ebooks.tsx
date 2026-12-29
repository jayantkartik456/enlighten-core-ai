import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  NCERT_BY_GRADE,
  NCERT_LIBRARY,
  EPATHSHALA,
  cbseSyllabusUrl,
} from "@/lib/ebooks";
import { BookOpen, ExternalLink, FileText, GraduationCap } from "lucide-react";

export const Route = createFileRoute("/_authenticated/ebooks")({
  head: () => ({
    meta: [
      { title: "CBSE E-Books & Syllabus — EduNova AI" },
      {
        name: "description",
        content:
          "Read and download official NCERT textbooks chapter by chapter, class 1 to 12, alongside the CBSE class-wise syllabus.",
      },
      { property: "og:title", content: "CBSE E-Books & Class-wise Syllabus" },
      {
        property: "og:description",
        content: "Official NCERT chapter PDFs for classes 1-12 plus the CBSE syllabus for every stage.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EbooksPage,
});

const GRADES = Array.from({ length: 12 }, (_, i) => i + 1);

// NCERT does not reissue every book every year, so there is no separate
// edition per academic year. The catalogue below always shows the latest
// prescribed edition for each class (new books: Grade 5 & 8 in 2025-26,
// Grade 9 in 2026-27). The year selector records the session you are
// studying in and labels the catalogue accordingly.
const ACADEMIC_YEARS = ["2023-24", "2024-25", "2025-26", "2026-27"];

function EbooksPage() {
  const [grade, setGrade] = useState(10);
  const [academicYear, setAcademicYear] = useState("2026-27");
  const [open, setOpen] = useState<string | null>(null);
  const books = NCERT_BY_GRADE[grade] ?? [];

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="glass-strong shadow-elevated rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-gradient-nova p-3 text-nova-foreground">
            <BookOpen className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold sm:text-3xl">
              CBSE <span className="text-gradient-nova">e-books</span> & syllabus
            </h1>
            <p className="text-sm text-muted-foreground">
              Official NCERT textbooks, chapter by chapter — class 1 to 12.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {GRADES.map((g) => (
            <button
              key={g}
              onClick={() => setGrade(g)}
              className={`rounded-xl border px-3 py-2 text-sm transition ${
                grade === g
                  ? "border-nova bg-nova/20 font-semibold text-foreground"
                  : "border-border bg-secondary text-muted-foreground hover:text-foreground"
              }`}
            >
              Class {g}
            </button>
          ))}
        </div>

        <div className="mt-2 flex flex-wrap gap-2">
          {ACADEMIC_YEARS.map((year) => (
            <button
              key={year}
              onClick={() => setAcademicYear(year)}
              className={`rounded-xl border px-3 py-2 text-sm transition ${
                academicYear === year
                  ? "border-nova bg-nova/20 font-semibold text-foreground"
                  : "border-border bg-secondary text-muted-foreground hover:text-foreground"
              }`}
            >
              {year}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Showing the latest prescribed NCERT editions for {academicYear} (new books for Grades 5, 8
          and 9). NCERT doesn&apos;t reissue every book yearly, so older editions still apply where
          they haven&apos;t been replaced.
        </p>

        <div className="mt-5 flex flex-wrap gap-3 text-sm">
          <a
            href={cbseSyllabusUrl(grade)}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-xl bg-gradient-nova px-4 py-2 font-medium text-nova-foreground"
          >
            <GraduationCap className="h-4 w-4" /> Class {grade} CBSE syllabus
          </a>
          <a
            href={NCERT_LIBRARY}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-xl border border-border bg-secondary px-4 py-2"
          >
            <ExternalLink className="h-4 w-4" /> NCERT library
          </a>
          <a
            href={EPATHSHALA}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-xl border border-border bg-secondary px-4 py-2"
          >
            <ExternalLink className="h-4 w-4" /> ePathshala
          </a>
        </div>
      </header>

      <section className="mt-8 grid gap-5 md:grid-cols-2">
        {books.map((b) => (
          <article key={b.code} className="glass shadow-card rounded-2xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{b.emoji}</span>
                <div>
                  <h2 className="font-display text-lg font-semibold">{b.subject}</h2>
                  <p className="text-xs text-muted-foreground">
                    {b.title} · {b.chapters} chapters
                  </p>
                </div>
              </div>
              <Link
                to="/ebook-reader"
                search={{ grade, code: b.code, chapter: 1 }}
                className="flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-secondary px-2.5 py-1.5 text-xs"
              >
                <BookOpen className="h-3.5 w-3.5" /> Read
              </Link>
            </div>

            <button
              onClick={() => setOpen(open === b.code ? null : b.code)}
              className="mt-4 w-full rounded-xl border border-border bg-secondary py-2 text-sm font-medium transition hover:bg-hover"
            >
              {open === b.code ? "Hide chapters" : "Open chapters"}
            </button>

            {open === b.code && (
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {Array.from({ length: b.chapters }, (_, i) => i + 1).map((n) => (
                  <Link
                    key={n}
                    to="/ebook-reader"
                    search={{ grade, code: b.code, chapter: n }}
                    className="flex items-center gap-1.5 rounded-lg border border-border/70 bg-card px-2.5 py-2 text-xs transition hover:border-nova"
                  >
                    <FileText className="h-3.5 w-3.5 text-muted-foreground" /> Chapter {n}
                  </Link>
                ))}
              </div>
            )}
          </article>
        ))}

      </section>

      {!books.length && (
        <div className="glass mt-8 rounded-2xl p-10 text-center text-muted-foreground">
          No NCERT books mapped for{" "}
          <span className="font-medium">{`Class ${grade} (${academicYear})`}
          </span>
          <a href={NCERT_LIBRARY} target="_blank" rel="noreferrer" className="text-nova underline">
            NCERT library
          </a>.
        </div>
      )}
    </main>
  );
}