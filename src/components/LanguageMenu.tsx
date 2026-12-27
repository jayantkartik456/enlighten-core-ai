import { useEffect, useState } from "react";
import { Globe } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { LANGUAGES, normalizeLang, useI18n, type LanguageCode } from "@/lib/i18n";
import { loadLanguagePref, persistLanguagePref } from "@/lib/language-pref";

const STORAGE_KEY = "edunova:lang";

/**
 * Top-bar language switcher. Sets the interface language and the
 * `x-app-language` header for AI answers, and remembers the choice on the
 * learner's profile.
 */
export function LanguageMenu({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useI18n();
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getUser();
      const uid = data.user?.id ?? null;
      if (cancelled) return;
      setUserId(uid);
      if (!uid) return;
      // On a device without a local choice yet, adopt the account preference.
      let hasLocal = false;
      try {
        hasLocal = !!localStorage.getItem(STORAGE_KEY);
      } catch {
        hasLocal = false;
      }
      if (hasLocal) return;
      const stored = await loadLanguagePref(uid);
      if (!cancelled && stored) setLang(normalizeLang(stored));
    })();
    return () => {
      cancelled = true;
    };
  }, [setLang]);

  const change = (code: LanguageCode) => {
    setLang(code);
    if (userId) void persistLanguagePref(userId, code);
  };

  return (
    <div className={`relative inline-flex items-center ${className}`}>
      <Globe className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
      <select
        aria-label={t("common.language")}
        title={t("common.language")}
        value={lang}
        onChange={(e) => change(e.target.value as LanguageCode)}
        className="h-9 cursor-pointer appearance-none rounded-full border border-border/60 bg-card/60 py-1 pl-8 pr-3 text-xs font-medium text-foreground outline-none transition hover:bg-hover focus:ring-1 focus:ring-ring"
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} className="bg-background text-foreground">
            {l.native}
          </option>
        ))}
      </select>
    </div>
  );
}
