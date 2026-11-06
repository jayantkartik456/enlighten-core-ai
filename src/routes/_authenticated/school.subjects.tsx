import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { motion } from "motion/react";
import {
  BookOpen, ExternalLink, FileText, GraduationCap, Loader2,
  School as SchoolIcon, BookX, ArrowRight, Library,
} from "lucide-react";
import { sb } from "@/lib/lms";
import { gradeLabel } from "@/lib/curriculum";
import {
  NCERT_LIBRARY, resourcesForBoard,
} from "@/lib/ebooks";
import { verifiedSchoolBook, verifiedBookUrl, verifiedChapterFileUrl } from "@/lib/verified-school-books";

export const Route = createFileRoute("/_authenticated/school/subjects")({
  head: () => ({
    meta: [
      { title: "School Subjects & E-Books — EduNova AI" },
      {
        name: "description",
        content:
          "Every subject in your schools, grouped by grade, with official board textbooks: verified NCERT chapter PDFs and official board publication portals.",
      },
      { property: "og:title", content: "School Subjects & E-Books" },
      {
        property: "og:description",
        content: "Your real school subjects with official board textbooks and syllabus links.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SchoolSubjectsPage,
});

type SchoolRow = { id: string; name: string; board: string };
type GradeRow = { id: string; school_id: string; grade_level: number; stream: string | null };
type SubjectRow = {
  id: string; school_id: string; grade_id: string; name: string;
  emoji: string | null; book_url: string | null; is_custom: boolean;
};

function SchoolSubjectsPage() {


  const { data, isLoading, error } = useQuery({
    queryKey: ["school-subjects-directory"],
    queryFn: async () => {
      const { data: userData } = await sb.auth.getUser();
      const userId = userData.user?.id;
      if (!userId) throw new Error("You need to be signed in to see your school subjects.");

      const { data: mem, error: memErr } = await sb
        .from("school_members")
        .select("school_id")
        .eq("user_id", userId);
      if (memErr) throw memErr;
      const schoolIds = (mem ?? []).map((m: any) => m.school_id as string);
      if (!schoolIds.length) return { schools: [], grades: [], subjects: [] };

      const [schoolsRes, gradesRes, subjectsRes] = await Promise.all([
        sb.from("schools").select("id, name, board").in("id", schoolIds).order("name"),
        sb.from("school_grades").select("id, school_id, grade_level, stream").in("school_id", schoolIds).order("grade_level"),
        sb.from("subjects").select("id, school_id, grade_id, name, emoji, book_url, is_custom").in("school_id", schoolIds).order("sort_order"),
      ]);
      if (schoolsRes.error) throw schoolsRes.error;
      if (gradesRes.error) throw gradesRes.error;
      if (subjectsRes.error) throw subjectsRes.error;
      return {
        schools: (schoolsRes.data ?? []) as SchoolRow[],
        grades: (gradesRes.data ?? []) as GradeRow[],
        subjects: (subjectsRes.data ?? []) as SubjectRow[],
      };
    },
  });

  if (isLoading) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-16 text-center">
        <Loader2 className="h-7 w-7 animate-spin mx-auto text-nova" />
        <p className="mt-3 text-sm text-muted-foreground">Loading your subjects…</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-16 text-center">
        <BookX className="h-10 w-10 mx-auto text-destructive" />
        <h1 className="mt-3 font-display text-xl font-semibold">Couldn't load subjects</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {error instanceof Error ? error.message : "Something went wrong while loading your schools."}
        </p>
      </main>
    );
  }

  const schools = data?.schools ?? [];
  const grades = data?.grades ?? [];
  const subjects = data?.subjects ?? [];

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="glass-strong shadow-elevated rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-gradient-nova p-3 text-nova-foreground">
            <Library className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold sm:text-3xl">
              School <span className="text-gradient-nova">subjects</span> & e-books
            </h1>
            <p className="text-sm text-muted-foreground">
              Every subject in your schools, with the official board textbook next to it.
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
          <span className="rounded-full border border-border bg-secondary px-3 py-1">
            {schools.length} school{schools.length === 1 ? "" : "s"}
          </span>
          <span className="rounded-full border border-border bg-secondary px-3 py-1">
            {subjects.length} subject{subjects.length === 1 ? "" : "s"}
          </span>
        </div>
      </header>

      {!schools.length ? (
        <div className="glass mt-8 rounded-3xl p-14 text-center">
          <SchoolIcon className="h-12 w-12 mx-auto text-nova mb-4" />
          <h2 className="text-xl font-semibold mb-2">No school yet</h2>
          <p className="text-muted-foreground mb-6 max-w-md mx-auto">
            Create or join a school first — every grade you set up automatically gets its subjects
            and board textbooks here.
          </p>
          <Link
            to="/school"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-5 py-2.5 font-medium text-nova-foreground"
          >
            <GraduationCap className="h-4 w-4" /> Go to School Mode
          </Link>
        </div>
      ) : !subjects.length ? (
        <div className="glass mt-8 rounded-3xl p-14 text-center">
          <BookX className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold mb-2">No subjects yet</h2>
          <p className="text-muted-foreground mb-6 max-w-md mx-auto">
            Your school has no grades or subjects set up yet. Open the school page and add a grade —
            subjects are generated automatically.
          </p>
          {schools.map((s) => (
            <Link
              key={s.id}
              to="/school/$id"
              params={{ id: s.id }}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-nova px-5 py-2.5 font-medium text-nova-foreground"
            >
              Open {s.name} <ArrowRight className="h-4 w-4" />
            </Link>
          ))}
        </div>
      ) : (
        schools.map((school, si) => {
          const schoolGrades = grades
            .filter((g) => g.school_id === school.id)
            .sort((a, b) => a.grade_level - b.grade_level);
          return (
            <motion.section
              key={school.id}
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: si * 0.05 }}
              className="mt-8"
            >
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <h2 className="font-display text-xl font-semibold">{school.name}</h2>
                <span className="rounded-full bg-nova/15 px-3 py-1 text-xs font-medium text-nova uppercase tracking-wide">
                  {school.board}
                </span>
                <Link
                  to="/school/$id"
                  params={{ id: school.id }}
                  className="text-xs text-muted-foreground hover:text-nova inline-flex items-center gap-1"
                >
                  School page <ArrowRight className="h-3 w-3" />
                </Link>
              </div>

              {!schoolGrades.length ? (
                <p className="glass rounded-2xl p-6 text-sm text-muted-foreground">
                  No grades set up in this school yet.
                </p>
              ) : (
                schoolGrades.map((grade) => {
                  const gradeSubjects = subjects.filter((s) => s.grade_id === grade.id);
                  if (!gradeSubjects.length) return null;
                  return (
                    <div key={grade.id} className="mb-6">
                      <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
                        {gradeLabel(grade.grade_level, grade.stream)} · {gradeSubjects.length} subject{gradeSubjects.length === 1 ? "" : "s"}
                      </h3>
                      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {gradeSubjects.map((subject) => (
                          <SubjectCard
                            key={subject.id}
                            school={school}
                            grade={grade}
                            subject={subject}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </motion.section>
          );
        })
      )}
    </main>
  );
}

function SubjectCard({ school, grade, subject }: { school: SchoolRow; grade: GradeRow; subject: SubjectRow }) {
  const book = verifiedSchoolBook(school.board, grade.grade_level, subject.name, subject.is_custom);
  const ownBookUrl = subject.book_url && subject.book_url !== NCERT_LIBRARY ? subject.book_url : null;
  const url = book ? verifiedBookUrl(book) : ownBookUrl;
  return (
    <article className="glass shadow-card rounded-lg p-5 flex flex-col">
      <div className="flex items-center gap-3">
        <span className="text-2xl">{subject.emoji || "📘"}</span>
        <div className="min-w-0"><h4 className="font-semibold break-words">{subject.name}</h4><p className="text-xs text-muted-foreground">{gradeLabel(grade.grade_level, grade.stream)} · {school.board}</p></div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" asChild><Link to="/school/$id/subject/$subjectId" params={{ id: school.id, subjectId: subject.id }}>Open Curriculum<ArrowRight className="h-3 w-3 ml-1" /></Link></Button>
        {url && <Button variant="outline" size="sm" asChild><a href={url} target="_blank" rel="noreferrer"><BookOpen className="h-4 w-4 mr-1" />{book ? "Official E-Book" : "School textbook"}<ExternalLink className="h-3 w-3 ml-1" /></a></Button>}
      </div>
      {book ? <>
        <p className="mt-3 text-xs text-muted-foreground">{book.edition} · {book.chapters.length} verified chapters · archived edition</p>
        <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Textbook chapters</summary><div className="mt-2 space-y-1">{book.chapters.map((title, i) => {
          const chapterUrl = verifiedChapterFileUrl(book, i + 1);
          return chapterUrl ? <Button key={title} variant="ghost" size="sm" className="h-auto w-full justify-start whitespace-normal text-left" asChild><a href={chapterUrl} target="_blank" rel="noreferrer">{i + 1}. {title}<ExternalLink className="h-3 w-3 ml-auto shrink-0" /></a></Button> : <p key={title} className="px-3 py-2 text-sm text-muted-foreground">{i + 1}. {title} · PDF not available</p>;
        })}</div></details>
      </> : <p className="mt-3 text-xs text-muted-foreground">Content not yet added. Chapter titles and edition have not been verified for this subject.</p>}
      <div className="mt-3 space-y-1">{resourcesForBoard(school.board).map((r) => <Button key={r.url} variant="link" size="sm" className="h-auto p-0 whitespace-normal text-left justify-start" asChild><a href={r.url} target="_blank" rel="noreferrer"><ExternalLink className="h-3 w-3 mr-1 shrink-0" />{r.label}</a></Button>)}</div>
    </article>
  );
}
