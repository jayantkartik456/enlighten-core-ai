import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "motion/react";
import { ArrowLeft, Users, ClipboardList, Copy, Plus, Loader2, Trash2, Calendar, BookOpen, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/school/$id")({
  component: ClassroomDetail,
  head: () => ({
    meta: [
      { title: "Classroom · EduNova AI" },
      { name: "description", content: "Manage your classroom roster and assignments." },
      { property: "og:title", content: "Classroom · EduNova AI" },
      { property: "og:description", content: "Roster, assignments, and progress inside your EduNova classroom." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: ({ error }) => <div className="p-8 text-destructive">{error.message}</div>,
  notFoundComponent: () => <div className="p-8">Classroom not found</div>,
});

type Classroom = {
  id: string; owner_id: string; name: string; subject: string | null;
  description: string | null; join_code: string; created_at: string;
};
type Member = { id: string; user_id: string; role: string; joined_at: string };
type Assignment = {
  id: string; title: string; description: string | null;
  course_id: string | null; quiz_id: string | null;
  due_at: string | null; created_at: string;
};

function ClassroomDetail() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [userId, setUserId] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [courseId, setCourseId] = useState<string>("");
  const [quizId, setQuizId] = useState<string>("");
  const [dueAt, setDueAt] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const { data: cls, isLoading } = useQuery({
    queryKey: ["classroom", id],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("classrooms").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data as Classroom | null;
    },
  });

  const { data: members } = useQuery({
    queryKey: ["classroom-members", id],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("classroom_members").select("*").eq("classroom_id", id).order("joined_at");
      if (error) throw error;
      return (data ?? []) as Member[];
    },
  });

  const { data: memberProfiles } = useQuery({
    queryKey: ["classroom-member-profiles", (members ?? []).map((m) => m.user_id).join(",")],
    enabled: !!members && members.length > 0,
    queryFn: async () => {
      const ids = members!.map((m) => m.user_id);
      const { data, error } = await supabase.from("profiles").select("id, display_name, avatar_url, xp").in("id", ids);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: assignments } = useQuery({
    queryKey: ["classroom-assignments", id],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("classroom_assignments").select("*").eq("classroom_id", id).order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Assignment[];
    },
  });

  const { data: courses } = useQuery({
    queryKey: ["all-courses-picker"],
    queryFn: async () => {
      const { data } = await supabase.from("courses").select("id, title").order("title").limit(100);
      return data ?? [];
    },
  });

  const { data: quizzes } = useQuery({
    queryKey: ["all-quizzes-picker"],
    queryFn: async () => {
      const { data } = await supabase.from("quizzes").select("id, title").order("title").limit(100);
      return data ?? [];
    },
  });

  const isOwner = !!cls && !!userId && cls.owner_id === userId;

  async function copyCode() {
    if (!cls) return;
    await navigator.clipboard.writeText(cls.join_code);
    toast.success("Code copied");
  }

  async function createAssignment() {
    if (!userId || !cls || !title.trim()) return toast.error("Title required");
    setBusy(true);
    try {
      const { error } = await (supabase as any).from("classroom_assignments").insert({
        classroom_id: cls.id,
        created_by: userId,
        title: title.trim(),
        description: desc.trim() || null,
        course_id: courseId || null,
        quiz_id: quizId || null,
        due_at: dueAt ? new Date(dueAt).toISOString() : null,
      });
      if (error) throw error;
      toast.success("Assignment created");
      setTitle(""); setDesc(""); setCourseId(""); setQuizId(""); setDueAt(""); setShowNew(false);
      qc.invalidateQueries({ queryKey: ["classroom-assignments", id] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally { setBusy(false); }
  }

  async function deleteAssignment(aid: string) {
    if (!confirm("Delete this assignment?")) return;
    const { error } = await (supabase as any).from("classroom_assignments").delete().eq("id", aid);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["classroom-assignments", id] });
  }

  async function leaveClass() {
    if (!userId || !confirm("Leave this class?")) return;
    const { error } = await (supabase as any).from("classroom_members").delete().eq("classroom_id", id).eq("user_id", userId);
    if (error) return toast.error(error.message);
    toast.success("Left class");
    navigate({ to: "/school" });
  }

  if (isLoading) {
    return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  }
  if (!cls) return <div className="p-8">Classroom not found</div>;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <Link to="/school" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-4">
        <ArrowLeft className="h-4 w-4" /> Back to classrooms
      </Link>

      <motion.header
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass rounded-3xl p-8 mb-6 relative overflow-hidden"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent" />
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-medium mb-3">
              <GraduationCap className="h-3.5 w-3.5" /> {isOwner ? "You are the teacher" : "Student"}
            </div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight">{cls.name}</h1>
            {cls.subject && <p className="text-muted-foreground mt-1">{cls.subject}</p>}
            {cls.description && <p className="text-sm text-muted-foreground/80 mt-3 max-w-2xl">{cls.description}</p>}
          </div>
          <div className="flex flex-col items-start md:items-end gap-2">
            <button onClick={copyCode} className="inline-flex items-center gap-2 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary px-4 py-2 transition-colors">
              <Copy className="h-4 w-4" />
              <span className="font-mono text-lg tracking-widest">{cls.join_code}</span>
            </button>
            <span className="text-xs text-muted-foreground">Share this code for students to join</span>
            {!isOwner && <Button variant="outline" size="sm" onClick={leaveClass}>Leave class</Button>}
          </div>
        </div>
      </motion.header>

      <Tabs defaultValue="assignments">
        <TabsList>
          <TabsTrigger value="assignments"><ClipboardList className="h-4 w-4 mr-1.5" />Assignments</TabsTrigger>
          <TabsTrigger value="roster"><Users className="h-4 w-4 mr-1.5" />Roster ({members?.length ?? 0})</TabsTrigger>
        </TabsList>

        <TabsContent value="assignments" className="mt-6 space-y-4">
          {isOwner && (
            <div>
              {!showNew ? (
                <Button onClick={() => setShowNew(true)}><Plus className="h-4 w-4 mr-1.5" />New assignment</Button>
              ) : (
                <div className="glass rounded-2xl p-6 space-y-3">
                  <h3 className="font-semibold">New Assignment</h3>
                  <Input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
                  <Textarea placeholder="Instructions (optional)" value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} />
                  <div className="grid md:grid-cols-3 gap-3">
                    <select className="rounded-md border bg-background px-3 py-2 text-sm" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                      <option value="">Link a course (optional)</option>
                      {(courses ?? []).map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}
                    </select>
                    <select className="rounded-md border bg-background px-3 py-2 text-sm" value={quizId} onChange={(e) => setQuizId(e.target.value)}>
                      <option value="">Link a quiz (optional)</option>
                      {(quizzes ?? []).map((q: any) => <option key={q.id} value={q.id}>{q.title}</option>)}
                    </select>
                    <Input type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => setShowNew(false)}>Cancel</Button>
                    <Button onClick={createAssignment} disabled={busy}>
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {(!assignments || assignments.length === 0) ? (
            <div className="glass rounded-2xl p-12 text-center text-muted-foreground">
              No assignments yet.
            </div>
          ) : (
            <div className="space-y-3">
              {assignments.map((a) => (
                <div key={a.id} className="glass rounded-2xl p-5 flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-lg">{a.title}</h3>
                    {a.description && <p className="text-sm text-muted-foreground mt-1">{a.description}</p>}
                    <div className="flex flex-wrap gap-2 mt-3 text-xs">
                      {a.due_at && (
                        <span className="inline-flex items-center gap-1 bg-muted rounded-full px-2.5 py-1">
                          <Calendar className="h-3 w-3" /> Due {new Date(a.due_at).toLocaleString()}
                        </span>
                      )}
                      {a.course_id && (
                        <Link to="/courses/$slug" params={{ slug: a.course_id }} className="inline-flex items-center gap-1 bg-primary/10 text-primary rounded-full px-2.5 py-1 hover:bg-primary/20">
                          <BookOpen className="h-3 w-3" /> Open course
                        </Link>
                      )}
                      {a.quiz_id && (
                        <Link to="/quiz/$id" params={{ id: a.quiz_id }} className="inline-flex items-center gap-1 bg-primary/10 text-primary rounded-full px-2.5 py-1 hover:bg-primary/20">
                          <ClipboardList className="h-3 w-3" /> Take quiz
                        </Link>
                      )}
                    </div>
                  </div>
                  {isOwner && (
                    <button onClick={() => deleteAssignment(a.id)} className="text-muted-foreground hover:text-destructive p-1">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="roster" className="mt-6">
          <div className="glass rounded-2xl divide-y">
            {(members ?? []).map((m) => {
              const p = (memberProfiles ?? []).find((x: any) => x.id === m.user_id) as any;
              return (
                <div key={m.id} className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold">
                      {(p?.display_name ?? "?").charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-medium">{p?.display_name ?? "Learner"}</div>
                      <div className="text-xs text-muted-foreground capitalize">{m.role}</div>
                    </div>
                  </div>
                  <div className="text-sm text-muted-foreground">{p?.xp ?? 0} XP</div>
                </div>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>
    </main>
  );
}
