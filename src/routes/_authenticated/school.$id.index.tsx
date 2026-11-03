import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "motion/react";
import {
  ArrowLeft, Building2, Plus, Loader2, Users, BookOpen, Megaphone, BarChart3,
  Layers, Trash2, Check, X, Sparkles, ArrowRight, Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { GRADES, STREAMS, gradeLabel, streamRequired, HOUSES } from "@/lib/curriculum";
import { generateGradeCurriculum, randomCode, sb, notify } from "@/lib/lms";
import { HouseArena } from "@/components/HouseArena";
import { bookForSubject, boardHasCatalogue, ncertBookUrl } from "@/lib/ebooks";
import { validateSubjectName } from "@/lib/subject-validation";


export const Route = createFileRoute("/_authenticated/school/$id/")({
  component: SchoolHub,
  head: () => ({
    meta: [
      { title: "School Dashboard · EduNova LMS" },
      { name: "description", content: "Manage grades, subjects, classrooms, staff, announcements and analytics for your school." },
      { property: "og:title", content: "School Dashboard · EduNova LMS" },
      { property: "og:description", content: "Grades, subjects, chapters, classrooms and school-wide analytics in one place." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: ({ error }) => <div className="p-8 text-destructive">{error instanceof Error ? error.message : String(error)}</div>,
  notFoundComponent: () => <div className="p-8">School not found</div>,
});

function SchoolHub() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const { data: school, isLoading } = useQuery({
    queryKey: ["school", id],
    queryFn: async () => {
      const { data, error } = await sb.from("schools").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: members } = useQuery({
    queryKey: ["school-members", id],
    queryFn: async () => {
      const { data, error } = await sb.from("school_members").select("*").eq("school_id", id).order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: profiles } = useQuery({
    queryKey: ["school-member-profiles", (members ?? []).map((m: any) => m.user_id).join(",")],
    enabled: !!members?.length,
    queryFn: async () => {
      const { data } = await supabase.from("profiles")
        .select("id, display_name, avatar_url, xp").in("id", (members ?? []).map((m: any) => m.user_id));
      return data ?? [];
    },
  });

  const { data: grades } = useQuery({
    queryKey: ["school-grades", id],
    queryFn: async () => {
      const { data, error } = await sb.from("school_grades").select("*").eq("school_id", id).order("grade_level");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: subjects } = useQuery({
    queryKey: ["school-subjects", id],
    queryFn: async () => {
      const { data, error } = await sb.from("subjects").select("*").eq("school_id", id).order("sort_order");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: chapterStats } = useQuery({
    queryKey: ["school-chapter-counts", id],
    queryFn: async () => {
      const { data, error } = await sb.from("chapters").select("subject_id").eq("school_id", id);
      if (error) throw error;
      const counts: Record<string, number> = {};
      for (const row of data ?? []) counts[row.subject_id] = (counts[row.subject_id] ?? 0) + 1;
      return counts;
    },
  });



  const { data: classrooms } = useQuery({
    queryKey: ["school-classrooms", id],
    queryFn: async () => {
      const { data, error } = await sb.from("classrooms").select("*").eq("school_id", id).order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: announcements } = useQuery({
    queryKey: ["school-announcements", id],
    queryFn: async () => {
      const { data, error } = await sb.from("announcements").select("*")
        .eq("school_id", id).order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return data ?? [];
    },
  });

  const myRole = (members ?? []).find((m: any) => m.user_id === userId)?.role;
  const isAdmin = !!school && (school.owner_id === userId || myRole === "admin");
  const isStaff = isAdmin || myRole === "teacher";

  if (isLoading) return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (!school) return <div className="p-8">School not found</div>;

  const profileOf = (uid: string) => (profiles ?? []).find((p: any) => p.id === uid) as any;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <Link to="/school" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-4">
        <ArrowLeft className="h-4 w-4" /> All schools
      </Link>

      <motion.header initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
        className="glass rounded-3xl p-8 mb-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent" />
        <div className="relative flex flex-col md:flex-row md:items-center gap-5">
          {school.logo_url ? (
            <img src={school.logo_url} alt={`${school.name} logo`} className="h-20 w-20 rounded-2xl object-cover border" loading="lazy" />
          ) : (
            <div className="h-20 w-20 rounded-2xl bg-primary/10 text-primary grid place-items-center"><Building2 className="h-9 w-9" /></div>
          )}
          <div className="flex-1">
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-medium mb-2">
              {school.board} · {school.academic_year} · {isAdmin ? "Admin" : myRole ?? "member"}
            </div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight">{school.name}</h1>
            <p className="text-muted-foreground mt-1">
              {[school.city, school.state, school.country].filter(Boolean).join(", ") || "Location not set"}
            </p>
            {school.motto && <p className="text-sm italic text-muted-foreground/80 mt-2">“{school.motto}”</p>}
          </div>
          <div className="grid grid-cols-3 gap-4 text-center">
            <Stat label="Grades" value={grades?.length ?? 0} />
            <Stat label="Subjects" value={subjects?.length ?? 0} />
            <Stat label="Members" value={members?.length ?? 0} />
          </div>
        </div>
      </motion.header>

      <Tabs defaultValue="curriculum">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="curriculum"><Layers className="h-4 w-4 mr-1.5" />Curriculum</TabsTrigger>
          <TabsTrigger value="classes"><BookOpen className="h-4 w-4 mr-1.5" />Classrooms</TabsTrigger>
          <TabsTrigger value="houses"><Trophy className="h-4 w-4 mr-1.5" />Houses</TabsTrigger>
          <TabsTrigger value="people"><Users className="h-4 w-4 mr-1.5" />People</TabsTrigger>
          <TabsTrigger value="news"><Megaphone className="h-4 w-4 mr-1.5" />Announcements</TabsTrigger>
          <TabsTrigger value="analytics"><BarChart3 className="h-4 w-4 mr-1.5" />Analytics</TabsTrigger>
        </TabsList>

        {/* HOUSES */}
        <TabsContent value="houses" className="mt-6">
          <HouseArena schoolId={id} isStaff={isStaff} />
        </TabsContent>


        {/* CURRICULUM */}
        <TabsContent value="curriculum" className="mt-6 space-y-6">
          {isAdmin && <AddGrade schoolId={id} board={school.board} existing={(grades ?? []).map((g: any) => `${g.grade_level}-${g.stream ?? ""}`)}
            onDone={() => { qc.invalidateQueries({ queryKey: ["school-grades", id] }); qc.invalidateQueries({ queryKey: ["school-subjects", id] }); }} />}

          {!grades?.length ? (
            <div className="glass rounded-2xl p-12 text-center text-muted-foreground">No grades yet.</div>
          ) : grades.map((g: any) => {
            const subs = (subjects ?? []).filter((s: any) => s.grade_id === g.id);
            return (
              <div key={g.id} className="glass rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-lg">{gradeLabel(g.grade_level, g.stream)}</h3>
                  <span className="text-xs text-muted-foreground">{subs.length} subjects</span>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {subs.map((s: any) => {
                    const book = !s.is_custom && boardHasCatalogue(school.board) ? bookForSubject(g.grade_level, s.name) : undefined;
                    const bookUrl = book ? ncertBookUrl(book.code) : s.book_url && !s.book_url.includes("ncert.nic.in/textbook.php") ? s.book_url : undefined;
                    return (
                      <article key={s.id} className="rounded-lg border p-4">
                        <span className="text-2xl">{s.emoji ?? "📘"}</span>
                        <h4 className="font-medium mt-2">{s.name}</h4>
                        <p className="mt-1 text-xs text-muted-foreground">{chapterStats?.[s.id] ? `${chapterStats[s.id]} school chapters` : "Content not yet added"}{s.is_custom ? " · custom" : ""}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button variant="outline" size="sm" asChild>
                            <Link to="/school/$id/subject/$subjectId" params={{ id, subjectId: s.id }}>Open Curriculum <ArrowRight className="h-3 w-3 ml-1" /></Link>
                          </Button>
                          {bookUrl && <Button variant="outline" size="sm" asChild><a href={bookUrl} target="_blank" rel="noreferrer"><BookOpen className="h-3 w-3 mr-1" />Official E-Book</a></Button>}
                        </div>
                      </article>
                    );
                  })}
                  {isAdmin && <AddSubject schoolId={id} gradeId={g.id} count={subs.length} existingNames={subs.map((s: any) => s.name)}
                    onDone={() => { qc.invalidateQueries({ queryKey: ["school-subjects", id] }); qc.invalidateQueries({ queryKey: ["school-subjects-directory"] }); }} />}
                </div>
              </div>
            );
          })}
        </TabsContent>

        {/* CLASSROOMS */}
        <TabsContent value="classes" className="mt-6 space-y-4">
          {isStaff && userId && (
            <CreateClassroom schoolId={id} userId={userId} grades={grades ?? []} subjects={subjects ?? []}
              onDone={(cid) => { qc.invalidateQueries({ queryKey: ["school-classrooms", id] }); navigate({ to: "/class/$id", params: { id: cid } }); }} />
          )}
          {!classrooms?.length ? (
            <div className="glass rounded-2xl p-12 text-center text-muted-foreground">No classrooms yet.</div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {classrooms.map((c: any) => (
                <Link key={c.id} to="/class/$id" params={{ id: c.id }} className="glass rounded-2xl p-5 hover:shadow-lg transition-all group">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-xs bg-muted px-2 py-1 rounded">{c.join_code}</span>
                    {c.house && <span className="text-xs inline-flex items-center gap-1 text-primary"><Trophy className="h-3 w-3" />{c.house}</span>}
                  </div>
                  <h3 className="font-semibold group-hover:text-primary transition-colors">{c.name}</h3>
                  <p className="text-sm text-muted-foreground">{[c.subject, c.section && `Section ${c.section}`].filter(Boolean).join(" · ")}</p>
                </Link>
              ))}
            </div>
          )}
        </TabsContent>

        {/* PEOPLE */}
        <TabsContent value="people" className="mt-6">
          <div className="glass rounded-2xl divide-y">
            {(members ?? []).map((m: any) => {
              const p = profileOf(m.user_id);
              return (
                <div key={m.id} className="flex items-center justify-between p-4 gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-full bg-primary/10 text-primary grid place-items-center font-semibold">
                      {(p?.display_name ?? "?").charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="font-medium truncate">{p?.display_name ?? "Member"}</div>
                      <div className="text-xs text-muted-foreground capitalize">{m.role}{m.approved ? "" : " · pending"}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">{p?.xp ?? 0} XP</span>
                    {isAdmin && (
                      <>
                        <select value={m.role} className="rounded-md border bg-background px-2 py-1 text-xs"
                          onChange={async (e) => {
                            const { error } = await sb.from("school_members").update({ role: e.target.value }).eq("id", m.id);
                            if (error) return toast.error(error.message);
                            qc.invalidateQueries({ queryKey: ["school-members", id] });
                          }}>
                          {["admin", "teacher", "student", "parent"].map((r) => <option key={r} value={r}>{r}</option>)}
                        </select>
                        {!m.approved && (
                          <button title="Approve" onClick={async () => {
                            await sb.from("school_members").update({ approved: true }).eq("id", m.id);
                            qc.invalidateQueries({ queryKey: ["school-members", id] });
                          }} className="text-primary p-1"><Check className="h-4 w-4" /></button>
                        )}
                        {m.user_id !== school.owner_id && (
                          <button title="Remove" onClick={async () => {
                            if (!confirm("Remove this member?")) return;
                            await sb.from("school_members").delete().eq("id", m.id);
                            qc.invalidateQueries({ queryKey: ["school-members", id] });
                          }} className="text-muted-foreground hover:text-destructive p-1"><X className="h-4 w-4" /></button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </TabsContent>

        {/* ANNOUNCEMENTS */}
        <TabsContent value="news" className="mt-6 space-y-4">
          {isStaff && userId && (
            <AnnouncementForm onSubmit={async (title, body) => {
              const { error } = await sb.from("announcements").insert({ school_id: id, author_id: userId, title, body });
              if (error) { toast.error(error.message); return; }
              await notify((members ?? []).map((m: any) => m.user_id).filter((u: string) => u !== userId), title, body);
              toast.success("Announcement posted");
              qc.invalidateQueries({ queryKey: ["school-announcements", id] });
            }} />
          )}
          {!announcements?.length ? (
            <div className="glass rounded-2xl p-12 text-center text-muted-foreground">Nothing announced yet.</div>
          ) : announcements.map((a: any) => (
            <div key={a.id} className="glass rounded-2xl p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold">{a.title}</h3>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap mt-1">{a.body}</p>
                </div>
                {(isAdmin || a.author_id === userId) && (
                  <button onClick={async () => {
                    await sb.from("announcements").delete().eq("id", a.id);
                    qc.invalidateQueries({ queryKey: ["school-announcements", id] });
                  }} className="text-muted-foreground hover:text-destructive p-1"><Trash2 className="h-4 w-4" /></button>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-3">{new Date(a.created_at).toLocaleString()}</p>
            </div>
          ))}
        </TabsContent>

        {/* ANALYTICS */}
        <TabsContent value="analytics" className="mt-6">
          <SchoolAnalytics schoolId={id} classrooms={classrooms ?? []} members={members ?? []} profiles={profiles ?? []} />
        </TabsContent>
      </Tabs>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-muted/50 px-4 py-3">
      <div className="text-2xl font-bold text-primary">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

function AddGrade({ schoolId, board, existing, onDone }: {
  schoolId: string; board: string; existing: string[]; onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [grade, setGrade] = useState(9);
  const [stream, setStream] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function add() {
    if (existing.includes(`${grade}-${stream ?? ""}`)) return toast.error("That grade already exists");
    setBusy(true);
    try {
      await generateGradeCurriculum({ schoolId, board, grade, stream });
      toast.success(`${gradeLabel(grade, stream)} added with subjects & chapters`);
      setOpen(false);
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally { setBusy(false); }
  }

  if (!open) return <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1.5" />Add grade</Button>;

  return (
    <div className="glass rounded-2xl p-6 space-y-4">
      <h3 className="font-semibold">Add a grade</h3>
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {GRADES.map((g) => (
          <button key={g} onClick={() => { setGrade(g); if (!streamRequired(g)) setStream(null); }}
            className={`rounded-xl border py-2 text-sm ${grade === g ? "border-primary bg-primary/5 text-primary" : "hover:bg-muted/50"}`}>
            {g}
          </button>
        ))}
      </div>
      {streamRequired(grade) && (
        <div className="grid sm:grid-cols-2 gap-2">
          {STREAMS.map((s) => (
            <button key={s.code} onClick={() => setStream(s.code)}
              className={`text-left rounded-xl border p-3 text-sm ${stream === s.code ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}>
              {s.label}
            </button>
          ))}
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
        <Button onClick={add} disabled={busy || (streamRequired(grade) && !stream)}>
          {busy ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Generating…</> : "Add & generate"}
        </Button>
      </div>
    </div>
  );
}

function AddSubject({ schoolId, gradeId, count, existingNames, onDone }: { schoolId: string; gradeId: string; count: number; existingNames: string[]; onDone: () => void }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const validation = name.trim() ? validateSubjectName(name, existingNames) : null;
  async function add() {
    const invalid = validateSubjectName(name, existingNames);
    if (busy || invalid) { setError(invalid); return; }
    setBusy(true); setError(null);
    try {
      const { data: current, error: lookupError } = await sb.from("subjects").select("name").eq("grade_id", gradeId).eq("school_id", schoolId);
      if (lookupError) throw lookupError;
      const duplicate = validateSubjectName(name, (current ?? []).map((s: { name: string }) => s.name));
      if (duplicate) { setError(duplicate); return; }
      const { error: insertError } = await sb.from("subjects").insert({
        school_id: schoolId, grade_id: gradeId, name: name.trim(), emoji: "✨", is_custom: true, sort_order: count,
      });
      if (insertError) { setError(insertError.code === "23505" ? "A subject with this name already exists in this grade." : insertError.message); return; }
      setName(""); onDone(); toast.success("Subject added");
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't add the subject. Please try again."); }
    finally { setBusy(false); }
  }
  return (
    <div className="rounded-lg border border-dashed p-4">
      <p className="text-xs text-muted-foreground mb-2 inline-flex items-center gap-1"><Sparkles className="h-3 w-3" />Custom subject</p>
      <div className="flex gap-2">
        <Input aria-label="Custom subject name" aria-invalid={!!(validation || error)} placeholder="e.g. Robotics" value={name} onChange={(e) => { setName(e.target.value); setError(null); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void add(); } }} />
        <Button aria-label="Add custom subject" title="Add custom subject" size="icon" variant="outline" disabled={busy || !name.trim() || !!validation} onClick={add}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
        </Button>
      </div>
      {(validation || error) && <p role="alert" className="mt-2 text-xs text-destructive">{validation || error}</p>}
    </div>
  );
}

function CreateClassroom({ schoolId, userId, grades, subjects, onDone }: {
  schoolId: string; userId: string; grades: any[]; subjects: any[]; onDone: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [gradeId, setGradeId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [section, setSection] = useState("A");
  const [house, setHouse] = useState<string>("");
  const [busy, setBusy] = useState(false);

  const gradeSubjects = subjects.filter((s) => s.grade_id === gradeId);

  async function create() {
    const g = grades.find((x) => x.id === gradeId);
    const s = subjects.find((x) => x.id === subjectId);
    if (!g) return toast.error("Pick a grade");
    setBusy(true);
    try {
      const name = `${gradeLabel(g.grade_level, g.stream)}${section ? ` · ${section}` : ""}${s ? ` — ${s.name}` : ""}`;
      const { data, error } = await sb.from("classrooms").insert({
        owner_id: userId, school_id: schoolId, grade_id: gradeId, subject_id: subjectId || null,
        name, subject: s?.name ?? null, section: section || null, house: house || null,
        join_code: randomCode(),
      }).select().single();
      if (error) throw error;
      toast.success("Classroom created");
      setOpen(false);
      onDone(data.id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally { setBusy(false); }
  }

  if (!open) return <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1.5" />New classroom</Button>;

  return (
    <div className="glass rounded-2xl p-6 space-y-3">
      <h3 className="font-semibold">New classroom</h3>
      <div className="grid md:grid-cols-4 gap-3">
        <select className="rounded-md border bg-background px-3 py-2 text-sm" value={gradeId} onChange={(e) => { setGradeId(e.target.value); setSubjectId(""); }}>
          <option value="">Select grade</option>
          {grades.map((g) => <option key={g.id} value={g.id}>{gradeLabel(g.grade_level, g.stream)}</option>)}
        </select>
        <select className="rounded-md border bg-background px-3 py-2 text-sm" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
          <option value="">Subject (optional)</option>
          {gradeSubjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <Input placeholder="Section" value={section} onChange={(e) => setSection(e.target.value)} />
        <select className="rounded-md border bg-background px-3 py-2 text-sm" value={house} onChange={(e) => setHouse(e.target.value)}>
          <option value="">House (optional)</option>
          {HOUSES.map((h) => <option key={h} value={h}>{h}</option>)}
        </select>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
        <Button onClick={create} disabled={busy || !gradeId}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create"}</Button>
      </div>
    </div>
  );
}

function AnnouncementForm({ onSubmit }: { onSubmit: (title: string, body: string) => Promise<void> }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="glass rounded-2xl p-6 space-y-3">
      <h3 className="font-semibold">Post an announcement</h3>
      <Input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <Textarea placeholder="Message to the whole school" rows={3} value={body} onChange={(e) => setBody(e.target.value)} />
      <div className="flex justify-end">
        <Button disabled={busy || !title.trim() || !body.trim()} onClick={async () => {
          setBusy(true); await onSubmit(title.trim(), body.trim()); setBusy(false); setTitle(""); setBody("");
        }}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Post"}</Button>
      </div>
    </div>
  );
}

function SchoolAnalytics({ schoolId, classrooms, members, profiles }: {
  schoolId: string; classrooms: any[]; members: any[]; profiles: any[];
}) {
  const classIds = classrooms.map((c) => c.id);

  const { data } = useQuery({
    queryKey: ["school-analytics", schoolId, classIds.join(",")],
    enabled: classIds.length > 0,
    queryFn: async () => {
      const [att, hw, subs, cm] = await Promise.all([
        sb.from("attendance").select("status, classroom_id").in("classroom_id", classIds),
        sb.from("homework").select("id, classroom_id").in("classroom_id", classIds),
        sb.from("homework_submissions").select("id, marks, homework_id"),
        sb.from("classroom_members").select("user_id, house, class_xp, classroom_id").in("classroom_id", classIds),
      ]);
      return {
        attendance: att.data ?? [], homework: hw.data ?? [],
        submissions: subs.data ?? [], classMembers: cm.data ?? [],
      };
    },
  });

  const att = data?.attendance ?? [];
  const present = att.filter((a: any) => a.status === "present").length;
  const attRate = att.length ? Math.round((present / att.length) * 100) : 0;
  const hwCount = data?.homework.length ?? 0;
  const hwIds = new Set((data?.homework ?? []).map((h: any) => h.id));
  const subs = (data?.submissions ?? []).filter((s: any) => hwIds.has(s.homework_id));
  const graded = subs.filter((s: any) => s.marks != null);
  const avgMarks = graded.length ? Math.round(graded.reduce((a: number, s: any) => a + Number(s.marks), 0) / graded.length) : 0;

  const houses = HOUSES.map((h) => ({
    house: h,
    xp: (data?.classMembers ?? []).filter((m: any) => m.house === h).reduce((a: number, m: any) => a + (m.class_xp ?? 0), 0),
  })).sort((a, b) => b.xp - a.xp);
  const maxHouse = Math.max(1, ...houses.map((h) => h.xp));

  const topStudents = [...(profiles ?? [])].sort((a: any, b: any) => (b.xp ?? 0) - (a.xp ?? 0)).slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Classrooms" value={classrooms.length} />
        <Stat label="Attendance %" value={attRate} />
        <Stat label="Homework set" value={hwCount} />
        <Stat label="Avg marks" value={avgMarks} />
      </div>

      <div className="glass rounded-2xl p-6">
        <h3 className="font-semibold mb-4 inline-flex items-center gap-2"><Trophy className="h-4 w-4 text-primary" />House points</h3>
        <div className="space-y-3">
          {houses.map((h) => (
            <div key={h.house}>
              <div className="flex justify-between text-sm mb-1"><span>{h.house}</span><span className="text-muted-foreground">{h.xp} XP</span></div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${(h.xp / maxHouse) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="glass rounded-2xl p-6">
        <h3 className="font-semibold mb-4">Top learners</h3>
        <div className="divide-y">
          {topStudents.map((p: any, i: number) => (
            <div key={p.id} className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground w-5">{i + 1}</span>
                <span className="font-medium">{p.display_name ?? "Learner"}</span>
              </div>
              <span className="text-sm text-muted-foreground">{p.xp ?? 0} XP</span>
            </div>
          ))}
          {!topStudents.length && <p className="text-sm text-muted-foreground">No members yet.</p>}
        </div>
        <p className="text-xs text-muted-foreground mt-3">{members.length} members enrolled</p>
      </div>
    </div>
  );
}
