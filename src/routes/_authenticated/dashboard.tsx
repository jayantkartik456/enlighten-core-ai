import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "motion/react";
import { Flame, Zap, Coins, BookOpen, Sparkles, ArrowRight, Trophy } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — EduNova AI" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const [userId, setUserId] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string>("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUserId(data.user?.id ?? null);
      setDisplayName(
        (data.user?.user_metadata?.full_name as string) ||
        (data.user?.email as string)?.split("@")[0] || "Learner"
      );
    });
  }, []);

  const { data: profile } = useQuery({
    queryKey: ["profile", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").eq("id", userId!).maybeSingle();
      return data;
    },
  });

  const { data: enrollments } = useQuery({
    queryKey: ["enrollments", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data } = await supabase
        .from("enrollments")
        .select("*, courses(*)")
        .eq("user_id", userId!)
        .order("enrolled_at", { ascending: false });
      return data ?? [];
    },
  });

  const { data: featured } = useQuery({
    queryKey: ["featured-courses"],
    queryFn: async () => {
      const { data } = await supabase.from("courses").select("*").eq("is_featured", true).order("sort_order");
      return data ?? [];
    },
  });

  const stats = [
    { icon: Zap,    label: "XP",     value: profile?.xp ?? 0,     color: "from-nova to-magenta" },
    { icon: Coins,  label: "Coins",  value: profile?.coins ?? 100,color: "from-yellow-400 to-orange-500" },
    { icon: Flame,  label: "Streak", value: `${profile?.streak ?? 0}d`, color: "from-orange-500 to-red-500" },
    { icon: Trophy, label: "Level",  value: Math.floor((profile?.xp ?? 0) / 100) + 1, color: "from-cyber to-nova" },
  ];

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-strong rounded-3xl p-8 shadow-elevated">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div>
            <div className="text-sm text-muted-foreground">Welcome back,</div>
            <h1 className="font-display text-3xl font-bold md:text-4xl">
              Hey <span className="text-gradient-nova">{displayName}</span> 👋
            </h1>
            <p className="mt-2 text-muted-foreground">Ready to level up today?</p>
          </div>
          <Link
            to="/ai-tutor"
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-nova px-6 py-3 text-sm font-semibold text-nova-foreground glow-nova transition hover:scale-105"
          >
            <Sparkles className="h-4 w-4" /> Ask the AI Tutor
          </Link>
        </div>
      </motion.div>

      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
            className="glass rounded-2xl p-5 shadow-card">
            <div className={`bg-gradient-to-br ${s.color} inline-flex h-10 w-10 items-center justify-center rounded-xl`}>
              <s.icon className="h-5 w-5 text-white" />
            </div>
            <div className="mt-3 font-display text-2xl font-bold">{s.value}</div>
            <div className="text-xs text-muted-foreground">{s.label}</div>
          </motion.div>
        ))}
      </div>

      {enrollments && enrollments.length > 0 && (
        <section className="mt-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold">Continue learning</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {enrollments.map((e) => (
              <Link key={e.id} to="/courses/$slug" params={{ slug: e.courses.slug }}
                className="glass shadow-card group rounded-2xl p-5 transition hover:-translate-y-1">
                <div className="flex items-center gap-3">
                  <div className="text-3xl">{e.courses.emoji}</div>
                  <div>
                    <div className="font-semibold">{e.courses.title}</div>
                    <div className="text-xs text-muted-foreground">{e.courses.category}</div>
                  </div>
                </div>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-secondary">
                  <div className="h-full bg-gradient-nova transition-all" style={{ width: `${e.progress_percent}%` }} />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                  <span>{e.progress_percent}% complete</span>
                  <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">Featured courses</h2>
          <Link to="/courses" className="text-sm font-medium text-nova hover:underline">Browse all →</Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {featured?.map((c) => (
            <Link key={c.id} to="/courses/$slug" params={{ slug: c.slug }}
              className="glass shadow-card group relative overflow-hidden rounded-2xl p-6 transition hover:-translate-y-1">
              <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-30 blur-2xl"
                style={{ background: c.color ?? "var(--nova)" }} />
              <div className="relative">
                <div className="text-4xl">{c.emoji}</div>
                <h3 className="mt-3 font-display text-lg font-semibold">{c.title}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{c.description}</p>
                <div className="mt-4 flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="rounded-md bg-secondary px-2 py-0.5">{c.level}</span>
                  <span className="flex items-center gap-1"><BookOpen className="h-3 w-3" /> {c.duration_hours}h</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
