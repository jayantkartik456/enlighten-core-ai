import { supabase } from "@/integrations/supabase/client";
import { languageLabel, type LanguageCode } from "@/lib/i18n";

const db = supabase as unknown as { from: (table: string) => any };

/** Saves the learner's chosen UI / AI response language on their profile. */
export async function persistLanguagePref(userId: string, code: LanguageCode): Promise<void> {
  if (!userId) return;
  await db
    .from("profiles")
    .update({ language: code, preferred_language: languageLabel(code) })
    .eq("id", userId);
}

/** Reads the account-level language stored on the profile (code or legacy name). */
export async function loadLanguagePref(userId: string): Promise<string | null> {
  const { data } = await db
    .from("profiles")
    .select("language, preferred_language")
    .eq("id", userId)
    .maybeSingle();
  return (data?.language as string | null) || (data?.preferred_language as string | null) || null;
}
