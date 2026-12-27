import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "motion/react";
import {
  Baby,
  Check,
  Clock,
  Loader2,
  Plus,
  Trophy,
  CalendarCheck,
  ClipboardList,
  Trash2,
  X,
} from "lucide-react";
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

function shortId(id: string) {
  return id ? `${id.slice(0, 8)}…` : "";
}

function ParentPortal() {
  const qc = useQueryClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [childId, setChildId] = useState("");
  const [busy, setBusy] = useState(false);
  const [acting, setActing] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const { data: links, isLoading } = useQuery({
    queryKey: ["parent-links", userId],
    enabled: !!userId,
    refetchInterval: (query) => {
      const rows = query.state.data as any[] | undefined;
      return rows?.some((l) => l.status === "pending") ? 5000 : false;
    },
    queryFn: async () => {
      const { data, error } = await sb.from("parent_links").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const outgoing = useMemo(
    () => (links ?? []).filter((l: any) => l.parent_id === userId),
    [links, userId],
  );
  const incoming = useMemo(
    () => (links ?? []).filter((l: any) => l.student_id === userId),
    [links, userId],
  );

  const approvedStudentIds = outgoing.filter((l: any) => l.status === "approved").map((l: any) => l.student_id);
  const studentIds = outgoing.map((l: any) => l.student_id);
  const parentIds = incoming.map((l: any) => l.parent_id);

  const { data: kids } = useQuery({
    queryKey: ["parent-kids", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () =>
      (await supabase.from("profiles").select("id, display_name, xp, streak, coins").in("id", studentIds)).data ?? [],
  });

  const { data: parents } = useQuery({
    queryKey: ["student-parents", parentIds.join(",")],
    enabled: parentIds.length > 0,
    queryFn: async () =>
      (await supabase.from("profiles").select("id, display_name").in("id", parentIds)).data ?? [],
  });

  const { data: stats } = useQuery({
    queryKey: ["parent-stats", approvedStudentIds.join(",")],
    enabled: approvedStudentIds.length > 0,
    queryFn: async () => {
      const [att, subs, res] = await Promise.all([
        sb.from("attendance").select("student_id, status").in("student_id", approvedStudentIds),
        sb.from("homework_submissions").select("student_id, marks").in("student_id", approvedStudentIds),
        sb.from("exam_results").select("student_id, marks, grade").in("student_id", approvedStudentIds),
      ]);
      return { att: att.data ?? [], subs: subs.data ?? [], res: res.data ?? [] };
    },
  });

  async function refresh() {
    await qc.invalidateQueries({ queryKey: ["parent-links", userId] });
  }

  async function link() {
    if (!userId || !childId.trim()) return;
    const studentId = childId.trim();
    if (!/^[0-9a-f-]{36}$/i.test(studentId)) {
      toast.error("Enter the full 36-character Student ID (UUID) shown on your child's profile.");
      return;
    }
    setBusy(true);
    const { error } = await sb.from("parent_links").insert({ parent_id: userId, student_id: studentId, status: "pending" });
    setBusy(false);
    if (error) {
      toast.error(error.code === "23505" ? "You already have a request for that student." : error.message);
      return;
    }
    toast.success("Request sent — ask your child to approve it in their Parent Portal.");
    setChildId("");
    refresh();
  }

  async function setStatus(linkId: string, status: "approved" | "rejected") {
    setActing(linkId);
    const { error } = await sb
      .from("parent_links")
      .update({ status })
      .eq("id", linkId)
      .eq("student_id", userId)
      .eq("status", "pending");
    setActing(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(status === "approved" ? "Parent request approved" : "Parent request rejected");
    refresh();
  }

  async function removeLink(linkId: string) {
    setActing(linkId);
    const { error } = await sb.from("parent_links").delete().eq("id", linkId);
    setActing(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Link removed");
    refresh();
  }

  const pendingRequests = incoming.filter((l: any) => l.status === "pending");
  const kidsById = new Map((kids ?? []).map((k: any) => [k.id, k]));
  const parentsById = new Map((parents ?? []).map((p: any) => [p.id, p]));

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <motion.header initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-medium mb-3">
          <Baby className="h-3.5 w-3.5" /> Parent portal
        </div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">Your children's progress</h1>
        <p className="text-muted-foreground mt-1">Attendance, homework, exam results and daily learning streaks.</p>
      </motion.header>

      {pendingRequests.length > 0 && (
        <section className="glass rounded-2xl p-6 mb-8 space-y-4 border border-primary/30">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-primary" />
            <h2 className="font-semibold">Parent link requests</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            A parent wants to follow your learning progress. Approve only if you know them.
          </p>
          <ul className="space-y-2">
            {pendingRequests.map((l: any) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/50 px-4 py-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium">
                    {parentsById.get(l.parent_id)?.display_name || `Parent ${shortId(l.parent_id)}`}
                  </div>
                  <div className="text-xs text-muted-foreground">Requests to link to your account</div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => setStatus(l.id, "approved")} disabled={acting === l.id}>
                    {acting === l.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                    Approve
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setStatus(l.id, "rejected")} disabled={acting === l.id}>
                    <X className="h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="glass rounded-2xl p-6 mb-8 space-y-3">
        <h2 className="font-semibold">Link a child</h2>
        <p className="text-sm text-muted-foreground">
          Ask your child for their Student ID (UUID, shown on their profile or Settings) and paste it here. They will get a
          notification to approve the request in their Parent Portal.
        </p>
        <div className="flex gap-2">
          <Input placeholder="Student ID (UUID)" value={childId} onChange={(e) => setChildId(e.target.value)} />
          <Button onClick={link} disabled={busy || !childId.trim()}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {incoming.filter((l: any) => l.status !== "pending").length > 0 && (
        <section className="glass rounded-2xl p-6 mb-8 space-y-3">
          <h2 className="font-semibold">Parents linked to you</h2>
          <ul className="space-y-2">
            {incoming
              .filter((l: any) => l.status !== "pending")
              .map((l: any) => (
                <li key={l.id} className="flex items-center justify-between gap-3 rounded-xl bg-muted/50 px-4 py-3">
                  <div>
                    <div className="text-sm font-medium">
                      {parentsById.get(l.parent_id)?.display_name || `Parent ${shortId(l.parent_id)}`}
                    </div>
                    <div className="text-xs text-muted-foreground capitalize">{l.status}</div>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => removeLink(l.id)} disabled={acting === l.id}>
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </Button>
                </li>
              ))}
          </ul>
        </section>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : outgoing.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center text-muted-foreground">No children linked yet.</div>
      ) : (
        <div className="space-y-5">
          {outgoing.map((l: any) => {
            const k: any = kidsById.get(l.student_id);
            const approved = l.status === "approved" && !!k;
            const att = (stats?.att ?? []).filter((a: any) => a.student_id === l.student_id);
            const present = att.filter((a: any) => a.status === "present").length;
            const subs = (stats?.subs ?? []).filter((s: any) => s.student_id === l.student_id);
            const graded = subs.filter((s: any) => s.marks != null);
            const res = (stats?.res ?? []).filter((r: any) => r.student_id === l.student_id);
            return (
              <div key={l.id} className="glass rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4 gap-3">
                  <div>
                    <h3 className="font-semibold text-lg">
                      {approved ? k.display_name ?? "Student" : `Student ${shortId(l.student_id)}`}
                    </h3>
                    <p className="text-xs text-muted-foreground capitalize">
                      {l.status === "approved" && !k ? "approved" : l.status}
                      {l.status === "pending" ? " — waiting for student approval" : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {approved ? (
                      <span className="inline-flex items-center gap-1.5 text-sm text-primary">
                        <Trophy className="h-4 w-4" />{k.xp ?? 0} XP · {k.streak ?? 0}🔥
                      </span>
                    ) : null}
                    <Button size="sm" variant="ghost" onClick={() => removeLink(l.id)} disabled={acting === l.id}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                {approved ? (
                  <>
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
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {l.status === "pending"
                      ? "Waiting for your child to approve this request in their Parent Portal."
                      : "This link request was not approved. You can remove it and send a new request."}
                  </p>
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
