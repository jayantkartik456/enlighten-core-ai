import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "motion/react";
import {
  ArrowLeft, Loader2, Users, ClipboardList, CalendarCheck, FileText, Copy, Plus, Trash2, Check, Trophy,
  Radio, Send, Video, Square, MessageCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { sb, pct, gradeFromPct, toCsv, downloadFile } from "@/lib/lms";
import { EXAM_TYPES } from "@/lib/curriculum";
import { getClassroomParticipants, type ClassroomParticipant } from "@/lib/classroom.functions";
import { PlayerAvatar, PlayerNameplate } from "@/components/PlayerAvatar";

export const Route = createFileRoute("/_authenticated/class/$id")({
  component: ClassroomPage,
  head: () => ({
    meta: [
      { title: "Classroom · EduNova LMS" },
      { name: "description", content: "Attendance, homework, exams, roster and house points for your classroom." },
      { property: "og:title", content: "Classroom · EduNova LMS" },
      { property: "og:description", content: "Run daily attendance, set homework, schedule exams and track student progress." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: ({ error }) => <div className="p-8 text-destructive">{error instanceof Error ? error.message : String(error)}</div>,
  notFoundComponent: () => <div className="p-8">Classroom not found</div>,
});

function ClassroomPage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [day, setDay] = useState(new Date().toISOString().slice(0, 10));

  useEffect(() => { supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null)); }, []);

  const { data: cls, isLoading } = useQuery({
    queryKey: ["classroom", id],
    queryFn: async () => (await sb.from("classrooms").select("*").eq("id", id).maybeSingle()).data,
  });

  const { data: members } = useQuery({
    queryKey: ["class-members", id],
    queryFn: async () => (await sb.from("classroom_members").select("*").eq("classroom_id", id).order("joined_at")).data ?? [],
  });

  const { data: profiles } = useQuery({
    queryKey: ["class-profiles", (members ?? []).map((m: any) => m.user_id).join(",")],
    enabled: !!members?.length,
    queryFn: async () => (await supabase.from("profiles").select("id, display_name, xp").in("id", members!.map((m: any) => m.user_id))).data ?? [],
  });

  // Roster names + equipped cosmetics resolved server-side (profiles RLS hides other users).
  const fetchParticipants = useServerFn(getClassroomParticipants);
  const { data: participantData } = useQuery({
    queryKey: ["class-participants", id],
    enabled: !!id,
    retry: false,
    queryFn: () => fetchParticipants({ data: { classroomId: id } }),
  });
  const participants: ClassroomParticipant[] = participantData?.participants ?? [];

  const { data: homework } = useQuery({
    queryKey: ["class-homework", id],
    queryFn: async () => (await sb.from("homework").select("*").eq("classroom_id", id).order("created_at", { ascending: false })).data ?? [],
  });

  const { data: submissions } = useQuery({
    queryKey: ["class-submissions", (homework ?? []).map((h: any) => h.id).join(",")],
    enabled: !!homework?.length,
    queryFn: async () => (await sb.from("homework_submissions").select("*").in("homework_id", homework!.map((h: any) => h.id))).data ?? [],
  });

  const { data: exams } = useQuery({
    queryKey: ["class-exams", id],
    queryFn: async () => (await sb.from("exams").select("*").eq("classroom_id", id).order("scheduled_at", { ascending: false })).data ?? [],
  });

  const { data: results } = useQuery({
    queryKey: ["class-results", (exams ?? []).map((e: any) => e.id).join(",")],
    enabled: !!exams?.length,
    queryFn: async () => (await sb.from("exam_results").select("*").in("exam_id", exams!.map((e: any) => e.id))).data ?? [],
  });

  const { data: attendance } = useQuery({
    queryKey: ["class-attendance", id, day],
    queryFn: async () => (await sb.from("attendance").select("*").eq("classroom_id", id).eq("day", day)).data ?? [],
  });

  const isTeacher = !!cls && !!userId && (cls.owner_id === userId ||
    (members ?? []).some((m: any) => m.user_id === userId && m.role === "teacher" && m.approved));
  const students = (members ?? []).filter((m: any) => m.role !== "teacher");
  const playerOf = (uid: string) => participants.find((p) => p.user_id === uid);
  const nameOf = (uid: string) =>
    playerOf(uid)?.display_name ??
    (profiles ?? []).find((p: any) => p.id === uid)?.display_name ??
    (uid === userId ? "You" : "Student");

  async function mark(studentId: string, status: string) {
    const existing = (attendance ?? []).find((a: any) => a.student_id === studentId);
    if (existing) {
      await sb.from("attendance").update({ status, marked_by: userId }).eq("id", existing.id);
    } else {
      await sb.from("attendance").insert({ classroom_id: id, student_id: studentId, day, status, marked_by: userId });
    }
    qc.invalidateQueries({ queryKey: ["class-attendance", id, day] });
  }

  if (isLoading) return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (!cls) return <div className="p-8">Classroom not found</div>;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <Link to="/school" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-4">
        <ArrowLeft className="h-4 w-4" /> School mode
      </Link>

      <motion.header initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-3xl p-8 mb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{cls.name}</h1>
            <p className="text-muted-foreground mt-1">
              {[cls.subject, cls.section && `Section ${cls.section}`, cls.house].filter(Boolean).join(" · ")}
            </p>
          </div>
          <button onClick={async () => { await navigator.clipboard.writeText(cls.join_code); toast.success("Code copied"); }}
            className="inline-flex items-center gap-2 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary px-4 py-2 self-start">
            <Copy className="h-4 w-4" /><span className="font-mono text-lg tracking-widest">{cls.join_code}</span>
          </button>
        </div>
      </motion.header>

      <Tabs defaultValue="homework">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="homework"><ClipboardList className="h-4 w-4 mr-1.5" />Homework</TabsTrigger>
          <TabsTrigger value="attendance"><CalendarCheck className="h-4 w-4 mr-1.5" />Attendance</TabsTrigger>
          <TabsTrigger value="exams"><FileText className="h-4 w-4 mr-1.5" />Exams</TabsTrigger>
          <TabsTrigger value="roster"><Users className="h-4 w-4 mr-1.5" />Roster ({members?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="live"><Radio className="h-4 w-4 mr-1.5" />Live</TabsTrigger>
        </TabsList>

        {/* HOMEWORK */}
        <TabsContent value="homework" className="mt-6 space-y-4">
          {isTeacher && userId && (
            <HomeworkForm onCreate={async (v) => {
              const { error } = await sb.from("homework").insert({
                classroom_id: id, created_by: userId, title: v.title, instructions: v.instructions || null,
                due_at: v.dueAt ? new Date(v.dueAt).toISOString() : null, max_marks: v.maxMarks,
              });
              if (error) { toast.error(error.message); return; }
              // Notifications are delivered by the database trigger (push_notify respects user preferences).
              toast.success("Homework assigned");
              qc.invalidateQueries({ queryKey: ["class-homework", id] });
            }} />
          )}
          {!homework?.length ? (
            <div className="glass rounded-2xl p-12 text-center text-muted-foreground">No homework yet.</div>
          ) : homework.map((h: any) => {
            const subs = (submissions ?? []).filter((s: any) => s.homework_id === h.id);
            const mine = subs.find((s: any) => s.student_id === userId);
            return (
              <div key={h.id} className="glass rounded-2xl p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-lg">{h.title}</h3>
                    {h.instructions && <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">{h.instructions}</p>}
                    <div className="flex flex-wrap gap-2 mt-3 text-xs text-muted-foreground">
                      {h.due_at && <span className="bg-muted rounded-full px-2.5 py-1">Due {new Date(h.due_at).toLocaleString()}</span>}
                      <span className="bg-muted rounded-full px-2.5 py-1">{h.max_marks} marks</span>
                      {isTeacher && <span className="bg-muted rounded-full px-2.5 py-1">{subs.length}/{students.length} submitted</span>}
                    </div>
                  </div>
                  {isTeacher && (
                    <button onClick={async () => {
                      if (!confirm("Delete homework?")) return;
                      await sb.from("homework").delete().eq("id", h.id);
                      qc.invalidateQueries({ queryKey: ["class-homework", id] });
                    }} className="text-muted-foreground hover:text-destructive p-1"><Trash2 className="h-4 w-4" /></button>
                  )}
                </div>

                {!isTeacher && userId && (
                  <SubmitHomework hw={h} mine={mine} userId={userId}
                    onDone={() => qc.invalidateQueries({ queryKey: ["class-submissions"] })} />
                )}

                {isTeacher && !!subs.length && (
                  <div className="mt-4 divide-y border-t pt-3">
                    {subs.map((s: any) => (
                      <GradeRow key={s.id} sub={s} name={nameOf(s.student_id)} max={h.max_marks}
                        onSaved={() => qc.invalidateQueries({ queryKey: ["class-submissions"] })} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </TabsContent>

        {/* ATTENDANCE */}
        <TabsContent value="attendance" className="mt-6 space-y-4">
          <div className="flex items-center gap-3">
            <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} className="w-auto" />
            {isTeacher && (
              <Button variant="outline" size="sm" onClick={() => {
                const rows = students.map((m: any) => ({
                  student: nameOf(m.user_id), day,
                  status: (attendance ?? []).find((a: any) => a.student_id === m.user_id)?.status ?? "unmarked",
                }));
                downloadFile(`attendance-${day}.csv`, toCsv(rows));
              }}>Export CSV</Button>
            )}
          </div>
          <div className="glass rounded-2xl divide-y">
            {students.map((m: any) => {
              const status = (attendance ?? []).find((a: any) => a.student_id === m.user_id)?.status;
              return (
                <div key={m.id} className="flex items-center justify-between p-4">
                  <span className="font-medium">{nameOf(m.user_id)}</span>
                  {isTeacher ? (
                    <div className="flex gap-1.5">
                      {["present", "absent", "late"].map((s) => (
                        <button key={s} onClick={() => mark(m.user_id, s)}
                          className={`rounded-lg px-3 py-1.5 text-xs capitalize border transition-colors ${status === s ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted"}`}>
                          {s}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span className="text-sm capitalize text-muted-foreground">{status ?? "unmarked"}</span>
                  )}
                </div>
              );
            })}
            {!students.length && <p className="p-6 text-sm text-muted-foreground">No students yet.</p>}
          </div>
        </TabsContent>

        {/* EXAMS */}
        <TabsContent value="exams" className="mt-6 space-y-4">
          {isTeacher && userId && (
            <ExamForm onCreate={async (v) => {
              const { error } = await sb.from("exams").insert({
                classroom_id: id, created_by: userId, title: v.title, exam_type: v.type,
                total_marks: v.total, duration_minutes: v.duration,
                scheduled_at: v.at ? new Date(v.at).toISOString() : null,
              });
              if (error) { toast.error(error.message); return; }
              // Notifications are delivered by the database trigger on exams insert.
              toast.success("Exam scheduled");
              qc.invalidateQueries({ queryKey: ["class-exams", id] });
            }} />
          )}
          {!exams?.length ? (
            <div className="glass rounded-2xl p-12 text-center text-muted-foreground">No exams scheduled.</div>
          ) : exams.map((ex: any) => {
            const rs = (results ?? []).filter((r: any) => r.exam_id === ex.id);
            const mine = rs.find((r: any) => r.student_id === userId);
            return (
              <div key={ex.id} className="glass rounded-2xl p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-lg">{ex.title}</h3>
                    <div className="flex flex-wrap gap-2 mt-2 text-xs text-muted-foreground">
                      <span className="bg-muted rounded-full px-2.5 py-1 capitalize">{ex.exam_type}</span>
                      <span className="bg-muted rounded-full px-2.5 py-1">{ex.total_marks} marks</span>
                      {ex.scheduled_at && <span className="bg-muted rounded-full px-2.5 py-1">{new Date(ex.scheduled_at).toLocaleString()}</span>}
                    </div>
                  </div>
                  {isTeacher && (
                    <button onClick={async () => {
                      if (!confirm("Delete exam?")) return;
                      await sb.from("exams").delete().eq("id", ex.id);
                      qc.invalidateQueries({ queryKey: ["class-exams", id] });
                    }} className="text-muted-foreground hover:text-destructive p-1"><Trash2 className="h-4 w-4" /></button>
                  )}
                </div>

                {!isTeacher && mine && (
                  <p className="mt-3 text-sm">
                    Your result: <strong>{mine.marks}/{ex.total_marks}</strong> · Grade {mine.grade ?? gradeFromPct(pct(Number(mine.marks), ex.total_marks))}
                  </p>
                )}

                {isTeacher && (
                  <div className="mt-4 divide-y border-t pt-3">
                    {students.map((m: any) => {
                      const r = rs.find((x: any) => x.student_id === m.user_id);
                      return (
                        <ResultRow key={m.id} name={nameOf(m.user_id)} existing={r} examId={ex.id}
                          studentId={m.user_id} total={ex.total_marks}
                          onSaved={() => qc.invalidateQueries({ queryKey: ["class-results"] })} />
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </TabsContent>

        {/* ROSTER */}
        <TabsContent value="roster" className="mt-6">
          <div className="glass rounded-2xl divide-y">
            {(members ?? []).map((m: any) => (
              <div key={m.id} className="flex items-center justify-between p-4 gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerAvatar
                    cosmetics={playerOf(m.user_id)?.cosmetics}
                    name={nameOf(m.user_id)}
                    photoUrl={playerOf(m.user_id)?.photo_url}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-medium">
                      <span className="truncate">{nameOf(m.user_id)}</span>
                      <PlayerNameplate cosmetics={playerOf(m.user_id)?.cosmetics} />
                    </div>
                    <div className="text-xs text-muted-foreground capitalize">
                      {m.role}{m.approved ? "" : " · pending"}{m.house ? ` · ${m.house}` : ""}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs inline-flex items-center gap-1 text-primary"><Trophy className="h-3 w-3" />{m.class_xp ?? 0}</span>
                  {isTeacher && !m.approved && (
                    <button title="Approve" onClick={async () => {
                      await sb.from("classroom_members").update({ approved: true }).eq("id", m.id);
                      qc.invalidateQueries({ queryKey: ["class-members", id] });
                    }} className="text-primary p-1"><Check className="h-4 w-4" /></button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        {/* LIVE CLASSROOM */}
        <TabsContent value="live" className="mt-6">
          <LiveClassroom classroomId={id} userId={userId} isTeacher={isTeacher} participants={participants} />
        </TabsContent>
      </Tabs>
    </main>
  );
}

type LiveSession = {
  id: string;
  classroom_id: string;
  created_by: string;
  title: string;
  status: string;
  started_at: string;
  ended_at: string | null;
};

type LiveMessage = {
  id: string;
  session_id: string;
  author_id: string;
  body: string;
  created_at: string;
};

function LiveClassroom({
  classroomId,
  userId,
  isTeacher,
  participants,
}: {
  classroomId: string;
  userId: string | null;
  isTeacher: boolean;
  participants: ClassroomParticipant[];
}) {
  const qc = useQueryClient();
  const [title, setTitle] = useState("Live class");
  const [starting, setStarting] = useState(false);
  const [ending, setEnding] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const playerOf = (uid: string) => participants.find((p) => p.user_id === uid);

  const { data: sessions } = useQuery({
    queryKey: ["live-sessions", classroomId],
    queryFn: async () => {
      const { data, error } = await sb
        .from("live_class_sessions")
        .select("*")
        .eq("classroom_id", classroomId)
        .order("started_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as LiveSession[];
    },
    refetchInterval: 5000,
  });

  const active = (sessions ?? []).find((s) => s.status === "live") ?? null;
  const past = (sessions ?? []).filter((s) => s.status !== "live");
  const activeId = active?.id ?? null;

  const { data: messages, isError: messagesError } = useQuery({
    queryKey: ["live-messages", activeId],
    enabled: !!activeId,
    queryFn: async () => {
      const { data, error } = await sb
        .from("live_class_messages")
        .select("*")
        .eq("session_id", activeId!)
        .order("created_at", { ascending: true })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as LiveMessage[];
    },
    refetchInterval: activeId ? 4000 : false,
  });

  // Realtime: sessions starting/ending + new chat messages in the active session.
  useEffect(() => {
    const channel = supabase
      .channel(`live-class-sessions-${classroomId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "live_class_sessions", filter: `classroom_id=eq.${classroomId}` },
        () => {
          qc.invalidateQueries({ queryKey: ["live-sessions", classroomId] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [classroomId, qc]);

  useEffect(() => {
    if (!activeId) return;
    const channel = supabase
      .channel(`live-chat-${activeId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "live_class_messages", filter: `session_id=eq.${activeId}` },
        (payload) => {
          const row = payload.new as LiveMessage;
          if (!row?.id) return;
          qc.setQueryData<LiveMessage[]>(["live-messages", activeId], (prev) => {
            const list = prev ?? [];
            if (list.some((m) => m.id === row.id)) return list;
            return [...list, row];
          });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeId, qc]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ block: "end" });
  }, [messages?.length, activeId]);

  async function startLive() {
    if (!userId || starting) return;
    setStarting(true);
    const { error } = await sb.from("live_class_sessions").insert({
      classroom_id: classroomId,
      created_by: userId,
      title: title.trim() || "Live class",
      status: "live",
    });
    setStarting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Live class started");
    setTitle("Live class");
    qc.invalidateQueries({ queryKey: ["live-sessions", classroomId] });
  }

  async function endLive() {
    if (!active || ending) return;
    setEnding(true);
    const { error } = await sb
      .from("live_class_sessions")
      .update({ status: "ended", ended_at: new Date().toISOString() })
      .eq("id", active.id);
    setEnding(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Live class ended");
    qc.invalidateQueries({ queryKey: ["live-sessions", classroomId] });
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !userId || sending) return;
    const body = draft.trim();
    if (!body) return;
    if (body.length > 4000) {
      toast.error("Message must be 4000 characters or fewer.");
      return;
    }
    setSending(true);
    const { error } = await sb.from("live_class_messages").insert({
      session_id: active.id,
      author_id: userId,
      body,
    });
    setSending(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setDraft("");
    qc.invalidateQueries({ queryKey: ["live-messages", active.id] });
  }

  // Student waiting / empty state
  if (!isTeacher && !active) {
    return (
      <div className="glass rounded-3xl p-10 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
          <Radio className="h-7 w-7" />
        </div>
        <h2 className="mt-4 font-display text-xl font-bold">No live class right now</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          Waiting for your teacher to go live. When a session starts, the presenter stage and live chat appear here
          automatically.
        </p>
        {!!past.length && (
          <p className="mt-4 text-xs text-muted-foreground">
            {past.length} past session{past.length === 1 ? "" : "s"} · most recent: {past[0].title} (
            {new Date(past[0].started_at).toLocaleString()})
          </p>
        )}
      </div>
    );
  }

  // Teacher idle state (or no live session)
  if (!active) {
    return (
      <div className="space-y-4">
        <div className="glass rounded-3xl p-6">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold">Start a live class</h2>
              <p className="text-sm text-muted-foreground">
                Open a live room with a presenter stage and real-time chat for your students.
              </p>
            </div>
          </div>
          <form
            className="mt-4 flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              void startLive();
            }}
          >
            <Input
              value={title}
              maxLength={120}
              placeholder="Session title (e.g. Algebra revision)"
              onChange={(e) => setTitle(e.target.value)}
            />
            <Button type="submit" disabled={starting || !userId}>
              {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radio className="h-4 w-4" />} Go live
            </Button>
          </form>
        </div>
        <div className="glass rounded-3xl p-10 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-muted text-muted-foreground">
            <MessageCircle className="h-7 w-7" />
          </div>
          <h3 className="mt-4 font-display text-lg font-bold">No active session</h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Students see a waiting screen until you start a live class.
          </p>
          {!!past.length && (
            <p className="mt-4 text-xs text-muted-foreground">
              {past.length} past session{past.length === 1 ? "" : "s"} · most recent: {past[0].title}
            </p>
          )}
        </div>
      </div>
    );
  }

  const presenter = playerOf(active.created_by);
  const presenterName = presenter?.display_name ?? (active.created_by === userId ? "You" : "Teacher");
  const approvedParticipants = participants.filter((p) => p.approved || p.user_id === active.created_by);
  const liveMessages = messages ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-rose-600">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-500 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
            </span>
            Live
          </span>
          <h2 className="font-display text-lg font-bold">{active.title}</h2>
          <span className="text-xs text-muted-foreground">
            Started {new Date(active.started_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
        {isTeacher && (
          <Button variant="destructive" size="sm" disabled={ending} onClick={() => void endLive()}>
            {ending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Square className="h-4 w-4" />} End live class
          </Button>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          {/* Presenter stage / stream placeholder */}
          <div className="relative aspect-video overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white shadow-elevated">
            <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-primary/30 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -right-10 h-56 w-56 rounded-full bg-accent/30 blur-3xl" />
            <div className="relative flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
              {presenter ? (
                <PlayerAvatar
                  cosmetics={presenter.cosmetics}
                  name={presenter.display_name}
                  photoUrl={presenter.photo_url}
                  size="xl"
                />
              ) : (
                <div className="grid h-20 w-20 place-items-center rounded-3xl bg-white/10 backdrop-blur">
                  <Video className="h-9 w-9" />
                </div>
              )}
              <div>
                <div className="text-xs font-semibold uppercase tracking-widest text-white/70">Presenting now</div>
                <div className="mt-1 font-display text-2xl font-bold">{active.title}</div>
                <div className="mt-1 flex items-center justify-center gap-2 text-sm text-white/75">
                  <span>{presenterName}</span>
                  {presenter && <PlayerNameplate cosmetics={presenter.cosmetics} />}
                </div>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs text-white/80 backdrop-blur">
                <Video className="h-3.5 w-3.5" /> Stream placeholder — video delivery isn't connected yet
              </div>
            </div>
            <div className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow">
              <span className="h-1.5 w-1.5 rounded-full bg-white" /> Live
            </div>
            <div className="absolute bottom-4 right-4 rounded-md bg-black/50 px-2 py-1 text-[11px] font-medium backdrop-blur">
              {approvedParticipants.length} in class
            </div>
          </div>

          {/* Participants with equipped cosmetics */}
          <div className="glass rounded-2xl p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Users className="h-4 w-4 text-primary" /> Participants ({approvedParticipants.length})
            </div>
            {approvedParticipants.length === 0 ? (
              <p className="text-sm text-muted-foreground">No approved participants yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {approvedParticipants.map((p) => (
                  <div
                    key={`${p.id}-${p.user_id}`}
                    className="flex items-center gap-2 rounded-xl border border-border bg-card/70 px-2.5 py-2"
                  >
                    <PlayerAvatar cosmetics={p.cosmetics} name={p.display_name} photoUrl={p.photo_url} size="xs" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold">
                        {p.user_id === userId ? `${p.display_name} (you)` : p.display_name}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                          {p.role === "teacher" || p.user_id === active.created_by ? "Teacher" : "Student"}
                        </span>
                        <PlayerNameplate cosmetics={p.cosmetics} className="px-1.5 text-[8px]" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Live chat */}
        <div className="glass flex min-h-[480px] flex-col rounded-2xl p-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-8rem)]">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <MessageCircle className="h-4 w-4 text-primary" /> Live chat
            </div>
            <span className="text-[11px] text-muted-foreground">
              {liveMessages.length} message{liveMessages.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
            {messagesError ? (
              <div className="grid h-full min-h-[220px] place-items-center rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                Live chat is temporarily unavailable.
              </div>
            ) : liveMessages.length === 0 ? (
              <div className="grid h-full min-h-[220px] place-items-center rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                No messages yet. Say hello to the class!
              </div>
            ) : (
              liveMessages.map((m) => {
                const author = playerOf(m.author_id);
                const mine = m.author_id === userId;
                return (
                  <div key={m.id} className={`flex items-start gap-2.5 ${mine ? "flex-row-reverse" : ""}`}>
                    <PlayerAvatar
                      cosmetics={author?.cosmetics}
                      name={author?.display_name}
                      photoUrl={author?.photo_url}
                      size="xs"
                    />
                    <div
                      className={`max-w-[80%] min-w-0 rounded-2xl px-3 py-2 text-sm ${
                        mine ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"
                      }`}
                    >
                      <div
                        className={`flex flex-wrap items-center gap-1.5 text-[10px] ${
                          mine ? "text-primary-foreground/80" : "text-muted-foreground"
                        }`}
                      >
                        <span className="font-semibold">{author?.display_name ?? (mine ? "You" : "Learner")}</span>
                        {author && <PlayerNameplate cosmetics={author.cosmetics} className="px-1.5 text-[8px]" />}
                        <span>{new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                      </div>
                      <p className="mt-1 break-words whitespace-pre-wrap">{m.body}</p>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>
          <form onSubmit={(e) => void sendMessage(e)} className="mt-3 flex items-center gap-2 border-t border-border pt-3">
            <Input
              value={draft}
              maxLength={4000}
              disabled={!userId || sending}
              placeholder={userId ? "Message the class…" : "Sign in to chat"}
              onChange={(e) => setDraft(e.target.value)}
            />
            <Button type="submit" size="icon" disabled={!userId || sending || !draft.trim()} aria-label="Send message">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

function HomeworkForm({ onCreate }: { onCreate: (v: { title: string; instructions: string; dueAt: string; maxMarks: number }) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ title: "", instructions: "", dueAt: "", maxMarks: 10 });
  const [busy, setBusy] = useState(false);
  if (!open) return <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1.5" />Assign homework</Button>;
  return (
    <div className="glass rounded-2xl p-6 space-y-3">
      <h3 className="font-semibold">New homework</h3>
      <Input placeholder="Title" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} />
      <Textarea rows={3} placeholder="Instructions" value={v.instructions} onChange={(e) => setV({ ...v, instructions: e.target.value })} />
      <div className="grid md:grid-cols-2 gap-3">
        <Input type="datetime-local" value={v.dueAt} onChange={(e) => setV({ ...v, dueAt: e.target.value })} />
        <Input type="number" min={1} value={v.maxMarks} onChange={(e) => setV({ ...v, maxMarks: Number(e.target.value) })} />
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
        <Button disabled={busy || !v.title.trim()} onClick={async () => {
          setBusy(true); await onCreate(v); setBusy(false); setOpen(false); setV({ title: "", instructions: "", dueAt: "", maxMarks: 10 });
        }}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Assign"}</Button>
      </div>
    </div>
  );
}

function SubmitHomework({ hw, mine, userId, onDone }: { hw: any; mine: any; userId: string; onDone: () => void }) {
  const [text, setText] = useState(mine?.content ?? "");
  const [busy, setBusy] = useState(false);
  return (
    <div className="mt-4 border-t pt-4 space-y-3">
      {mine?.marks != null && (
        <p className="text-sm">Marks: <strong>{mine.marks}/{hw.max_marks}</strong>{mine.feedback ? ` · ${mine.feedback}` : ""}</p>
      )}
      <Textarea rows={4} placeholder="Type your answer…" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex justify-end">
        <Button size="sm" disabled={busy || !text.trim()} onClick={async () => {
          setBusy(true);
          const payload = { homework_id: hw.id, student_id: userId, content: text, submitted_at: new Date().toISOString() };
          const { error } = mine
            ? await sb.from("homework_submissions").update({ content: text }).eq("id", mine.id)
            : await sb.from("homework_submissions").insert(payload);
          setBusy(false);
          if (error) { toast.error(error.message); return; }
          toast.success(mine ? "Submission updated" : "Submitted");
          onDone();
        }}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : mine ? "Update" : "Submit"}</Button>
      </div>
    </div>
  );
}

function GradeRow({ sub, name, max, onSaved }: { sub: any; name: string; max: number; onSaved: () => void }) {
  const [marks, setMarks] = useState(sub.marks ?? "");
  const [feedback, setFeedback] = useState(sub.feedback ?? "");
  const [busy, setBusy] = useState(false);
  return (
    <div className="py-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-medium text-sm">{name}</span>
        <span className="text-xs text-muted-foreground">{new Date(sub.submitted_at).toLocaleString()}</span>
      </div>
      {sub.content && <p className="text-sm text-muted-foreground whitespace-pre-wrap">{sub.content}</p>}
      <div className="flex flex-wrap gap-2 items-center">
        <Input type="number" max={max} min={0} value={marks} onChange={(e) => setMarks(e.target.value)} placeholder={`/${max}`} className="w-24" />
        <Input value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Feedback" className="flex-1 min-w-40" />
        <Button size="sm" disabled={busy} onClick={async () => {
          setBusy(true);
          const { error } = await sb.from("homework_submissions").update({
            marks: marks === "" ? null : Number(marks), feedback: feedback || null, graded_at: new Date().toISOString(),
          }).eq("id", sub.id);
          setBusy(false);
          if (error) { toast.error(error.message); return; }
          toast.success("Graded"); onSaved();
        }}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}</Button>
      </div>
    </div>
  );
}

function ExamForm({ onCreate }: { onCreate: (v: { title: string; type: string; total: number; duration: number; at: string }) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ title: "", type: "unit", total: 50, duration: 60, at: "" });
  const [busy, setBusy] = useState(false);
  if (!open) return <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1.5" />Schedule exam</Button>;
  return (
    <div className="glass rounded-2xl p-6 space-y-3">
      <h3 className="font-semibold">New exam</h3>
      <Input placeholder="Title" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} />
      <div className="grid md:grid-cols-4 gap-3">
        <select className="rounded-md border bg-background px-3 py-2 text-sm" value={v.type} onChange={(e) => setV({ ...v, type: e.target.value })}>
          {EXAM_TYPES.map((t: any) => <option key={t.code ?? t} value={t.code ?? t}>{t.label ?? t}</option>)}
        </select>
        <Input type="number" value={v.total} onChange={(e) => setV({ ...v, total: Number(e.target.value) })} placeholder="Total marks" />
        <Input type="number" value={v.duration} onChange={(e) => setV({ ...v, duration: Number(e.target.value) })} placeholder="Minutes" />
        <Input type="datetime-local" value={v.at} onChange={(e) => setV({ ...v, at: e.target.value })} />
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
        <Button disabled={busy || !v.title.trim()} onClick={async () => {
          setBusy(true); await onCreate(v); setBusy(false); setOpen(false);
        }}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Schedule"}</Button>
      </div>
    </div>
  );
}

function ResultRow({ name, existing, examId, studentId, total, onSaved }: {
  name: string; existing: any; examId: string; studentId: string; total: number; onSaved: () => void;
}) {
  const [marks, setMarks] = useState(existing?.marks ?? "");
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center gap-2 py-2">
      <span className="text-sm flex-1 min-w-0 truncate">{name}</span>
      <Input type="number" min={0} max={total} value={marks} onChange={(e) => setMarks(e.target.value)} className="w-24" placeholder={`/${total}`} />
      <span className="text-xs text-muted-foreground w-8">{marks !== "" ? gradeFromPct(pct(Number(marks), total)) : "—"}</span>
      <Button size="sm" variant="outline" disabled={busy || marks === ""} onClick={async () => {
        setBusy(true);
        const grade = gradeFromPct(pct(Number(marks), total));
        const { error } = existing
          ? await sb.from("exam_results").update({ marks: Number(marks), grade }).eq("id", existing.id)
          : await sb.from("exam_results").insert({ exam_id: examId, student_id: studentId, marks: Number(marks), grade });
        setBusy(false);
        if (error) { toast.error(error.message); return; }
        onSaved();
      }}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}</Button>
    </div>
  );
}
