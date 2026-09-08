import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getGameState, equipItem } from "@/lib/gamify.functions";
import { Button } from "@/components/ui/button";
import { Loader2, Palette, RotateCcw, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — EduNova AI" },
      { name: "description", content: "Manage your EduNova AI profile, saved colours, and deleted custom courses." },
      { property: "og:title", content: "Settings — EduNova AI" },
      { property: "og:description", content: "Manage your profile, saved colours, and deleted custom courses." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const queryClient = useQueryClient();
  const fetchState = useServerFn(getGameState);
  const equip = useServerFn(equipItem);
  const [userId, setUserId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const { data: game, isLoading: gameLoading } = useQuery({
    queryKey: ["game-state"],
    queryFn: () => fetchState({ data: undefined as never }),
  });
  const { data: trashed, isLoading: trashLoading } = useQuery({
    queryKey: ["trashed-courses", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("courses").select("id, title, description, deleted_at").eq("created_by", userId!).not("deleted_at", "is", null).order("deleted_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const themes = useMemo(() => (game?.items ?? []).filter((item) => item.kind === "theme" && item.owned), [game]);
  const currentTheme = (game?.loadout?.theme ?? "navy").replace(/^theme-/, "");

  async function restore(id: string) {
    if (!userId) return;
    setBusy(id);
    const { error } = await supabase.from("courses").update({ deleted_at: null }).eq("id", id).eq("created_by", userId);
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success("Course restored");
    queryClient.invalidateQueries({ queryKey: ["trashed-courses", userId] });
    queryClient.invalidateQueries({ queryKey: ["courses"] });
  }

  async function changeTheme(code: string | null) {
    setBusy(code ?? "navy");
    try {
      await equip({ data: { code, kind: "theme" } });
      queryClient.invalidateQueries({ queryKey: ["game-state"] });
      document.documentElement.dataset.theme = (code ?? "navy").replace(/^theme-/, "");
      toast.success("Colour theme saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the theme");
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
      <header>
        <div className="flex items-center gap-3 text-primary"><UserRound className="h-5 w-5" /><span className="text-sm font-semibold uppercase tracking-wider">Account</span></div>
        <h1 className="mt-2 font-display text-3xl font-bold">Settings</h1>
        <p className="mt-1 text-muted-foreground">Your saved preferences and custom courses.</p>
      </header>

      <section className="glass rounded-2xl p-6">
        <div className="flex items-center gap-3"><Palette className="h-5 w-5 text-primary" /><h2 className="font-display text-xl font-semibold">Colour theme</h2></div>
        <p className="mt-1 text-sm text-muted-foreground">Choose a theme you have unlocked in the Rewards shop.</p>
        {gameLoading ? <Loader2 className="mt-5 animate-spin text-primary" /> : (
          <div className="mt-5 flex flex-wrap gap-3">
            <Button variant={currentTheme === "navy" ? "default" : "outline"} disabled={busy !== null} onClick={() => changeTheme(null)}>Navy</Button>
            {themes.map((item) => {
              const theme = item.code.replace(/^theme-/, "");
              return <Button key={item.code} variant={currentTheme === theme ? "default" : "outline"} disabled={busy !== null} onClick={() => changeTheme(item.code)}>{item.emoji} {item.name}</Button>;
            })}
          </div>
        )}
      </section>

      <section className="glass rounded-2xl p-6">
        <div className="flex items-center gap-3"><Trash2 className="h-5 w-5 text-primary" /><h2 className="font-display text-xl font-semibold">Recently deleted courses</h2></div>
        <p className="mt-1 text-sm text-muted-foreground">Restore a custom course to make it visible in your Courses list again.</p>
        {trashLoading ? <Loader2 className="mt-5 animate-spin text-primary" /> : !trashed?.length ? (
          <p className="mt-5 text-sm text-muted-foreground">Your trash is empty.</p>
        ) : (
          <div className="mt-5 divide-y divide-border">
            {trashed.map((course) => (
              <div key={course.id} className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
                <div className="min-w-0"><h3 className="truncate font-medium">{course.title}</h3><p className="truncate text-sm text-muted-foreground">{course.description}</p></div>
                <Button size="sm" variant="outline" disabled={busy === course.id} onClick={() => restore(course.id)}><RotateCcw /> Restore</Button>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}