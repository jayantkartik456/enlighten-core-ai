import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  BookOpen,
  Check,
  Clapperboard,
  Copy,
  Languages,
  Lightbulb,
  ListChecks,
  Loader2,
  Quote,
  Save,
  Sigma,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { apiFetch } from "@/lib/api-client";
import { languageForCode, useI18n } from "@/lib/i18n";
import { formatShortsSection, formatShortsText, type ShortsContent } from "@/lib/shorts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/shorts")({
  head: () => ({
    meta: [
      { title: "Shorts Generator — EduNova AI" },
      {
        name: "description",
        content:
          "Turn any topic or your notes into bite-size study shorts: short notes, mantras, formulas and memory hacks.",
      },
      { property: "og:title", content: "Shorts Generator — EduNova AI" },
      {
        property: "og:description",
        content: "Short notes, mantras, formulas and memory hacks from any topic in seconds.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ShortsPage,
});

const db = supabase as unknown as { from: (table: string) => any };

type SavedSet = {
  id: string;
  topic: string;
  language: string;
  content: ShortsContent;
  created_at: string;
};

type ShortsResult = {
  content: ShortsContent;
  mode?: "ai" | "offline";
  notice?: string;
};

const EXAMPLE_TOPIC = "Photosynthesis";
const EXAMPLE_NOTES = `Photosynthesis is the process by which green plants make their own food using sunlight, carbon dioxide and water.
It takes place in the chloroplasts, which contain the green pigment chlorophyll.
The overall equation is 6CO2 + 6H2O = C6H12O6 + 6O2.
Light reactions happen in the thylakoids and produce ATP and NADPH.
The Calvin cycle uses ATP and NADPH to fix carbon dioxide into glucose in the stroma.
Chlorophyll absorbs mostly red and blue light and reflects green light.`;

function SectionCard({
  icon,
  iconClass,
  title,
  copyKey,
  copied,
  onCopy,
  emptyText,
  count,
  children,
}: {
  icon: ReactNode;
  iconClass: string;
  title: string;
  copyKey: string;
  copied: string | null;
  onCopy: () => void;
  emptyText: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <div className="glass flex flex-col rounded-2xl border border-border/60 p-5">
      <div className="flex items-center gap-2.5">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${iconClass}`}>{icon}</span>
        <h3 className="font-display text-base font-semibold">{title}</h3>
        <span className="ml-auto flex items-center gap-2">
          {count > 0 && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              {count}
            </span>
          )}
          <button
            type="button"
            onClick={onCopy}
            disabled={count === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-border/60 px-2 py-1 text-[11px] font-medium text-muted-foreground transition hover:bg-hover hover:text-foreground disabled:opacity-40"
          >
            {copied === copyKey ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied === copyKey ? "Copied" : "Copy"}
          </button>
        </span>
      </div>
      <div className="mt-4 flex-1">
        {count === 0 ? <p className="text-sm text-muted-foreground">{emptyText}</p> : children}
      </div>
    </div>
  );
}

function ShortsPage() {
  const { t, lang } = useI18n();
  const queryClient = useQueryClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [topic, setTopic] = useState("");
  const [source, setSource] = useState("");
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<ShortsResult | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const resultRef = useRef<HTMLElement>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const { data: savedSets = [], isLoading: savedLoading } = useQuery<SavedSet[]>({
    queryKey: ["shorts-saved", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await db
        .from("study_shorts")
        .select("id, topic, language, content, created_at")
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return (data ?? []) as SavedSet[];
    },
  });

  const copy = async (key: string, text: string) => {
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      toast.success(t("common.copied"));
      window.setTimeout(() => setCopied((c) => (c === key ? null : c)), 1600);
    } catch {
      toast.error("Could not copy — select the text manually.");
    }
  };

  const loadExample = () => {
    setTopic(EXAMPLE_TOPIC);
    setSource(EXAMPLE_NOTES);
    toast.info("Example loaded — hit Generate.");
  };

  const handleGenerate = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const cleanTopic = topic.replace(/\s+/g, " ").trim();
    const cleanSource = source.trim();
    if (!cleanTopic && !cleanSource) {
      toast.error("Add a topic or paste some notes first.");
      return;
    }
    if (generating) return;
    setGenerating(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error("Please sign in again to generate shorts.");
      const res = await apiFetch("/api/shorts", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ topic: cleanTopic, source: cleanSource }),
      });
      if (!res.ok) {
        const msg = await res.text().catch(() => "");
        throw new Error(msg || "Could not generate shorts.");
      }
      const payload = (await res.json()) as ShortsResult;
      if (!payload?.content) throw new Error("The generator returned an empty result.");
      setResult(payload);
      setSavedId(null);
      window.setTimeout(
        () => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
        80,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not generate shorts.");
    } finally {
      setGenerating(false);
    }
  };

  const saveSet = async () => {
    if (!result || !userId || saving) return;
    setSaving(true);
    const { data, error } = await db
      .from("study_shorts")
      .insert({
        user_id: userId,
        topic: result.content.title || topic.trim() || "Study topic",
        language: lang,
        source_excerpt: source.trim().slice(0, 2000) || null,
        content: result.content,
      })
      .select("id")
      .single();
    setSaving(false);
    if (error) {
      toast.error(error.message || "Could not save this set.");
      return;
    }
    setSavedId(data.id as string);
    toast.success(t("shorts.saved"));
    queryClient.invalidateQueries({ queryKey: ["shorts-saved", userId] });
  };

  const openSaved = (row: SavedSet) => {
    if (!row.content || !Array.isArray(row.content.notes)) {
      toast.error("This saved set could not be read.");
      return;
    }
    setResult({ content: row.content });
    setTopic(row.topic);
    setSavedId(row.id);
    window.setTimeout(
      () => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      60,
    );
  };

  const deleteSaved = async (row: SavedSet) => {
    setDeletingId(row.id);
    const { error } = await db.from("study_shorts").delete().eq("id", row.id);
    setDeletingId(null);
    if (error) {
      toast.error(error.message || "Could not delete the set.");
      return;
    }
    if (savedId === row.id) setSavedId(null);
    toast.success("Saved set deleted");
    queryClient.invalidateQueries({ queryKey: ["shorts-saved", userId] });
  };

  const content = result?.content;
  const languageInfo = languageForCode(lang);

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      {/* ===== Hero ===== */}
      <header className="glass-strong relative overflow-hidden rounded-3xl p-6 shadow-elevated md:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-primary/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-accent/25 blur-3xl" />
        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Clapperboard className="h-3.5 w-3.5" /> {t("shorts.badge")}
          </div>
          <h1 className="mt-3 max-w-3xl font-display text-3xl font-bold md:text-4xl">
            <span className="text-gradient-nova">{t("shorts.title")}</span>
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground md:text-base">{t("shorts.subtitle")}</p>
          <div className="mt-4 inline-flex flex-wrap items-center gap-2 rounded-full border border-border/60 bg-card/50 px-3 py-1.5 text-xs text-muted-foreground">
            <Languages className="h-3.5 w-3.5 text-primary" />
            <span className="font-medium text-foreground">
              {languageInfo.native} · {languageInfo.label}
            </span>
            <span className="hidden sm:inline">— {t("shorts.languageNote")}</span>
          </div>
        </div>
      </header>

      {/* ===== Composer ===== */}
      <form onSubmit={handleGenerate} className="glass space-y-5 rounded-3xl p-6">
        <div className="grid gap-4 md:grid-cols-[1.2fr_auto] md:items-end">
          <label className="block">
            <span className="text-sm font-medium">{t("shorts.topic")}</span>
            <Input
              className="mt-2 h-11 text-base"
              value={topic}
              maxLength={200}
              placeholder={t("shorts.topicPlaceholder")}
              onChange={(e) => setTopic(e.target.value)}
            />
          </label>
          <Button type="button" variant="outline" className="h-11 md:w-auto" onClick={loadExample}>
            <Sparkles /> {t("shorts.example")}
          </Button>
        </div>

        <label className="block">
          <span className="text-sm font-medium">{t("shorts.source")}</span>
          <Textarea
            className="mt-2 min-h-[150px] resize-y text-sm leading-relaxed"
            value={source}
            maxLength={16000}
            placeholder={t("shorts.sourcePlaceholder")}
            onChange={(e) => setSource(e.target.value)}
          />
          <span className="mt-1.5 block text-[11px] text-muted-foreground">{t("shorts.sourceHint")}</span>
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            disabled={generating}
            className="h-11 bg-gradient-nova px-6 text-nova-foreground shadow-glow hover:opacity-95"
          >
            {generating ? <Loader2 className="animate-spin" /> : <Wand2 />}
            {generating ? t("common.generating") : t("shorts.generate")}
          </Button>
          {generating && <span className="text-xs text-muted-foreground">{t("shorts.generatingHint")}</span>}
          {!generating && (
            <span className="text-xs text-muted-foreground">
              {source.trim()
                ? `${source.trim().length.toLocaleString()} characters of notes`
                : "Tip: paste your notes to get fact-specific cards."}
            </span>
          )}
        </div>
      </form>

      {/* ===== Results ===== */}
      {result && content && (
        <section ref={resultRef} className="scroll-mt-20 space-y-4">
          <div className="glass rounded-3xl p-5 md:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                    {t("shorts.results")}
                  </span>
                  {result.mode === "ai" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">
                      <Sparkles className="h-3 w-3" /> {t("shorts.aiBadge")}
                    </span>
                  )}
                  {result.mode === "offline" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                      {t("shorts.offlineBadge")}
                    </span>
                  )}
                  {savedId && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                      <Check className="h-3 w-3" /> {t("common.saved")}
                    </span>
                  )}
                </div>
                <h2 className="mt-2 font-display text-2xl font-bold">{content.title}</h2>
                {content.summary && <p className="mt-1.5 max-w-3xl text-sm text-muted-foreground">{content.summary}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => copy("all", formatShortsText(content))}
                >
                  {copied === "all" ? <Check className="text-emerald-400" /> : <Copy />}
                  {copied === "all" ? t("common.copied") : t("shorts.copyAll")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!userId || saving || !!savedId}
                  onClick={saveSet}
                  className="bg-gradient-nova text-nova-foreground"
                >
                  {saving ? <Loader2 className="animate-spin" /> : savedId ? <Check /> : <Save />}
                  {saving ? t("common.loading") : savedId ? t("common.saved") : t("shorts.saveSet")}
                </Button>
              </div>
            </div>

            {result.mode === "offline" && (
              <div className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-xs leading-relaxed text-amber-100/90">
                <span className="font-semibold text-amber-200">{t("shorts.offlineBadge")}:</span>{" "}
                {t("shorts.offlineHint")}
                {result.notice && (
                  <span className="mt-1 block text-[11px] text-amber-100/60">Details: {result.notice}</span>
                )}
              </div>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <SectionCard
              icon={<ListChecks className="h-4 w-4" />}
              iconClass="bg-primary/15 text-primary"
              title={t("shorts.notes")}
              copyKey="notes"
              copied={copied}
              onCopy={() => copy("notes", formatShortsSection("notes", content))}
              emptyText={t("shorts.noNotes")}
              count={content.notes.length}
            >
              <ol className="space-y-2.5">
                {content.notes.map((note, i) => (
                  <li key={i} className="flex gap-2.5 text-sm leading-relaxed">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md bg-primary/15 text-[11px] font-bold text-primary">
                      {i + 1}
                    </span>
                    <span>{note}</span>
                  </li>
                ))}
              </ol>
            </SectionCard>

            <SectionCard
              icon={<Quote className="h-4 w-4" />}
              iconClass="bg-amber-400/15 text-amber-300"
              title={t("shorts.mantras")}
              copyKey="mantras"
              copied={copied}
              onCopy={() => copy("mantras", formatShortsSection("mantras", content))}
              emptyText={t("shorts.noMantras")}
              count={content.mantras.length}
            >
              <ul className="space-y-2.5">
                {content.mantras.map((m, i) => (
                  <li
                    key={i}
                    className="rounded-xl border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-sm font-medium leading-relaxed text-amber-50"
                  >
                    {m}
                  </li>
                ))}
              </ul>
            </SectionCard>

            <SectionCard
              icon={<Sigma className="h-4 w-4" />}
              iconClass="bg-emerald-400/15 text-emerald-300"
              title={t("shorts.formulas")}
              copyKey="formulas"
              copied={copied}
              onCopy={() => copy("formulas", formatShortsSection("formulas", content))}
              emptyText={t("shorts.noFormulas")}
              count={content.formulas.length}
            >
              <ul className="space-y-2.5">
                {content.formulas.map((f, i) => (
                  <li key={i} className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3 py-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
                      {f.name}
                    </div>
                    <div className="mt-1 font-mono text-sm font-semibold text-emerald-50">{f.expression}</div>
                    {f.note && <div className="mt-1 text-xs text-emerald-100/75">{f.note}</div>}
                  </li>
                ))}
              </ul>
            </SectionCard>

            <SectionCard
              icon={<Lightbulb className="h-4 w-4" />}
              iconClass="bg-fuchsia-400/15 text-fuchsia-300"
              title={t("shorts.hacks")}
              copyKey="hacks"
              copied={copied}
              onCopy={() => copy("hacks", formatShortsSection("hacks", content))}
              emptyText={t("shorts.noHacks")}
              count={content.hacks.length}
            >
              <ul className="space-y-2.5">
                {content.hacks.map((h, i) => (
                  <li key={i} className="flex gap-2.5 text-sm leading-relaxed">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md bg-fuchsia-400/15 text-[11px] font-bold text-fuchsia-300">
                      {i + 1}
                    </span>
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          </div>
        </section>
      )}

      {/* ===== Saved sets ===== */}
      <section className="glass rounded-3xl p-6">
        <div className="flex items-center gap-3">
          <BookOpen className="h-5 w-5 text-primary" />
          <h2 className="font-display text-xl font-semibold">{t("shorts.savedSets")}</h2>
          {savedSets.length > 0 && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {savedSets.length}
            </span>
          )}
        </div>
        {savedLoading ? (
          <Loader2 className="mt-5 h-5 w-5 animate-spin text-primary" />
        ) : savedSets.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">{t("shorts.emptySaved")}</p>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {savedSets.map((row) => {
              const isActive = savedId === row.id;
              const rowLang = languageForCode(row.language);
              const noteCount = Array.isArray(row.content?.notes) ? row.content.notes.length : 0;
              return (
                <div
                  key={row.id}
                  className={`flex flex-col rounded-2xl border p-4 transition ${
                    isActive ? "border-primary/60 bg-primary/10" : "border-border/60 bg-card/50 hover:bg-hover"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => openSaved(row)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate font-semibold">{row.topic}</div>
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        {rowLang.native} · {noteCount} notes ·{" "}
                        {new Date(row.created_at).toLocaleDateString(lang, { day: "numeric", month: "short" })}
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={t("shorts.deleteSet")}
                      title={t("shorts.deleteSet")}
                      disabled={deletingId === row.id}
                      onClick={() => deleteSaved(row)}
                      className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                    >
                      {deletingId === row.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {Array.isArray(row.content?.notes) && row.content.notes[0] && (
                    <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{row.content.notes[0]}</p>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3 self-start"
                    onClick={() => openSaved(row)}
                  >
                    Open set
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
