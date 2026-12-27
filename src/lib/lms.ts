import { supabase } from "@/integrations/supabase/client";
import { chaptersFor, subjectsFor, type SubjectSeed } from "./curriculum";

/** Untyped table access for the LMS tables (generated types lag migrations). */
export const sb = supabase as unknown as {
  from: (t: string) => any;
  rpc: (fn: string, args?: Record<string, unknown>) => any;
  storage: typeof supabase.storage;
  auth: typeof supabase.auth;
};


export async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
}

export async function aiPost(path: string, body: unknown): Promise<Response> {
  const { apiFetch } = await import("@/lib/api-client");
  return apiFetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify(body),
  });
}

export function randomCode(len = 6) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < len; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

/**
 * Creates a grade, its board-standard subjects, and every chapter for each
 * subject. Real database rows — nothing mocked.
 */
export async function generateGradeCurriculum(opts: {
  schoolId: string;
  board: string;
  grade: number;
  stream?: string | null;
  enabled?: string[];
  extra?: string[];
}) {
  const { schoolId, board, grade, stream } = opts;

  const { data: gradeRow, error: gErr } = await sb
    .from("school_grades")
    .insert({ school_id: schoolId, grade_level: grade, stream: stream || null })
    .select()
    .single();
  if (gErr) throw gErr;

  const seeds: SubjectSeed[] = subjectsFor(board, grade, stream);
  const chosen = opts.enabled
    ? seeds.filter((s) => opts.enabled!.includes(s.name))
    : seeds.filter((s) => !s.optional);
  const custom: SubjectSeed[] = (opts.extra ?? []).map((name) => ({
    name,
    emoji: "✨",
  }));

  const subjectRows = [...chosen, ...custom].map((s, i) => ({
    school_id: schoolId,
    grade_id: gradeRow.id,
    name: s.name,
    emoji: s.emoji,
    is_custom: !!custom.find((c) => c.name === s.name),
    book_url: s.bookUrl ?? null,
    sort_order: i,
  }));

  const { data: subjects, error: sErr } = await sb.from("subjects").insert(subjectRows).select();
  if (sErr) throw sErr;

  const chapterRows = (subjects ?? []).flatMap((sub: any) =>
    chaptersFor(grade, sub.name).map((title: string, idx: number) => ({
      subject_id: sub.id,
      school_id: schoolId,
      chapter_number: idx + 1,
      title,
      book_url: sub.book_url,
    })),
  );
  if (chapterRows.length) {
    const { error: cErr } = await sb.from("chapters").insert(chapterRows);
    if (cErr) throw cErr;
  }

  return { gradeId: gradeRow.id as string, subjects: subjects ?? [] };
}

export async function notify(userIds: string[], title: string, body: string, link?: string) {
  if (!userIds.length) return;
  await sb.from("notifications").insert(
    userIds.map((user_id) => ({ user_id, title, body, link: link ?? null })),
  );
}

export function pct(n: number, d: number) {
  if (!d) return 0;
  return Math.round((n / d) * 100);
}

export function gradeFromPct(p: number) {
  if (p >= 91) return "A1";
  if (p >= 81) return "A2";
  if (p >= 71) return "B1";
  if (p >= 61) return "B2";
  if (p >= 51) return "C1";
  if (p >= 41) return "C2";
  if (p >= 33) return "D";
  return "E";
}

export function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]!);
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}

export function downloadFile(name: string, content: string, type = "text/csv") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
