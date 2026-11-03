import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  ExternalLink,
  FileText,
  GraduationCap,
  Loader2,
  Sparkles,
  Video,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ExplainStyles } from "@/components/ExplainStyles";

type Item = {
  id: string;
  title: string;
  author: string | null;
  description: string | null;
  category: string;
  cover_url: string | null;
  resource_url: string;
  resource_type: "book" | "pdf" | "article" | "video" | "course";
  tags: string[] | null;
  featured: boolean;
};

const typeIcon: Record<Item["resource_type"], typeof BookOpen> = {
  book: BookOpen,
  pdf: FileText,
  article: FileText,
  video: Video,
  course: GraduationCap,
};

export const Route = createFileRoute("/_authenticated/library/$id")({
  component: LibraryItemPage,
  head: () => ({
    meta: [
      { title: "Resource · EduNova Library" },
      {
        name: "description",
        content:
          "Open a curated free learning resource, save it to your library, and have AI explain the topic in six different ways.",
      },
      { property: "og:title", content: "Resource · EduNova Library" },
      {
        property: "og:description",
        content: "A curated free resource with AI explanations in six styles.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  errorComponent: ({ error }) => <div className="p-8 text-destructive">{error instanceof Error ? error.message : String(error)}</div>,
  notFoundComponent: () => <div className="p-8">Resource not found.</div>,
});

function LibraryItemPage() {
  const { id } = useParams({ from: "/_authenticated/library/$id" });
  const qc = useQueryClient();
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const { data: item, isLoading } = useQuery({
    queryKey: ["library-item", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("library_items")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as Item | null;
    },
  });

  const { data: saved } = useQuery({
    queryKey: ["library-save", id, userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("library_saves")
        .select("item_id")
        .eq("user_id", userId!)
        .eq("item_id", id)
        .maybeSingle();
      if (error) throw error;
      return !!data;
    },
  });

  const { data: related } = useQuery({
    queryKey: ["library-related", item?.category, id],
    enabled: !!item,
    queryFn: async () => {
      const { data } = await supabase
        .from("library_items")
        .select("id, title, resource_type, author")
        .eq("category", item!.category)
        .neq("id", id)
        .limit(6);
      return (data ?? []) as Pick<Item, "id" | "title" | "resource_type" | "author">[];
    },
  });

  async function toggleSave() {
    if (!userId || !item) {
      toast.error("Sign in to save");
      return;
    }
    if (saved) {
      const { error } = await supabase
        .from("library_saves")
        .delete()
        .eq("user_id", userId)
        .eq("item_id", item.id);
      if (error) return toast.error(error.message);
      toast.success("Removed from your library");
    } else {
      const { error } = await supabase
        .from("library_saves")
        .insert({ user_id: userId, item_id: item.id });
      if (error) return toast.error(error.message);
      toast.success("Saved to your library");
    }
    qc.invalidateQueries({ queryKey: ["library-save", id, userId] });
    qc.invalidateQueries({ queryKey: ["library-saves", userId] });
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!item) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-muted-foreground">This resource no longer exists.</p>
        <Link to="/library" className="mt-4 inline-block text-primary hover:underline">
          Back to library
        </Link>
      </main>
    );
  }

  const Icon = typeIcon[item.resource_type] ?? BookOpen;

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <Link
        to="/library"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Library
      </Link>

      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass mt-4 grid gap-6 overflow-hidden rounded-3xl p-6 md:grid-cols-[260px_1fr]"
      >
        <div className="aspect-[3/4] overflow-hidden rounded-2xl bg-muted">
          {item.cover_url ? (
            <img
              src={item.cover_url}
              alt={`Cover of ${item.title}`}
              className="h-full w-full object-cover"
              onError={(e) => (e.currentTarget.style.display = "none")}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <Icon className="h-12 w-12 text-muted-foreground/40" />
            </div>
          )}
        </div>

        <div className="flex flex-col">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Icon className="h-3.5 w-3.5" /> {item.resource_type}
            </span>
            <span>· {item.category.replace(/-/g, " ")}</span>
            {item.featured && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-primary">
                <Sparkles className="h-3 w-3" /> Featured
              </span>
            )}
          </div>

          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{item.title}</h1>
          {item.author && <p className="mt-1 text-muted-foreground">{item.author}</p>}
          {item.description && (
            <p className="mt-4 leading-relaxed text-muted-foreground">{item.description}</p>
          )}

          {(item.tags ?? []).length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {item.tags!.map((t) => (
                <span key={t} className="rounded-full bg-muted px-2.5 py-1 text-xs">
                  #{t}
                </span>
              ))}
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={item.resource_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Open resource <ExternalLink className="h-4 w-4" />
            </a>
            <button
              onClick={toggleSave}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors ${
                saved ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted"
              }`}
            >
              {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
              {saved ? "Saved" : "Save for later"}
            </button>
          </div>
        </div>
      </motion.section>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold">Understand it your way</h2>
        <ExplainStyles
          topic={item.title}
          context={`${item.author ? `By ${item.author}. ` : ""}${item.description ?? ""} Category: ${item.category}.`}
        />
      </section>

      {(related?.length ?? 0) > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-lg font-semibold">More in {item.category.replace(/-/g, " ")}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {related!.map((r) => {
              const RIcon = typeIcon[r.resource_type] ?? BookOpen;
              return (
                <Link
                  key={r.id}
                  to="/library/$id"
                  params={{ id: r.id }}
                  className="glass rounded-2xl p-4 transition-colors hover:bg-muted/40"
                >
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs uppercase tracking-wider text-muted-foreground">
                    <RIcon className="h-3 w-3" /> {r.resource_type}
                  </div>
                  <p className="font-medium leading-tight">{r.title}</p>
                  {r.author && <p className="mt-1 text-xs text-muted-foreground">{r.author}</p>}
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
