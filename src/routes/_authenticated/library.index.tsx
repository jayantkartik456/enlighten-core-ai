import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "motion/react";
import { Library as LibraryIcon, Search, Bookmark, BookmarkCheck, ExternalLink, Loader2, Sparkles, BookOpen, FileText, Video, GraduationCap } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/library/")({
  component: LibraryPage,
  head: () => ({
    meta: [
      { title: "Digital Library · EduNova AI" },
      { name: "description", content: "Curated free books, PDFs, videos, and articles across programming, math, science and more." },
      { property: "og:title", content: "Digital Library · EduNova AI" },
      { property: "og:description", content: "A living library of the best free learning resources on the web." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  errorComponent: ({ error }) => <div className="p-8 text-destructive">{error instanceof Error ? error.message : String(error)}</div>,
  notFoundComponent: () => <div className="p-8">Not found</div>,
});

type Item = {
  id: string; title: string; author: string | null; description: string | null;
  category: string; cover_url: string | null; resource_url: string;
  resource_type: "book" | "pdf" | "article" | "video" | "course";
  tags: string[] | null; featured: boolean;
};

const typeIcon: Record<Item["resource_type"], typeof BookOpen> = {
  book: BookOpen, pdf: FileText, article: FileText, video: Video, course: GraduationCap,
};

function LibraryPage() {
  const qc = useQueryClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("all");
  const [savedOnly, setSavedOnly] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const { data: items, isLoading } = useQuery({
    queryKey: ["library-items"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("library_items").select("*").order("featured", { ascending: false }).order("title");
      if (error) throw error;
      return (data ?? []) as Item[];
    },
  });

  const { data: saves } = useQuery({
    queryKey: ["library-saves", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("library_saves").select("item_id").eq("user_id", userId!);
      if (error) throw error;
      return new Set(((data ?? []) as { item_id: string }[]).map((s) => s.item_id));
    },
  });

  const categories = useMemo(() => {
    const s = new Set<string>();
    (items ?? []).forEach((i) => s.add(i.category));
    return ["all", ...Array.from(s).sort()];
  }, [items]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return (items ?? []).filter((i) => {
      if (cat !== "all" && i.category !== cat) return false;
      if (savedOnly && !(saves?.has(i.id))) return false;
      if (!query) return true;
      return (
        i.title.toLowerCase().includes(query) ||
        (i.author ?? "").toLowerCase().includes(query) ||
        (i.description ?? "").toLowerCase().includes(query) ||
        (i.tags ?? []).some((t) => t.toLowerCase().includes(query))
      );
    });
  }, [items, q, cat, savedOnly, saves]);

  async function toggleSave(item: Item) {
    if (!userId) return toast.error("Sign in to save");
    const isSaved = saves?.has(item.id);
    if (isSaved) {
      const { error } = await (supabase as any).from("library_saves").delete().eq("user_id", userId).eq("item_id", item.id);
      if (error) return toast.error(error.message);
      toast.success("Removed from library");
    } else {
      const { error } = await (supabase as any).from("library_saves").insert({ user_id: userId, item_id: item.id });
      if (error) return toast.error(error.message);
      toast.success("Saved to your library");
    }
    qc.invalidateQueries({ queryKey: ["library-saves", userId] });
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-10">
      <motion.header initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-medium mb-3">
          <LibraryIcon className="h-3.5 w-3.5" /> Digital Library
        </div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">Explore free learning resources</h1>
        <p className="text-muted-foreground mt-1 max-w-2xl">Curated books, videos, PDFs and articles from the best of the open web — always free.</p>
      </motion.header>

      <div className="flex flex-col md:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, author, tags..." className="pl-9" />
        </div>
        <button
          onClick={() => setSavedOnly((v) => !v)}
          className={`inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm transition-colors ${savedOnly ? "bg-primary text-primary-foreground border-primary" : "bg-background hover:bg-muted"}`}
        >
          <Bookmark className="h-4 w-4" /> Saved only
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 mb-6 -mx-1 px-1">
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`px-3.5 py-1.5 rounded-full text-sm whitespace-nowrap transition-colors ${cat === c ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-muted/70"}`}
          >
            {c === "all" ? "All" : c.replace(/-/g, " ")}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : filtered.length === 0 ? (
        <div className="glass rounded-2xl p-16 text-center text-muted-foreground">No items match.</div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((item) => {
            const Icon = typeIcon[item.resource_type] ?? BookOpen;
            const saved = saves?.has(item.id);
            return (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass rounded-2xl overflow-hidden flex flex-col group hover:shadow-xl transition-all"
              >
                <div className="aspect-[4/3] bg-muted relative overflow-hidden">
                  {item.cover_url ? (
                    <img
                      src={item.cover_url}
                      alt={item.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      onError={(e) => ((e.currentTarget.style.display = "none"))}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Icon className="h-10 w-10 text-muted-foreground/40" />
                    </div>
                  )}
                  {item.featured && (
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 bg-primary text-primary-foreground text-xs px-2 py-0.5 rounded-full">
                      <Sparkles className="h-3 w-3" /> Featured
                    </span>
                  )}
                  <button
                    onClick={() => toggleSave(item)}
                    className="absolute top-2 right-2 bg-background/80 backdrop-blur rounded-full p-2 hover:bg-background transition-colors"
                    aria-label={saved ? "Unsave" : "Save"}
                  >
                    {saved ? <BookmarkCheck className="h-4 w-4 text-primary" /> : <Bookmark className="h-4 w-4" />}
                  </button>
                </div>
                <div className="p-4 flex flex-col flex-1">
                  <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-muted-foreground mb-1.5">
                    <Icon className="h-3 w-3" /> {item.resource_type} · {item.category.replace(/-/g, " ")}
                  </div>
                  <Link
                    to="/library/$id"
                    params={{ id: item.id }}
                    className="font-semibold leading-tight line-clamp-2 hover:text-primary transition-colors"
                  >
                    {item.title}
                  </Link>
                  {item.author && <p className="text-xs text-muted-foreground mt-1">{item.author}</p>}
                  {item.description && <p className="text-sm text-muted-foreground mt-2 line-clamp-3 flex-1">{item.description}</p>}
                  <div className="mt-4 flex items-center gap-4">
                    <Link
                      to="/library/$id"
                      params={{ id: item.id }}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                    >
                      View details
                    </Link>
                    <a
                      href={item.resource_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
                    >
                      Open <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </main>
  );
}
