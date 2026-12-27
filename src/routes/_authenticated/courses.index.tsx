import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Search, BookOpen } from "lucide-react";

export const Route = createFileRoute("/_authenticated/courses/")({
  head: () => ({
    meta: [
      { property: "og:title", content: "Courses — EduNova AI" },
      { property: "og:description", content: "Browse courses across coding, AI, math and sciences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Courses — EduNova AI" },
      { name: "description", content: "Browse all EduNova AI courses across coding, AI, math and sciences." },
    ],
  }),
  component: CoursesPage,
});

function CoursesPage() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("All");

  const { data: courses } = useQuery({
    queryKey: ["courses"],
    queryFn: async () => {
      const { data } = await supabase.from("courses").select("*").is("deleted_at", null).order("sort_order");
      return data ?? [];
    },
  });

  const cats = ["All", ...Array.from(new Set(courses?.map((c) => c.category) ?? []))];
  const filtered = courses?.filter((c) => {
    const matchQ = c.title.toLowerCase().includes(q.toLowerCase()) || c.description.toLowerCase().includes(q.toLowerCase());
    const matchC = cat === "All" || c.category === cat;
    return matchQ && matchC;
  });

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="glass-strong rounded-3xl p-8 shadow-elevated">
        <h1 className="font-display text-3xl font-bold md:text-4xl">
          All <span className="text-gradient-nova">courses</span>
        </h1>
        <p className="mt-2 text-muted-foreground">Everything you need to master — one place.</p>

        <div className="mt-6 flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              placeholder="Search courses…" value={q} onChange={(e) => setQ(e.target.value)}
              className="w-full rounded-xl border border-border bg-input px-4 py-3 pl-10 text-sm outline-none focus:border-nova"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {cats.map((c) => (
              <button key={c} onClick={() => setCat(c)}
                className={`rounded-xl border px-3 py-2 text-sm transition ${
                  cat === c ? "border-nova bg-nova/20 text-foreground" : "border-border bg-secondary text-muted-foreground hover:text-foreground"
                }`}>
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filtered?.map((c) => (
          <Link key={c.id} to="/courses/$slug" params={{ slug: c.slug }}
            className="glass shadow-card group relative overflow-hidden rounded-2xl p-6 transition hover:-translate-y-1 hover:shadow-elevated">
            <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-30 blur-2xl transition group-hover:opacity-60"
              style={{ background: c.color ?? "var(--nova)" }} />
            <div className="relative">
              <div className="flex items-start justify-between">
                <div className="text-5xl">{c.emoji}</div>
                <span className="rounded-md bg-secondary/80 px-2 py-1 text-xs">{c.level}</span>
              </div>
              <h3 className="mt-4 font-display text-xl font-semibold">{c.title}</h3>
              <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{c.description}</p>
              <div className="mt-4 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="rounded-md bg-secondary px-2 py-0.5">{c.category}</span>
                <span className="flex items-center gap-1"><BookOpen className="h-3 w-3" /> {c.duration_hours}h</span>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {filtered?.length === 0 && (
        <div className="glass mt-10 rounded-2xl p-10 text-center text-muted-foreground">No courses match "{q}"</div>
      )}
    </main>
  );
}
