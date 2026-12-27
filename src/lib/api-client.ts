import { getStoredLanguage } from "@/lib/i18n";

/**
 * fetch() wrapper for app API routes. Attaches the active UI language
 * (`x-app-language`) so AI endpoints answer in the language the learner picked.
 */
export function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (!headers.has("x-app-language")) headers.set("x-app-language", getStoredLanguage());
  return fetch(input, { ...init, headers });
}
