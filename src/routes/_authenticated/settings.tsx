import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getGameState, equipItem } from "@/lib/gamify.functions";
import { deleteMyAccount } from "@/lib/account.functions";
import { LANGUAGES as APP_LANGUAGES, languageForCode, normalizeLang, useI18n } from "@/lib/i18n";
import { persistLanguagePref } from "@/lib/language-pref";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  AlertTriangle,
  Bell,
  Check,
  Globe,
  KeyRound,
  Loader2,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { GRADES } from "@/lib/curriculum";
import { PlayerAvatar, PlayerNameplate } from "@/components/PlayerAvatar";
import { cosmeticsFrom, type CosmeticKind, type PlayerCosmetics } from "@/lib/player-cosmetics";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — EduNova AI" },
      { name: "description", content: "Manage your EduNova AI profile, equipped cosmetics, notifications, password, colour theme, and deleted custom courses." },
      { property: "og:title", content: "Settings — EduNova AI" },
      { property: "og:description", content: "Manage your profile, equipped cosmetics, notifications, colour theme, and deleted custom courses." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SettingsPage,
});

function timeZoneOptions(current: string): string[] {
  let supported: string[] = [];
  try {
    const intl = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] };
    supported = intl.supportedValuesOf?.("timeZone") ?? [];
  } catch {
    supported = [];
  }
  const common = [
    "UTC",
    "Asia/Kolkata",
    "Asia/Dubai",
    "Asia/Singapore",
    "Asia/Tokyo",
    "Europe/London",
    "Europe/Berlin",
    "Europe/Paris",
    "America/New_York",
    "America/Chicago",
    "America/Denver",
    "America/Los_Angeles",
    "Australia/Sydney",
  ];
  const set = new Set<string>(["UTC", ...common, ...supported]);
  if (current) set.add(current);
  return Array.from(set);
}

type ProfileRow = {
  display_name: string | null;
  age: number | null;
  grade: number | null;
  preferred_language: string | null;
  language: string | null;
  time_zone: string | null;
  avatar_url: string | null;
  notify_assignments: boolean;
  notify_grading: boolean;
  notify_attendance: boolean;
  notify_exams: boolean;
  notify_announcements: boolean;
};

type ProfileForm = {
  displayName: string;
  age: string;
  grade: string;
  language: string;
  timeZone: string;
};

const NOTIFY_FIELDS = [
  { key: "notify_assignments", label: "Assignments", hint: "New homework and due-date reminders" },
  { key: "notify_grading", label: "Grading & feedback", hint: "When homework is graded or feedback is left" },
  { key: "notify_attendance", label: "Attendance", hint: "Attendance marks and absence alerts" },
  { key: "notify_exams", label: "Exams & results", hint: "Scheduled exams and published results" },
  { key: "notify_announcements", label: "Announcements", hint: "School and classroom notices" },
] as const;

type NotifyKey = (typeof NOTIFY_FIELDS)[number]["key"];

const COSMETIC_SECTIONS: { kind: Exclude<CosmeticKind, "theme">; title: string; clearLabel: string }[] = [
  { kind: "avatar", title: "Avatar", clearLabel: "No shop avatar" },
  { kind: "frame", title: "Avatar frame", clearLabel: "No frame" },
  { kind: "effect", title: "Profile effect", clearLabel: "No effect" },
  { kind: "pet", title: "Companion pet", clearLabel: "No pet" },
];

function SettingsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { t, lang, setLang } = useI18n();
  const fetchState = useServerFn(getGameState);
  const equip = useServerFn(equipItem);
  const deleteAccountFn = useServerFn(deleteMyAccount);
  const [userId, setUserId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState<ProfileForm>({
    displayName: "",
    age: "",
    grade: "",
    language: "en",
    timeZone: "UTC",
  });
  const [formError, setFormError] = useState<string | null>(null);
  const initialized = useRef(false);

  const [notify, setNotify] = useState<Record<NotifyKey, boolean>>({
    notify_assignments: true,
    notify_grading: true,
    notify_attendance: true,
    notify_exams: true,
    notify_announcements: true,
  });
  const [savingNotify, setSavingNotify] = useState<NotifyKey | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const { data: game, isLoading: gameLoading } = useQuery({
    queryKey: ["game-state"],
    queryFn: () => fetchState({ data: undefined as never }),
  });

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["profile", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select(
          "display_name, age, grade, preferred_language, language, time_zone, avatar_url, notify_assignments, notify_grading, notify_attendance, notify_exams, notify_announcements",
        )
        .eq("id", userId!)
        .maybeSingle();
      if (error) throw error;
      return data as unknown as ProfileRow | null;
    },
  });

  useEffect(() => {
    if (!profile || initialized.current) return;
    initialized.current = true;
    let local: string | null = null;
    try {
      local = typeof localStorage !== "undefined" ? localStorage.getItem("edunova:lang") : null;
    } catch {
      local = null;
    }
    setForm({
      displayName: profile.display_name ?? "",
      age: profile.age != null ? String(profile.age) : "",
      grade: profile.grade != null ? String(profile.grade) : "",
      language: normalizeLang(local || profile.language || profile.preferred_language),
      timeZone: profile.time_zone || "UTC",
    });
    setNotify({
      notify_assignments: profile.notify_assignments,
      notify_grading: profile.notify_grading,
      notify_attendance: profile.notify_attendance,
      notify_exams: profile.notify_exams,
      notify_announcements: profile.notify_announcements,
    });
  }, [profile]);

  const { data: trashed, isLoading: trashLoading } = useQuery({
    queryKey: ["trashed-courses", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("id, title, description, deleted_at")
        .eq("created_by", userId!)
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const items = game?.items ?? [];
  const themes = useMemo(() => items.filter((item) => item.kind === "theme" && item.owned), [items]);
  const currentTheme = (game?.loadout?.theme ?? "navy").replace(/^theme-/, "");
  const loadout = game?.loadout;

  const ownedCosmetics = useMemo(() => {
    const groups: Record<string, typeof items> = { avatar: [], frame: [], pet: [], effect: [] };
    for (const item of items) {
      if (!item.owned) continue;
      if (item.kind === "avatar" || item.kind === "frame" || item.kind === "pet" || item.kind === "effect") {
        groups[item.kind].push(item);
      }
    }
    return groups;
  }, [items]);

  const previewCosmetics: PlayerCosmetics = useMemo(() => {
    const byCode = new Map(items.map((item) => [item.code, item]));
    const resolve = (code: string | null | undefined) => {
      if (!code) return null;
      const item = byCode.get(code);
      if (!item) return null;
      return {
        code: item.code,
        name: item.name,
        emoji: item.emoji ?? null,
        payload: (item.payload ?? {}) as Record<string, string>,
      };
    };
    return cosmeticsFrom({
      avatar: resolve(loadout?.avatar),
      frame: resolve(loadout?.frame),
      pet: resolve(loadout?.pet),
      effect: resolve(loadout?.effect),
    });
  }, [items, loadout]);

  const timeZones = useMemo(() => timeZoneOptions(form.timeZone), [form.timeZone]);

  async function applyLanguage(code: string) {
    setForm((f) => ({ ...f, language: code }));
    setLang(normalizeLang(code));
    if (userId) {
      await persistLanguagePref(userId, normalizeLang(code));
      queryClient.invalidateQueries({ queryKey: ["profile", userId] });
    }
  }

  async function invalidateLook() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["game-state"] }),
      queryClient.invalidateQueries({ queryKey: ["my-avatar"] }),
    ]);
  }

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    if (!userId) return;
    setFormError(null);

    const displayName = form.displayName.trim();
    if (displayName.length > 80) {
      setFormError("Display name must be 80 characters or fewer.");
      return;
    }

    let age: number | null = null;
    if (form.age.trim() !== "") {
      const parsed = Number(form.age);
      if (!Number.isInteger(parsed) || parsed < 5 || parsed > 120) {
        setFormError("Age must be a whole number between 5 and 120.");
        return;
      }
      age = parsed;
    }

    let grade: number | null = null;
    if (form.grade !== "") {
      const parsed = Number(form.grade);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 12) {
        setFormError("Grade must be between 1 and 12.");
        return;
      }
      grade = parsed;
    }

    setBusy("profile");
    const patch = {
      display_name: displayName || null,
      age,
      grade,
      preferred_language: languageForCode(form.language).label,
      language: normalizeLang(form.language),
      time_zone: form.timeZone,
    };
    const { data: updated, error } = await (supabase.from("profiles") as any)
      .update(patch)
      .eq("id", userId)
      .select("id")
      .maybeSingle();
    setBusy(null);

    if (error) {
      toast.error(error.message);
      return;
    }
    if (!updated) {
      toast.error("Profile could not be updated.");
      return;
    }
    setLang(normalizeLang(form.language));
    toast.success("Profile saved");
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["profile", userId] }),
      queryClient.invalidateQueries({ queryKey: ["profile-sidebar", userId] }),
      queryClient.invalidateQueries({ queryKey: ["my-avatar"] }),
      queryClient.invalidateQueries({ queryKey: ["game-state"] }),
    ]);
  }

  async function toggleNotify(key: NotifyKey, value: boolean) {
    if (!userId) return;
    const previous = notify[key];
    setNotify((n) => ({ ...n, [key]: value }));
    setSavingNotify(key);
    // Explicitly type the update payload to avoid excess property error
    const payload = { [key]: value } as Partial<{
      notify_assignments: boolean;
      notify_grading: boolean;
      notify_attendance: boolean;
      notify_exams: boolean;
      notify_announcements: boolean;
    }>;
    const { error } = await supabase
      .from("profiles")
      .update(payload)
      .eq("id", userId);
    setSavingNotify(null);
    if (error) {
      setNotify((n) => ({ ...n, [key]: previous }));
      toast.error(error.message);
      return;
    }
    toast.success(`${NOTIFY_FIELDS.find((f) => f.key === key)?.label} notifications ${value ? "on" : "off"}`);
  }

  async function updatePassword(event: React.FormEvent) {
    event.preventDefault();
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    setPasswordBusy(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPasswordBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setNewPassword("");
    setConfirmPassword("");
    toast.success("Password updated");
  }

  async function changeCosmetic(kind: Exclude<CosmeticKind, "theme">, code: string | null) {
    setBusy(`${kind}:${code ?? "none"}`);
    try {
      await equip({ data: { code, kind } });
      toast.success(code ? "Look updated" : "Cosmetic unequipped");
      await invalidateLook();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update your look");
    } finally {
      setBusy(null);
    }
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

  async function restore(id: string) {
    if (!userId) return;
    setBusy(`restore:${id}`);
    const { data: updated, error } = await supabase
      .from("courses")
      .update({ deleted_at: null })
      .eq("id", id)
      .eq("created_by", userId)
      .select("id")
      .maybeSingle();
    setBusy(null);
    if (error) return toast.error(error.message);
    if (!updated) return toast.error("Course could not be restored.");
    toast.success("Course restored");
    queryClient.invalidateQueries({ queryKey: ["trashed-courses", userId] });
    queryClient.invalidateQueries({ queryKey: ["courses"] });
  }

  async function deletePermanently(id: string) {
    setBusy(`delete:${id}`);
    const { error } = await supabase.rpc("delete_my_trashed_course", { _course_id: id });
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success("Course permanently deleted");
    queryClient.invalidateQueries({ queryKey: ["trashed-courses", userId] });
    queryClient.invalidateQueries({ queryKey: ["courses"] });
  }

  async function handleDeleteAccount() {
    if (deleteText.trim() !== "DELETE") {
      toast.error(t("settings.deleteMismatch"));
      return;
    }
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteAccountFn({ data: undefined as never });
      try {
        await supabase.auth.signOut();
      } catch {
        // Session is already invalid once the auth user is gone.
      }
      queryClient.clear();
      toast.success(t("settings.deleteSuccess"));
      navigate({ to: "/auth", replace: true });
    } catch (error) {
      setDeleting(false);
      toast.error(error instanceof Error ? error.message : "Could not delete your account. Please try again.");
    }
  }

  const currentLook = (kind: Exclude<CosmeticKind, "theme">) => {
    const value = loadout?.[kind];
    return typeof value === "string" ? value : null;
  };

  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
      <header>
        <div className="flex items-center gap-3 text-primary">
          <UserRound className="h-5 w-5" />
          <span className="text-sm font-semibold uppercase tracking-wider">Account</span>
        </div>
        <h1 className="mt-2 font-display text-3xl font-bold">{t("settings.title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("settings.subtitle")}</p>
      </header>

      {/* ===== Profile ===== */}
      <section className="glass rounded-2xl p-6">
        <div className="flex items-center gap-3">
          <UserRound className="h-5 w-5 text-primary" />
          <h2 className="font-display text-xl font-semibold">{t("settings.profile")}</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Used across your dashboard, school and classroom.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-muted/50 px-4 py-3 text-sm">
          <span className="font-medium">{t("settings.studentId")}</span>
          <code className="rounded bg-background px-2 py-0.5 text-xs">{userId ?? "…"}</code>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="ml-auto h-7"
            disabled={!userId}
            onClick={async () => {
              if (!userId) return;
              try {
                await navigator.clipboard.writeText(userId);
                toast.success("Student ID copied — share it with your parent");
              } catch {
                toast.error("Could not copy. Select the ID and copy it manually.");
              }
            }}
          >
            {t("settings.copyId")}
          </Button>
        </div>

        {profileLoading ? (
          <Loader2 className="mt-5 animate-spin text-primary" />
        ) : (
          <form onSubmit={saveProfile} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="font-medium">Display name</span>
                <Input
                  className="mt-1.5"
                  value={form.displayName}
                  maxLength={80}
                  placeholder="How should we call you?"
                  onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium">Age</span>
                <Input
                  className="mt-1.5"
                  type="number"
                  min={5}
                  max={120}
                  step={1}
                  inputMode="numeric"
                  placeholder="5–120"
                  value={form.age}
                  onChange={(e) => setForm((f) => ({ ...f, age: e.target.value }))}
                />
                <span className="mt-1 block text-[11px] text-muted-foreground">Enter a whole number from 5 to 120, or leave blank.</span>
              </label>
              <label className="block text-sm">
                <span className="font-medium">Grade</span>
                <select
                  className="mt-1.5 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  value={form.grade}
                  onChange={(e) => setForm((f) => ({ ...f, grade: e.target.value }))}
                >
                  <option value="">Not set</option>
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      Grade {g}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="font-medium">Preferred language</span>
                <select
                  className="mt-1.5 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  value={form.language}
                  onChange={(e) => void applyLanguage(e.target.value)}
                >
                  {APP_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.native} — {l.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm sm:col-span-2">
                <span className="font-medium">Time zone</span>
                <select
                  className="mt-1.5 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  value={form.timeZone}
                  onChange={(e) => setForm((f) => ({ ...f, timeZone: e.target.value }))}
                >
                  {timeZones.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-[11px] text-muted-foreground">
                  Used for attendance days, deadlines and today's plan.
                </span>
              </label>
            </div>

            {formError && (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            )}

            <div className="flex items-center gap-3">
              <Button type="submit" disabled={busy !== null}>
                {busy === "profile" ? <Loader2 className="animate-spin" /> : <Save />}
                Save profile
              </Button>
            </div>
          </form>
        )}
      </section>

      {/* ===== Language ===== */}
      <section className="glass rounded-2xl p-6">
        <div className="flex items-center gap-3">
          <Globe className="h-5 w-5 text-primary" />
          <h2 className="font-display text-xl font-semibold">{t("settings.language")}</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{t("settings.languageDesc")}</p>
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {APP_LANGUAGES.map((l) => {
            const active = lang === l.code;
            return (
              <button
                key={l.code}
                type="button"
                onClick={() => void applyLanguage(l.code)}
                aria-pressed={active}
                className={`relative flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition ${
                  active
                    ? "border-primary bg-primary/15 text-foreground shadow-glow"
                    : "border-border/60 bg-card/40 text-muted-foreground hover:bg-hover hover:text-foreground"
                }`}
              >
                {active && <Check className="absolute right-2 top-2 h-3.5 w-3.5 text-primary" />}
                <span className="text-sm font-semibold">{l.native}</span>
                <span className="text-[11px] opacity-70">{l.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ===== Equipped look ===== */}
      <section className="glass rounded-2xl p-6">
        <div className="flex items-center gap-3">
          <Sparkles className="h-5 w-5 text-primary" />
          <h2 className="font-display text-xl font-semibold">Equipped look</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Show off cosmetics bought in the Rewards shop. Your look appears in the navbar, sidebar, dashboard and classroom.
        </p>
        {gameLoading ? (
          <Loader2 className="mt-5 animate-spin text-primary" />
        ) : (
          <>
            <div className="mt-5 flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-secondary/40 p-4">
              <div className="relative pb-1 pr-1">
                <PlayerAvatar cosmetics={previewCosmetics} name={profile?.display_name ?? "Learner"} photoUrl={profile?.avatar_url} size="lg" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-lg font-semibold">{profile?.display_name || "Your preview"}</div>
                <PlayerNameplate cosmetics={previewCosmetics} className="mt-1" />
                <p className="mt-1 text-xs text-muted-foreground">
                  {previewCosmetics.avatar
                    ? `${previewCosmetics.avatar.emoji ?? ""} ${previewCosmetics.avatar.name}`
                    : "No shop avatar equipped"}
                  {previewCosmetics.frame ? ` · ${previewCosmetics.frame.name}` : ""}
                  {previewCosmetics.effect ? ` · ${previewCosmetics.effect.name}` : ""}
                  {previewCosmetics.pet ? ` · ${previewCosmetics.pet.emoji ?? ""} ${previewCosmetics.pet.name}` : ""}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {COSMETIC_SECTIONS.map((section) => {
                const owned = ownedCosmetics[section.kind] ?? [];
                const current = currentLook(section.kind);
                return (
                  <div key={section.kind}>
                    <div className="mb-2 text-sm font-semibold">{section.title}</div>
                    {owned.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        Nothing owned yet — visit the Rewards shop to unlock {section.title.toLowerCase()}s.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant={current === null ? "default" : "outline"}
                          disabled={busy !== null}
                          onClick={() => changeCosmetic(section.kind, null)}
                        >
                          {current === null && <Check />}
                          {section.clearLabel}
                        </Button>
                        {owned.map((item) => {
                          const selected = current === item.code;
                          return (
                            <Button
                              key={item.code}
                              size="sm"
                              variant={selected ? "default" : "outline"}
                              disabled={busy !== null}
                              onClick={() => changeCosmetic(section.kind, item.code)}
                            >
                              {selected && <Check />}
                              {item.emoji ? `${item.emoji} ` : ""}
                              {item.name}
                            </Button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* ===== Colour theme ===== */}
      <section className="glass rounded-2xl p-6">
        <div className="flex items-center gap-3">
          <Palette className="h-5 w-5 text-primary" />
          <h2 className="font-display text-xl font-semibold">Colour theme</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">Choose a theme you have unlocked in the Rewards shop.</p>
        {gameLoading ? (
          <Loader2 className="mt-5 animate-spin text-primary" />
        ) : (
          <div className="mt-5 flex flex-wrap gap-3">
            <Button variant={currentTheme === "navy" ? "default" : "outline"} disabled={busy !== null} onClick={() => changeTheme(null)}>
              Navy
            </Button>
            {themes.map((item) => {
              const theme = item.code.replace(/^theme-/, "");
              return (
                <Button key={item.code} variant={currentTheme === theme ? "default" : "outline"} disabled={busy !== null} onClick={() => changeTheme(item.code)}>
                  {item.emoji} {item.name}
                </Button>
              );
            })}
          </div>
        )}
      </section>

      {/* ===== Notifications ===== */}
      <section className="glass rounded-2xl p-6">
        <div className="flex items-center gap-3">
          <Bell className="h-5 w-5 text-primary" />
          <h2 className="font-display text-xl font-semibold">Notifications</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose which classroom, school and learning alerts appear in your notification bell.
        </p>
        {profileLoading ? (
          <Loader2 className="mt-5 animate-spin text-primary" />
        ) : (
          <div className="mt-5 divide-y divide-border">
            {NOTIFY_FIELDS.map((field) => (
              <div key={field.key} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <div className="text-sm font-medium">{field.label}</div>
                  <div className="text-xs text-muted-foreground">{field.hint}</div>
                </div>
                <Switch
                  aria-label={`${field.label} notifications`}
                  checked={notify[field.key]}
                  disabled={savingNotify !== null}
                  onCheckedChange={(checked) => toggleNotify(field.key, checked)}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ===== Password ===== */}
      <section className="glass rounded-2xl p-6">
        <div className="flex items-center gap-3">
          <KeyRound className="h-5 w-5 text-primary" />
          <h2 className="font-display text-xl font-semibold">Password</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">Use at least 8 characters. You will stay signed in on this device.</p>
        <form onSubmit={updatePassword} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-medium">New password</span>
            <Input
              className="mt-1.5"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium">Confirm new password</span>
            <Input
              className="mt-1.5"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </label>
          <div className="sm:col-span-2">
            <Button type="submit" variant="outline" disabled={passwordBusy || !newPassword || !confirmPassword}>
              {passwordBusy && <Loader2 className="animate-spin" />}
              Update password
            </Button>
          </div>
        </form>
      </section>

      {/* ===== Trash ===== */}
      <section className="glass rounded-2xl p-6">
        <div className="flex items-center gap-3">
          <Trash2 className="h-5 w-5 text-primary" />
          <h2 className="font-display text-xl font-semibold">Recently deleted courses</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Restore a custom course to make it visible in your Courses list again, or delete it permanently.
        </p>
        {trashLoading ? (
          <Loader2 className="mt-5 animate-spin text-primary" />
        ) : !trashed?.length ? (
          <p className="mt-5 text-sm text-muted-foreground">Your trash is empty.</p>
        ) : (
          <div className="mt-5 divide-y divide-border">
            {trashed.map((course) => (
              <div key={course.id} className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <h3 className="truncate font-medium">{course.title}</h3>
                  <p className="truncate text-sm text-muted-foreground">{course.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => restore(course.id)}>
                    {busy === `restore:${course.id}` ? <Loader2 className="animate-spin" /> : <RotateCcw />}
                    Restore
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button size="sm" variant="destructive" disabled={busy !== null}>
                        <Trash2 />
                        Delete permanently
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Permanently delete "{course.title}"?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This permanently removes the course, its lessons, quizzes and progress. This cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          onClick={() => deletePermanently(course.id)}
                        >
                          Delete permanently
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ===== Danger zone: delete account ===== */}
      <section className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6">
        <div className="flex items-center gap-3">
          <AlertTriangle className="h-5 w-5 text-destructive" />
          <h2 className="font-display text-xl font-semibold text-destructive">{t("settings.dangerZone")}</h2>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 max-w-2xl">
            <h3 className="font-semibold">{t("settings.deleteAccount")}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{t("settings.deleteAccountDesc")}</p>
          </div>
          <AlertDialog
            open={deleteOpen}
            onOpenChange={(open) => {
              if (deleting) return;
              setDeleteOpen(open);
              if (!open) setDeleteText("");
            }}
          >
            <AlertDialogTrigger asChild>
              <Button variant="destructive" disabled={!userId}>
                <Trash2 />
                {t("settings.deleteAccount")}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("settings.deleteTitle")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t("settings.deleteAccountDesc")} {t("settings.deleteSchoolNote")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="space-y-2 py-1">
                <label htmlFor="delete-account-confirm" className="block text-sm font-medium">
                  {t("settings.deleteConfirmPrompt")}
                </label>
                <Input
                  id="delete-account-confirm"
                  autoComplete="off"
                  value={deleteText}
                  disabled={deleting}
                  placeholder="DELETE"
                  onChange={(e) => setDeleteText(e.target.value)}
                />
              </div>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deleting}>{t("common.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  disabled={deleteText.trim() !== "DELETE" || deleting}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={(event) => {
                    event.preventDefault();
                    void handleDeleteAccount();
                  }}
                >
                  {deleting && <Loader2 className="animate-spin" />}
                  {deleting ? t("settings.deleting") : t("settings.deleteAccountButton")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </section>
    </main>
  );
}
