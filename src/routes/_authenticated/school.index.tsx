import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "motion/react";
import { GraduationCap, Plus, Users, LogIn, Loader2, ArrowRight, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/school/")({
  component: SchoolPage,
  head: () => ({
    meta: [
      { title: "School Mode · EduNova AI" },
      { name: "description", content: "Create classrooms, invite students, and assign courses & quizzes in EduNova School Mode." },
      { property: "og:title", content: "School Mode · EduNova AI" },
      { property: "og:description", content: "Teach and learn together. Manage classes, assignments, and progress." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  errorComponent: ({ error }) => <div className="p-8 text-destructive">{error.message}</div>,
  notFoundComponent: () => <div className="p-8">Not found</div>,
});

type Classroom = {
  id: string;
  name: string;
  subject: string | null;
  description: string | null;
  join_code: string;
  owner_id: string;
  created_at: string;
};

function genCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

function SchoolPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [userId, setUserId] = useState<string | null>(null);
  const [mode, setMode] = useState<"none" | "create" | "join">("none");
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const { data: classes, isLoading } = useQuery({
    queryKey: ["my-classrooms", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data: memberships, error: mErr } = await (supabase as any)
        .from("classroom_members")
        .select("classroom_id")
        .eq("user_id", userId!);
      if (mErr) throw mErr;
      const ids = (memberships ?? []).map((m: any) => m.classroom_id);
      if (ids.length === 0) return [] as Classroom[];
      const { data, error } = await (supabase as any)
        .from("classrooms")
        .select("*")
        .in("id", ids)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Classroom[];
    },
  });

  async function handleCreate() {
    if (!userId || !name.trim()) return toast.error("Give the class a name");
    setBusy(true);
    try {
      const code = genCode();
      const { data, error } = await (supabase as any)
        .from("classrooms")
        .insert({
          owner_id: userId,
          name: name.trim(),
          subject: subject.trim() || null,
          description: description.trim() || null,
          join_code: code,
        })
        .select()
        .single();
      if (error) throw error;
      toast.success("Classroom created");
      qc.invalidateQueries({ queryKey: ["my-classrooms"] });
      navigate({ to: "/school/$id", params: { id: (data as Classroom).id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin() {
    if (!userId || !joinCode.trim()) return;
    setBusy(true);
    try {
      const code = joinCode.trim().toUpperCase();
      const { data: cls, error } = await (supabase as any)
        .from("classrooms")
        .select("id")
        .eq("join_code", code)
        .maybeSingle();
      if (error) throw error;
      if (!cls) {
        toast.error("Invalid code");
        return;
      }
      const { error: iErr } = await (supabase as any)
        .from("classroom_members")
        .insert({ classroom_id: (cls as any).id, user_id: userId, role: "student" });
      if (iErr && !iErr.message?.includes("duplicate")) throw iErr;
      toast.success("Joined class");
      qc.invalidateQueries({ queryKey: ["my-classrooms"] });
      navigate({ to: "/school/$id", params: { id: (cls as any).id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <motion.header
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
      >
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-medium mb-3">
            <GraduationCap className="h-3.5 w-3.5" /> School Mode
          </div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight">Your Classrooms</h1>
          <p className="text-muted-foreground mt-1">Teach a class or join one with a code.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setMode(mode === "join" ? "none" : "join")}>
            <LogIn className="h-4 w-4 mr-2" /> Join with code
          </Button>
          <Button onClick={() => setMode(mode === "create" ? "none" : "create")}>
            <Plus className="h-4 w-4 mr-2" /> Create classroom
          </Button>
        </div>
      </motion.header>

      {mode === "create" && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="glass rounded-2xl p-6 mb-8 space-y-4"
        >
          <h2 className="font-semibold text-lg">New Classroom</h2>
          <div className="grid md:grid-cols-2 gap-3">
            <Input placeholder="Class name (e.g. AP Biology - Period 3)" value={name} onChange={(e) => setName(e.target.value)} />
            <Input placeholder="Subject (Biology, Math, CS...)" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <Textarea placeholder="Short description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setMode("none")}>Cancel</Button>
            <Button onClick={handleCreate} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create"}
            </Button>
          </div>
        </motion.div>
      )}

      {mode === "join" && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="glass rounded-2xl p-6 mb-8 space-y-4"
        >
          <h2 className="font-semibold text-lg">Join a Classroom</h2>
          <Input
            placeholder="Enter 6-character code"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            maxLength={6}
            className="font-mono text-lg tracking-widest text-center uppercase"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setMode("none")}>Cancel</Button>
            <Button onClick={handleJoin} disabled={busy || joinCode.length < 4}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Join"}
            </Button>
          </div>
        </motion.div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : !classes || classes.length === 0 ? (
        <div className="glass rounded-2xl p-16 text-center">
          <GraduationCap className="h-12 w-12 mx-auto text-primary mb-4" />
          <h3 className="text-xl font-semibold mb-2">No classrooms yet</h3>
          <p className="text-muted-foreground mb-6">Create one as a teacher, or join with a code your teacher shared.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {classes.map((c) => (
            <Link
              key={c.id}
              to="/school/$id"
              params={{ id: c.id }}
              className="glass rounded-2xl p-6 hover:shadow-lg transition-all group"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="rounded-xl bg-primary/10 text-primary p-2.5">
                  <BookOpen className="h-5 w-5" />
                </div>
                <span className="font-mono text-xs bg-muted px-2 py-1 rounded">{c.join_code}</span>
              </div>
              <h3 className="font-semibold text-lg leading-tight mb-1 group-hover:text-primary transition-colors">{c.name}</h3>
              {c.subject && <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">{c.subject}</p>}
              {c.description && <p className="text-sm text-muted-foreground line-clamp-2">{c.description}</p>}
              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Users className="h-3.5 w-3.5" /> Class
                </span>
                <ArrowRight className="h-4 w-4 text-primary group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
