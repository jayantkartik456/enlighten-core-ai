import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "motion/react";
import { Baby, Loader2, Plus, Trophy, CalendarCheck, ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { sb, pct } from "@/lib/lms";

export const Route = createFileRoute("/_authenticated/parent")({
  component: ParentPortal,
  head: () => ({
    meta: [
      { title: "Parent Portal · EduNova LMS" },
      { name: "description", content: "Follow your child's attendance, homework, exam results and XP progress." },
      { property: "og:title", content: "Parent Portal · EduNova LMS" },
      { property: "og:description", content: "Link your child's account and track attendance, homework and results." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: ({ error }) => <div className="p-8 text-destructive">{error instanceof Error ? error.message : String(error)}</div>,
  notFoundComponent: () => <div className="p-8">Not found</div>,
});

function ParentPortal() {
  const qc = useQueryClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [childId, setChildId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null)); }, []);

  const { data: links, isLoading } = useQuery({
    queryKey: ["parent-links", userId],
    enabled: !!userId,
    queryFn: async () => (await sb.from("parent_links").select("*").eq("parent_id", userId!)).data ?? [],
  });

  const studentIds = (links ?? []).map((l: any) => l.student_id);

  const { data: kids } = useQuery({
    queryKey: ["parent-kids", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => (await supabase.from("profiles").select("id, display_name, xp, streak, coins").in("id", studentIds)).data ?? [],
  });

  const { data: stats } = useQuery({
    queryKey: ["parent-stats", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const [att, subs, res] = await Promise.all([
        sb.from("attendance").select("student_id, status").in("student_id", studentIds),
        sb.from("homework_submissions").select("student_id, marks").in("student_id", studentIds),
        sb.from("exam_results").select("student_id, marks, grade").in("student_id", studentIds),
      ]);
      return { att: att.data ?? [], subs: subs.data ?? [], res: res.data ?? [] };
    },
  });

  async function link() {
    if (!userId || !childId.trim()) return;
    setBusy(true);
    const { error } = await sb.from("parent_links").insert({ parent_id: userId, student_id: childId.trim(), status: "pending" });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Child linked");
    setChildId("");
    qc.invalidateQueries({ queryKey: ["parent-links", userId] });
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <motion.header initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-medium mb-3">
          <Baby className="h-3.5 w-3.5" /> Parent portal
        </div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">Your children's progress</h1>
        <p className="text-muted-foreground mt-1">Attendance, homework, exam results and daily learning streaks.</p>
      </motion.header>

      <div className="glass rounded-2xl p-6 mb-8 space-y-3">
        <h2 className="font-semibold">Link a child</h2>
        <p className="text-sm text-muted-foreground">Ask your child for their student ID (shown on their profile) and paste it here.</p>
        <div className="flex gap-2">
          <Input placeholder="Student ID (UUID)" value={childId} onChange={(e) => setChildId(e.target.value)} />
          <Button onClick={link} disabled={busy || !childId.trim()}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : !kids?.length ? (
        <div className="glass rounded-2xl p-12 text-center text-muted-foreground">No children linked yet.</div>
      ) : (
        <div className="space-y-5">
          {kids.map((k: any) => {
            const att = (stats?.att ?? []).filter((a: any) => a.student_id === k.id);
            const present = att.filter((a: any) => a.status === "present").length;
            const subs = (stats?.subs ?? []).filter((s: any) => s.student_id === k.id);
            const graded = subs.filter((s: any) => s.marks != null);
            const res = (stats?.res ?? []).filter((r: any) => r.student_id === k.id);
            const status = (links ?? []).find((l: any) => l.student_id === k.id)?.status;
            return (
              <div key={k.id} className="glass rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-semibold text-lg">{k.display_name ?? "Student"}</h3>
                    <p className="text-xs text-muted-foreground capitalize">{status ?? "linked"}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-sm text-primary">
                    <Trophy className="h-4 w-4" />{k.xp ?? 0} XP · {k.streak ?? 0}🔥
                  </span>
                </div>
                <div className="grid sm:grid-cols-3 gap-4">
                  <Metric icon={<CalendarCheck className="h-4 w-4" />} label="Attendance" value={`${pct(present, att.length)}%`} />
                  <Metric icon={<ClipboardList className="h-4 w-4" />} label="Homework done" value={`${subs.length}`} />
                  <Metric icon={<Trophy className="h-4 w-4" />} label="Exams graded" value={`${res.length}`} />
                </div>
                {!!graded.length && (
                  <p className="text-sm text-muted-foreground mt-4">
                    Average homework mark:{" "}
                    <strong>{Math.round(graded.reduce((a: number, s: any) => a + Number(s.marks), 0) / graded.length)}</strong>
                  </p>
                )}
                {!!res.length && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {res.map((r: any, i: number) => (
                      <span key={i} className="text-xs bg-muted rounded-full px-2.5 py-1">{r.marks} · {r.grade ?? "—"}</span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted/50 p-4">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">{icon}{label}</div>
      <div className="text-2xl font-bold text-primary mt-1">{value}</div>
    </div>
  );
}
