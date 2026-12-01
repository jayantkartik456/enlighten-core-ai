import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { motion } from "motion/react";
import { ArrowLeft, Loader2, Sparkles, BookOpen, Video, ExternalLink, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import { aiPost, sb } from "@/lib/lms";
import { resourcesForBoard } from "@/lib/ebooks";
import { verifiedSchoolBook, verifiedChapterUrl, verifiedBookUrl, verifiedChapterFileUrl } from "@/lib/verified-school-books";
import { channelsForGrade, channelUrl, youtubeChannelTopicSearch } from "@/lib/video-channels";

export const Route = createFileRoute("/_authenticated/school/$id/subject/$subjectId")({
  component: SubjectPage,
  head: () => ({
    meta: [
      { title: "Subject Curriculum · EduNova LMS" },
      { name: "description", content: "Chapter-by-chapter curriculum with AI-generated lessons, videos and book links." },
      { property: "og:title", content: "Subject Curriculum · EduNova LMS" },
      { property: "og:description", content: "Browse chapters, generate lesson content with AI, and attach videos or textbooks." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: ({ error }) => <div className="p-8 text-destructive">{error instanceof Error ? error.message : String(error)}</div>,
  notFoundComponent: () => <div className="p-8">Subject not found</div>,
});

function SubjectPage() {
  const { id, subjectId } = Route.useParams();
  const qc = useQueryClient();
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { data: subject, isLoading, error: subjectError } = useQuery({
    queryKey: ["subject", subjectId],
    queryFn: async () => {
      const { data, error } = await sb.from("subjects").select("*").eq("id", subjectId).eq("school_id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: grade } = useQuery({
    queryKey: ["subject-grade", subject?.grade_id],
    enabled: !!subject?.grade_id,
    queryFn: async () => {
      if (!subject?.grade_id) return null;
      const { data, error } = await sb.from("school_grades").select("*").eq("id", subject.grade_id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: chapters, isLoading: chaptersLoading, error: chaptersError } = useQuery({
    queryKey: ["chapters", subjectId],
    queryFn: async () => {
      const { data, error } = await sb.from("chapters").select("*").eq("subject_id", subjectId).order("chapter_number");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: school } = useQuery({
    queryKey: ["school-basic", id],
    queryFn: async () => (await sb.from("schools").select("board, name").eq("id", id).maybeSingle()).data,
  });

  async function generateSyllabus() {
    setBusy(true);
    try {
      const res = await aiPost("/api/school-subject", {
        subject: subject.name, grade: grade?.grade_level ?? 8, board: school?.board ?? "CBSE", stream: grade?.stream,
      });
      if (!res.ok) throw new Error(await res.text());
      const payload = await res.json();
      const rows = (payload.chapters ?? []).map((c: any, i: number) => ({
        subject_id: subjectId, school_id: id, chapter_number: (chapters?.length ?? 0) + i + 1,
        title: c.title, summary: c.summary ?? null, content: c.content ?? null,
      }));
      if (rows.length) {
        const { error } = await sb.from("chapters").insert(rows);
        if (error) throw error;
      }
      toast.success(`${rows.length} chapters generated`);
      qc.invalidateQueries({ queryKey: ["chapters", subjectId] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Generation failed");
    } finally { setBusy(false); }
  }

  async function generateChapter(ch: any) {
    setBusy(true);
    try {
      const res = await aiPost("/api/school-subject", {
        subject: `${subject.name} — only the chapter "${ch.title}"`,
        grade: grade?.grade_level ?? 8, board: school?.board ?? "CBSE", stream: grade?.stream,
        notes: "Return a single chapter in the chapters array covering exactly this chapter.",
      });
      if (!res.ok) throw new Error(await res.text());
      const payload = await res.json();
      const first = payload.chapters?.[0];
      if (!first) throw new Error("No content returned");
      const { error } = await sb.from("chapters").update({
        summary: first.summary ?? null, content: first.content ?? null,
      }).eq("id", ch.id);
      if (error) throw error;
      toast.success("Lesson generated");
      qc.invalidateQueries({ queryKey: ["chapters", subjectId] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Generation failed");
    } finally { setBusy(false); }
  }

  if (isLoading) return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (subjectError || chaptersError) return <div role="alert" className="p-8 text-destructive">Couldn't load this subject: {(subjectError || chaptersError)?.message}</div>;
  if (!subject) return <div className="p-8">Subject not found</div>;
  const book = verifiedSchoolBook(school?.board ?? "", grade?.grade_level ?? 0, subject.name, subject.is_custom);
  const textbookUrl = book ? verifiedBookUrl(book) : subject.book_url && !subject.book_url.includes("ncert.nic.in/textbook.php") ? subject.book_url : null;
  const gradeLevel = grade?.grade_level ?? 0;
  const videoChannels = channelsForGrade(gradeLevel, subject.name);
  const chapterVideoChannels = videoChannels.filter((channel) =>
    ["Physics Wallah", "Khan Academy India (English)", "Next Toppers"].includes(channel.name),
  );
  const primaryChannel = videoChannels[0];

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <Link to="/school/$id" params={{ id }} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-4">
        <ArrowLeft className="h-4 w-4" /> Back to school
      </Link>

      <motion.header initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-3xl p-8 mb-6">
        <div className="text-4xl mb-2">{subject.emoji ?? "📘"}</div>
        <h1 className="text-3xl font-bold tracking-tight">{subject.name}</h1>
        <p className="text-muted-foreground mt-1">
          {grade ? `Grade ${grade.grade_level}${grade.stream ? ` · ${grade.stream}` : ""}` : ""} · {chapters?.length ?? 0} chapters
        </p>
        <div className="flex flex-wrap gap-2 mt-4">
          {textbookUrl && (
            <Button variant="outline" size="sm" asChild>
              <a href={textbookUrl} target="_blank" rel="noreferrer"><BookOpen className="h-4 w-4 mr-1.5" />Official E-Book <ExternalLink className="h-3 w-3 ml-1" /></a>
            </Button>
          )}
          <Button size="sm" onClick={generateSyllabus} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1.5" />}
            AI generate syllabus
          </Button>
        </div>
      </motion.header>

      <section className="mb-8 space-y-3" aria-label="Official textbook chapters">
        <h2 className="text-xl font-semibold">Official textbook</h2>
        {book ? <>
          <p className="text-sm text-muted-foreground">{book.title} · {book.edition} · {book.chapters.length} chapters. Archived edition; check the board syllabus for this academic year.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {book.chapters.map((title, i) => {
              const url = verifiedChapterFileUrl(book, i + 1);
              return url ? (
                <Button key={title} variant="outline" className="h-auto min-h-10 justify-start whitespace-normal text-left" asChild><a href={url} target="_blank" rel="noreferrer"><BookOpen className="h-4 w-4 mr-2 shrink-0" />{i + 1}. {title}<ExternalLink className="h-3 w-3 ml-auto shrink-0" /></a></Button>
              ) : (
                <div key={title} className="h-auto min-h-10 flex items-center rounded-md border px-3 py-2 text-sm text-muted-foreground">{i + 1}. {title}</div>
              );
            })}
          </div>
        </> : <>
          <p className="text-sm text-muted-foreground">Content not yet added. No verified chapter catalogue is available for this subject and edition.</p>
          <div className="flex flex-wrap gap-2">{resourcesForBoard(school?.board ?? "Other").map((r) => <Button key={r.url} variant="outline" size="sm" className="h-auto whitespace-normal text-left" asChild><a href={r.url} target="_blank" rel="noreferrer">{r.label}<ExternalLink className="h-3 w-3 ml-2 shrink-0" /></a></Button>)}</div>
        </>}
      </section>

      {videoChannels.length > 0 && (
        <section className="mb-8 space-y-3" aria-label="Video learning channels">
          <h2 className="text-xl font-semibold">Learn with videos</h2>
          <p className="text-sm text-muted-foreground">Top teachers for Grade {grade?.grade_level ?? "—"} {subject.name}, on YouTube.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {videoChannels.map((channel) => (
              <a key={channel.name} href={channelUrl(channel, grade?.grade_level ?? 0)} target="_blank" rel="noreferrer" className="glass rounded-2xl p-4 flex flex-col gap-1.5 hover:ring-1 hover:ring-primary/40 transition">
                <div className="flex items-center gap-2">
                  <Video className="h-4 w-4 text-primary shrink-0" />
                  <span className="font-semibold text-sm">{channel.name}</span>
                  {channel.url && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" aria-label="Verified channel" />}
                </div>
                <p className="text-xs text-muted-foreground">{channel.blurb}</p>
                <span className="text-xs font-medium text-primary mt-auto">Open channel <ExternalLink className="h-3 w-3 inline ml-0.5" /></span>
              </a>
            ))}
          </div>
        </section>
      )}

      <h2 className="text-xl font-semibold mb-3">School curriculum</h2>
      {chaptersLoading && <p role="status" className="text-muted-foreground">Loading school chapters…</p>}
      <div className="space-y-3">
        {(chapters ?? []).map((ch: any) => (
          <div key={ch.id} className="glass rounded-2xl p-5">
            <Button variant="ghost" className="w-full h-auto justify-start text-left" aria-expanded={openId === ch.id} onClick={() => setOpenId(openId === ch.id ? null : ch.id)}>
              <div className="flex items-center gap-3">
                <span className="h-8 w-8 rounded-lg bg-primary/10 text-primary grid place-items-center text-sm font-semibold shrink-0">
                  {ch.chapter_number}
                </span>
                <div className="min-w-0">
                  <h3 className="font-semibold truncate">{ch.title}</h3>
                  {ch.summary && <p className="text-sm text-muted-foreground line-clamp-1">{ch.summary}</p>}
                </div>
              </div>
            </Button>

            {chapterVideoChannels.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2" aria-label={`${ch.title} video lessons`}>
                <span className="mr-1 text-xs text-muted-foreground">Chapter videos:</span>
                {chapterVideoChannels.map((channel) => (
                  <Button key={channel.name} variant="outline" size="sm" className="h-8 px-2.5 text-xs" asChild>
                    <a
                      href={youtubeChannelTopicSearch(channel, gradeLevel, subject.name, ch.title)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open ${ch.title} videos from ${channel.name}`}
                      title={`Search ${ch.title} on ${channel.name}`}
                    >
                      <Video className="mr-1.5 h-3.5 w-3.5" />{channel.name}
                    </a>
                  </Button>
                ))}
              </div>
            )}

            {openId === ch.id && (
              <div className="mt-4 space-y-4">
                {book && verifiedChapterUrl(book, ch.title) && <Button variant="outline" size="sm" asChild><a href={verifiedChapterUrl(book, ch.title)} target="_blank" rel="noreferrer"><BookOpen className="h-4 w-4 mr-2" />Read Chapter PDF<ExternalLink className="h-3 w-3 ml-2" /></a></Button>}
                {ch.video_url && (
                  <video src={ch.video_url} controls className="w-full rounded-xl bg-muted" />
                )}
                {ch.content ? (
                  <div className="prose prose-sm dark:prose-invert max-w-none">
                    <ReactMarkdown>{ch.content}</ReactMarkdown>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No lesson content yet.</p>
                )}
                <ChapterEditor chapter={ch} onSaved={() => qc.invalidateQueries({ queryKey: ["chapters", subjectId] })} />
                <Button size="sm" variant="outline" onClick={() => generateChapter(ch)} disabled={busy}>
                  {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1.5" />}
                  AI write this lesson
                </Button>
              </div>
            )}
          </div>
        ))}
        {!chapters?.length && (
          <div className="glass rounded-2xl p-12 text-center text-muted-foreground">
            Content not yet added.
          </div>
        )}
      </div>
    </main>
  );
}

function ChapterEditor({ chapter, onSaved }: { chapter: any; onSaved: () => void }) {
  const [video, setVideo] = useState(chapter.video_url ?? "");
  const [content, setContent] = useState(chapter.content ?? "");
  const [busy, setBusy] = useState(false);
  return (
    <div className="rounded-xl border p-4 space-y-3">
      <div className="flex items-center gap-2 text-sm font-medium"><Video className="h-4 w-4 text-primary" />Chapter resources</div>
      <Input placeholder="Video URL (mp4 / stream)" value={video} onChange={(e) => setVideo(e.target.value)} />
      <Textarea rows={6} placeholder="Lesson content (markdown)" value={content} onChange={(e) => setContent(e.target.value)} />
      <div className="flex justify-end">
        <Button size="sm" disabled={busy} onClick={async () => {
          setBusy(true);
          const { error } = await sb.from("chapters").update({ video_url: video || null, content: content || null }).eq("id", chapter.id);
          setBusy(false);
          if (error) { toast.error(error.message); return; }
          toast.success("Saved");
          onSaved();
        }}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}</Button>
      </div>
    </div>
  );
}
