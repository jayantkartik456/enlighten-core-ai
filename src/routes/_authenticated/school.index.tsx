import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "motion/react";
import {
  GraduationCap, Plus, LogIn, Loader2, ArrowRight, ArrowLeft, School as SchoolIcon,
  Upload, Users, Check, Building2, Sparkles, Baby,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { BOARDS, GRADES, STREAMS, gradeLabel, streamRequired, subjectsFor } from "@/lib/curriculum";
import { generateGradeCurriculum, sb } from "@/lib/lms";

export const Route = createFileRoute("/_authenticated/school/")({
  component: SchoolHome,
  head: () => ({
    meta: [
      { title: "School Mode · EduNova LMS" },
      { name: "description", content: "Create a school, auto-generate board curriculum, manage classrooms, attendance, homework, exams and analytics." },
      { property: "og:title", content: "School Mode · EduNova LMS" },
      { property: "og:description", content: "A complete learning management system: schools, grades, subjects, chapters, classrooms and parent portal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  errorComponent: ({ error }) => <div className="p-8 text-destructive">{error instanceof Error ? error.message : String(error)}</div>,
  notFoundComponent: () => <div className="p-8">Not found</div>,
});

type School = {
  id: string; name: string; board: string; academic_year: string;
  country: string | null; state: string | null; city: string | null;
  motto: string | null; logo_url: string | null; owner_id: string;
};

function SchoolHome() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [userId, setUserId] = useState<string | null>(null);
  const [mode, setMode] = useState<"none" | "create" | "join">("none");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const { data: schools, isLoading } = useQuery({
    queryKey: ["my-schools", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data: mem, error: mErr } = await sb
        .from("school_members").select("school_id, role").eq("user_id", userId!);
      if (mErr) throw mErr;
      const ids = (mem ?? []).map((m: any) => m.school_id);
      if (!ids.length) return [] as Array<School & { role: string }>;
      const { data, error } = await sb
        .from("schools").select("*").in("id", ids).order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((s: School) => ({
        ...s,
        role: (mem ?? []).find((m: any) => m.school_id === s.id)?.role ?? "student",
      }));
    },
  });

  const { data: classes } = useQuery({
    queryKey: ["my-classrooms", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data: mem } = await sb.from("classroom_members").select("classroom_id").eq("user_id", userId!);
      const ids = (mem ?? []).map((m: any) => m.classroom_id);
      if (!ids.length) return [];
      const { data } = await sb.from("classrooms").select("*").in("id", ids).order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <motion.header
        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
        className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
      >
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-medium mb-3">
            <GraduationCap className="h-3.5 w-3.5" /> School Mode · LMS
          </div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight">Your Schools</h1>
          <p className="text-muted-foreground mt-1">
            Create a school, auto-generate the board curriculum, then run classrooms end to end.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link to="/parent"><Baby className="h-4 w-4 mr-2" /> Parent portal</Link>
          </Button>
          <Button variant="outline" onClick={() => setMode(mode === "join" ? "none" : "join")}>
            <LogIn className="h-4 w-4 mr-2" /> Join with code
          </Button>
          <Button onClick={() => setMode(mode === "create" ? "none" : "create")}>
            <Plus className="h-4 w-4 mr-2" /> Create school
          </Button>
        </div>
      </motion.header>

      {mode === "create" && userId && (
        <CreateSchoolWizard
          userId={userId}
          onDone={(id) => {
            setMode("none");
            qc.invalidateQueries({ queryKey: ["my-schools"] });
            navigate({ to: "/school/$id", params: { id } });
          }}
          onCancel={() => setMode("none")}
        />
      )}

      {mode === "join" && userId && (
        <JoinPanel
          userId={userId}
          onJoined={(classroomId) => {
            setMode("none");
            qc.invalidateQueries({ queryKey: ["my-schools"] });
            qc.invalidateQueries({ queryKey: ["my-classrooms"] });
            navigate({ to: "/class/$id", params: { id: classroomId } });
          }}
          onCancel={() => setMode("none")}
        />
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : !schools?.length ? (
        <div className="glass rounded-3xl p-14 text-center">
          <SchoolIcon className="h-12 w-12 mx-auto text-primary mb-4" />
          <h3 className="text-xl font-semibold mb-2">No school yet</h3>
          <p className="text-muted-foreground mb-6 max-w-md mx-auto">
            Set up your school in under a minute — pick a board and grade and EduNova generates every
            subject and chapter for you.
          </p>
          <Button onClick={() => setMode("create")}><Plus className="h-4 w-4 mr-2" />Create your school</Button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {schools.map((s: School & { role: string }) => (
            <Link
              key={s.id} to="/school/$id" params={{ id: s.id }}
              className="glass rounded-2xl p-6 hover:shadow-lg transition-all group"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="rounded-xl bg-primary/10 text-primary p-2.5"><Building2 className="h-5 w-5" /></div>
                <span className="text-xs bg-muted px-2 py-1 rounded-full capitalize">{s.role}</span>
              </div>
              <h3 className="font-semibold text-lg leading-tight group-hover:text-primary transition-colors">{s.name}</h3>
              <p className="text-xs uppercase tracking-wider text-muted-foreground mt-1">
                {s.board} · {s.academic_year}
              </p>
              {(s.city || s.state) && (
                <p className="text-sm text-muted-foreground mt-2">{[s.city, s.state, s.country].filter(Boolean).join(", ")}</p>
              )}
              {s.motto && <p className="text-sm italic text-muted-foreground/80 mt-3">“{s.motto}”</p>}
              <div className="mt-4 flex items-center justify-end">
                <ArrowRight className="h-4 w-4 text-primary group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      )}

      {!!classes?.length && (
        <section className="mt-12">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" /> My classrooms
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {classes.map((c: any) => (
              <Link
                key={c.id} to="/class/$id" params={{ id: c.id }}
                className="glass rounded-2xl p-5 hover:shadow-lg transition-all group"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono bg-muted px-2 py-1 rounded">{c.join_code}</span>
                  {c.section && <span className="text-xs text-muted-foreground">Sec {c.section}</span>}
                </div>
                <h3 className="font-semibold group-hover:text-primary transition-colors">{c.name}</h3>
                {c.subject && <p className="text-sm text-muted-foreground">{c.subject}</p>}
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

function JoinPanel({ userId, onJoined, onCancel }: { userId: string; onJoined: (id: string) => void; onCancel: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function join() {
    setBusy(true);
    try {
      const { data: classrooms, error } = await sb.rpc("lookup_classroom_by_join_code", {
        _join_code: code.trim().toUpperCase(),
      });
      if (error) throw error;
      const cls = classrooms?.[0] ?? null;
      if (!cls) return toast.error("Invalid code");
      if (cls.school_id) {
        // Self-join as an unapproved student; school admins approve later.
        const { error: schoolErr } = await sb
          .from("school_members")
          .insert({ school_id: cls.school_id, user_id: userId, role: "student", approved: false });
        const duplicateSchool =
          schoolErr &&
          (schoolErr.code === "23505" || `${schoolErr.message ?? ""}`.toLowerCase().includes("duplicate"));
        if (schoolErr && !duplicateSchool) throw schoolErr;
      }
      const { error: iErr } = await sb
        .from("classroom_members").insert({ classroom_id: cls.id, user_id: userId, role: "student", approved: false });
      const duplicateClass =
        iErr && (iErr.code === "23505" || `${iErr.message ?? ""}`.toLowerCase().includes("duplicate"));
      if (iErr && !duplicateClass) throw iErr;
      toast.success("Request sent — you're in, pending teacher approval");
      onJoined(cls.id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to join");
    } finally { setBusy(false); }
  }

  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-2xl p-6 mb-8 space-y-4">
      <h2 className="font-semibold text-lg">Join a classroom</h2>
      <Input
        placeholder="Enter 6-character class code" value={code} maxLength={6}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        className="font-mono text-lg tracking-widest text-center uppercase"
      />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button onClick={join} disabled={busy || code.length < 4}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Join"}
        </Button>
      </div>
    </motion.div>
  );
}

function CreateSchoolWizard({ userId, onDone, onCancel }: { userId: string; onDone: (id: string) => void; onCancel: () => void }) {
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: "", country: "India", state: "", city: "", board: "CBSE",
    academic_year: "2026-27", motto: "", logo_url: "",
  });
  const [grade, setGrade] = useState(8);
  const [stream, setStream] = useState<string | null>(null);
  const [enabled, setEnabled] = useState<string[]>([]);
  const [customSubject, setCustomSubject] = useState("");
  const [extras, setExtras] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const seeds = subjectsFor(form.board, grade, stream);

  useEffect(() => {
    setEnabled(seeds.filter((s) => !s.optional).map((s) => s.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.board, grade, stream]);

  async function uploadLogo(file: File) {
    const path = `${userId}/logos/${Date.now()}-${file.name}`;
    const { error } = await supabase.storage.from("school").upload(path, file);
    if (error) return toast.error(error.message);
    const { data } = await supabase.storage.from("school").createSignedUrl(path, 60 * 60 * 24 * 365);
    setForm((f) => ({ ...f, logo_url: data?.signedUrl ?? "" }));
    toast.success("Logo uploaded");
  }

  async function create() {
    if (!form.name.trim()) return toast.error("School name required");
    setBusy(true);
    try {
      const { data: school, error } = await sb
        .from("schools").insert({
          owner_id: userId,
          name: form.name.trim(),
          country: form.country.trim() || null,
          state: form.state.trim() || null,
          city: form.city.trim() || null,
          board: form.board,
          academic_year: form.academic_year,
          motto: form.motto.trim() || null,
          logo_url: form.logo_url || null,
        }).select().single();
      if (error) throw error;

      await generateGradeCurriculum({
        schoolId: school.id, board: form.board, grade, stream, enabled, extra: extras,
      });
      toast.success("School created with full curriculum");
      onDone(school.id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally { setBusy(false); }
  }

  const steps = ["School", "Grade", streamRequired(grade) ? "Stream" : "", "Subjects"].filter(Boolean);
  const stepIndex = step;

  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-3xl p-6 md:p-8 mb-8">
      <div className="flex items-center gap-2 mb-6 flex-wrap">
        {steps.map((s, i) => (
          <div key={s} className={`flex items-center gap-2 text-sm ${i === stepIndex ? "text-primary font-semibold" : "text-muted-foreground"}`}>
            <span className={`h-6 w-6 rounded-full grid place-items-center text-xs ${i < stepIndex ? "bg-primary text-primary-foreground" : i === stepIndex ? "bg-primary/15 text-primary" : "bg-muted"}`}>
              {i < stepIndex ? <Check className="h-3 w-3" /> : i + 1}
            </span>
            {s}
            {i < steps.length - 1 && <span className="w-6 h-px bg-border" />}
          </div>
        ))}
      </div>

      {step === 0 && (
        <div className="space-y-4">
          <div className="grid md:grid-cols-2 gap-3">
            <Input placeholder="School name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input placeholder="Academic year (2026-27)" value={form.academic_year} onChange={(e) => setForm({ ...form, academic_year: e.target.value })} />
            <Input placeholder="Country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
            <Input placeholder="State / Province" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
            <Input placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            <div className="flex items-center gap-2">
              <input ref={fileRef} type="file" accept="image/*" className="hidden"
                onChange={(e) => e.target.files?.[0] && uploadLogo(e.target.files[0])} />
              <Button type="button" variant="outline" className="w-full" onClick={() => fileRef.current?.click()}>
                <Upload className="h-4 w-4 mr-2" />{form.logo_url ? "Logo added" : "Upload school logo"}
              </Button>
            </div>
          </div>
          <Textarea placeholder="School motto (optional)" rows={2} value={form.motto} onChange={(e) => setForm({ ...form, motto: e.target.value })} />
          <div>
            <p className="text-sm font-medium mb-2">Education board</p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {BOARDS.map((b) => (
                <button key={b.code} type="button" onClick={() => setForm({ ...form, board: b.code })}
                  className={`text-left rounded-xl border p-3 transition-colors ${form.board === b.code ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}>
                  <div className="font-medium text-sm">{b.label}</div>
                  <div className="text-xs text-muted-foreground">{b.detail}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {step === 1 && (
        <div>
          <p className="text-sm font-medium mb-3">Select the first grade to set up ({form.board})</p>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
            {GRADES.map((g) => (
              <button key={g} type="button" onClick={() => { setGrade(g); if (!streamRequired(g)) setStream(null); }}
                className={`rounded-xl border py-3 text-sm font-medium transition-colors ${grade === g ? "border-primary bg-primary/5 text-primary" : "hover:bg-muted/50"}`}>
                Grade {g}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-3">You can add more grades any time from the school page.</p>
        </div>
      )}

      {step === 2 && streamRequired(grade) && (
        <div>
          <p className="text-sm font-medium mb-3">Choose stream for Grade {grade}</p>
          <div className="grid sm:grid-cols-2 gap-2">
            {STREAMS.map((s) => (
              <button key={s.code} type="button" onClick={() => setStream(s.code)}
                className={`text-left rounded-xl border p-3 transition-colors ${stream === s.code ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}>
                <div className="font-medium text-sm">{s.label}</div>
                <div className="text-xs text-muted-foreground">{s.detail}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === steps.length - 1 && (
        <div className="space-y-4">
          <div>
            <p className="text-sm font-medium mb-1">Subjects for {gradeLabel(grade, stream)}</p>
            <p className="text-xs text-muted-foreground mb-3">
              Toggle subjects on or off. Every enabled subject gets its full chapter list generated automatically.
            </p>
            <div className="grid sm:grid-cols-2 gap-2">
              {seeds.map((s) => {
                const on = enabled.includes(s.name);
                return (
                  <div key={s.name} className="flex items-center justify-between rounded-xl border p-3">
                    <div className="flex items-center gap-2">
                      <span>{s.emoji}</span>
                      <span className="text-sm font-medium">{s.name}</span>
                      {s.optional && <span className="text-[10px] text-muted-foreground">optional</span>}
                    </div>
                    <Switch checked={on} onCheckedChange={(v) => setEnabled((prev) => v ? [...prev, s.name] : prev.filter((n) => n !== s.name))} />
                  </div>
                );
              })}
            </div>
          </div>
          <div>
            <p className="text-sm font-medium mb-2">Custom subjects</p>
            <div className="flex gap-2">
              <Input placeholder="e.g. Robotics" value={customSubject} onChange={(e) => setCustomSubject(e.target.value)} />
              <Button type="button" variant="outline" onClick={() => {
                if (!customSubject.trim()) return;
                setExtras((p) => [...p, customSubject.trim()]);
                setCustomSubject("");
              }}><Plus className="h-4 w-4" /></Button>
            </div>
            {!!extras.length && (
              <div className="flex flex-wrap gap-2 mt-2">
                {extras.map((x) => (
                  <button key={x} onClick={() => setExtras((p) => p.filter((n) => n !== x))}
                    className="text-xs bg-primary/10 text-primary rounded-full px-3 py-1">
                    {x} ✕
                  </button>
                ))}
              </div>
            )}
            <p className="text-xs text-muted-foreground mt-2 inline-flex items-center gap-1">
              <Sparkles className="h-3 w-3" /> Custom subjects can be filled with an AI-generated syllabus from the school page.
            </p>
          </div>
        </div>
      )}

      <div className="flex justify-between mt-6">
        <Button variant="ghost" onClick={() => (step === 0 ? onCancel() : setStep(step - 1))}>
          <ArrowLeft className="h-4 w-4 mr-1.5" />{step === 0 ? "Cancel" : "Back"}
        </Button>
        {step < steps.length - 1 ? (
          <Button onClick={() => setStep(step + 1)} disabled={step === 0 && !form.name.trim()}>
            Next <ArrowRight className="h-4 w-4 ml-1.5" />
          </Button>
        ) : (
          <Button onClick={create} disabled={busy || enabled.length + extras.length === 0}>
            {busy ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Generating curriculum…</> : "Create school"}
          </Button>
        )}
      </div>
    </motion.div>
  );
}
