/**
 * Study "shorts" — bite-size revision kits (short notes, mantras, formulas, hacks).
 *
 * `generateShortsOffline` is a deterministic extractive generator used when no AI
 * provider is configured (or as a fallback if an AI call fails). It never invents
 * facts beyond the learner's notes: notes/mantras come from the supplied text and
 * memory hacks are generic study techniques tailored to the topic.
 */

export interface ShortsFormula {
  name: string;
  expression: string;
  note?: string;
}

export interface ShortsContent {
  title: string;
  summary: string;
  notes: string[];
  mantras: string[];
  formulas: ShortsFormula[];
  hacks: string[];
}

const STOP_WORDS = new Set(
  `a an the and or but if then than that this these those of in on at to for from by with without into onto over under about above below is are was were be been being am do does did done have has had having will would shall should can could may might must not no nor so as it its it's they them their there here we our us you your i me my he she his her him who whom which what when where why how all any each every both few more most other some such only own same too very just also than then once again further while during before after between through because until against among across`.split(
    /\s+/,
  ),
);

const MATH_SYMBOLS = /[=²³√π∆θΔΣ∑≤≥≠≈×÷·^+\-*/()]|\b(sin|cos|tan|log|ln|lim)\b/i;

function cleanText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/\*([^*\n]+)\*/g, "$1")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/^\s*\d+[.)]\s+/gm, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}

function trimSentence(s: string, max = 220): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 60 ? lastSpace : cut.length).replace(/[,;:.\s]+$/, "")}…`;
}

function splitSentences(text: string): string[] {
  const out: string[] = [];
  for (const block of text.split(/\n+/)) {
    const line = block.trim();
    if (!line) continue;
    const parts = line.split(/(?<=[.!?])\s+(?=[A-Z0-9"'(\[])/);
    for (const part of parts) {
      const s = part.trim();
      if (s.length >= 12) out.push(s);
    }
  }
  return out;
}

export function extractKeywords(topic: string, source: string, limit = 5): string[] {
  const counts = new Map<string, number>();
  const text = `${topic} ${topic} ${source}`.toLowerCase();
  for (const raw of text.match(/[a-z][a-z'-]{3,}/g) ?? []) {
    const w = raw.replace(/^['-]+|['-]+$/g, "");
    if (w.length < 4 || STOP_WORDS.has(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  // Prefer words that also appear in the topic.
  const topicWords = new Set(
    (topic.toLowerCase().match(/[a-z][a-z'-]{3,}/g) ?? []).filter((w) => !STOP_WORDS.has(w)),
  );
  return [...counts.entries()]
    .sort((a, b) => {
      const ta = topicWords.has(a[0]) ? 2 : 0;
      const tb = topicWords.has(b[0]) ? 2 : 0;
      return tb + b[1] - (ta + a[1]) || (b[0].length > a[0].length ? 1 : -1);
    })
    .map(([w]) => w)
    .filter((w, i, arr) => arr.findIndex((x) => x.startsWith(w.slice(0, 5))) === i)
    .slice(0, limit);
}

function titleCase(s: string): string {
  return s.replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

/** Pull equations such as "F = ma", "a² + b² = c²", "speed = distance / time". */
export function extractFormulas(source: string): ShortsFormula[] {
  const found: ShortsFormula[] = [];
  const seen = new Set<string>();
  const cleaned = cleanText(source);

  const fragments = cleaned
    .split(/[\n;]+|(?<=[.!?])\s+/)
    .flatMap((line) => line.split(/,\s+(?=[^,=]{1,30}=)/))
    .map((f) => f.trim())
    .filter((f) => f.length >= 3 && f.length <= 140 && f.includes("="));

  for (const rawFrag of fragments) {
    const frag = rawFrag.replace(/^.*:\s*(?=[^:=]{1,30}=)/, "").trim();
    const eq = frag.indexOf("=");
    if (eq <= 0) continue;
    let left = frag.slice(0, eq).trim();
    let right = frag.slice(eq + 1).trim();
    // Drop leading lead-in words like "The overall equation is ..." / "Speed formula is speed".
    left = left
      .replace(/^.*\b(?:formula|equation|reaction|law|rule|identity|relation)\s+(?:is|are|for|of)\s+/i, "")
      .replace(/^.*\b(?:formula|equation|reaction|law|rule|identity|relation)\s*:\s*/i, "")
      .replace(/^(the\s+)?(formula|equation|law|rule|identity|relation)\s*(for|of|:)?\s*/i, "")
      .replace(/^[^A-Za-z0-9Α-ω∆θΔ√π]+/, "")
      .replace(/^(is|are|was|were|be|equals?|gives?|means?)\s+/i, "")
      .replace(/[,;]+$/, "")
      .trim();
    // Trim trailing commas / prose after the equation ("... where m is mass").
    right = right
      .replace(/\s+(where|with|and|so|thus|hence|because)\b.*$/i, "")
      .replace(/[.;]+$/, "")
      .replace(/,\s*$/, "")
      .trim();
    if (!left || !right || right.length > 90) continue;
    const expression = `${left} = ${right}`;
    if (seen.has(expression.toLowerCase())) continue;
    const looksMath = MATH_SYMBOLS.test(expression) || /^[A-Za-zΔθ][A-Za-z0-9_\s²³'′]*$/.test(left);
    if (!looksMath) continue;
    seen.add(expression.toLowerCase());
    const label = /^[A-Za-zΑ-ωΔθ][A-Za-z0-9_\s²³'′]{0,18}$/.test(left) ? `Formula · ${left}` : "Formula";
    found.push({
      name: label,
      expression,
      note: frag.length > expression.length + 8 ? trimSentence(frag, 140) : undefined,
    });
    if (found.length >= 8) break;
  }
  return found;
}

function definitionToMantra(sentence: string): string {
  const s = sentence.replace(/\s+/g, " ").trim().replace(/[.]$/, "");
  const m = /^(.{2,48}?)\s+(?:is|are|means|refers to|is defined as|is called)\s+(.{6,110})$/i.exec(s);
  if (m) return `${m[1].trim()} = ${m[2].trim().replace(/[.]$/, "")}.`;
  return `${s.replace(/[.]+$/, "")}.`;
}

function scoreSentence(sentence: string, topicWords: Set<string>): number {
  let score = 0;
  const len = sentence.length;
  if (len >= 40 && len <= 200) score += 3;
  else if (len < 40) score += 1;
  else if (len <= 280) score += 1;
  if (/\b(is|are|means|refers to|defined as|called|consists of|includes|contains|equals?)\b/i.test(sentence))
    score += 3;
  if (/\d/.test(sentence)) score += 1;
  if (sentence.includes("=") || /\b(formula|equation|law|theorem)\b/i.test(sentence)) score += 2;
  const lower = sentence.toLowerCase();
  for (const w of topicWords) if (w.length > 3 && lower.includes(w)) score += 2;
  if (/\?\s*$/.test(sentence)) score -= 2;
  if (/^(for example|e\.g\.|for instance|such as)/i.test(sentence)) score -= 1;
  return score;
}

function dedupeSimilar(items: string[], max: number): string[] {
  const out: string[] = [];
  for (const item of items) {
    const norm = item.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!norm) continue;
    if (out.some((o) => o.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() === norm)) continue;
    const words = new Set(norm.split(" "));
    const nearDup = out.some((o) => {
      const ow = new Set(o.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" "));
      let shared = 0;
      for (const w of words) if (ow.has(w)) shared++;
      return shared / Math.max(words.size, ow.size) > 0.82;
    });
    if (nearDup) continue;
    out.push(item);
    if (out.length >= max) break;
  }
  return out;
}

function topicScaffoldNotes(topic: string): string[] {
  const t = topic.trim() || "this topic";
  return [
    `${titleCase(t)} — write a one-sentence definition in your own words.`,
    `List the 3–5 key parts, stages or terms that make up ${t}.`,
    `Note one real-world example or application of ${t}.`,
    `Prepare one "explain why" and one "apply it" exam question on ${t}.`,
  ];
}

function buildMantras(topic: string, topNotes: string[], keywords: string[]): string[] {
  const t = topic.trim() || "this topic";
  const mantras: string[] = [];
  const candidates = topNotes.filter((n) => !n.includes("=") && !/\b(equation|formula)\b/i.test(n));
  for (const note of candidates.slice(0, 3)) {
    const m = /^(.{2,48}?)\s+(?:is|are|means|refers to|is defined as|is called)\s+(.{6,110})$/i.exec(
      note.replace(/[.]$/, ""),
    );
    if (m) mantras.push(definitionToMantra(note));
    if (mantras.length >= 2) break;
  }
  if (!mantras.length && candidates[0] && candidates[0].length > 30) {
    mantras.push(definitionToMantra(candidates[0]));
  }
  if (keywords[0]) {
    mantras.push(`Spot "${keywords[0]}" in the question → it unlocks the answer on ${t}.`);
  }
  mantras.push(`Learn ${t} in three beats: define → connect → apply.`);
  return dedupeSimilar(
    mantras.filter((m) => m.length >= 12),
    4,
  );
}

function buildHacks(topic: string, keywords: string[]): string[] {
  const t = topic.trim() || "this topic";
  const hacks: string[] = [];
  const mnemonicWords = keywords.filter((w) => /^[a-z]/i.test(w)).slice(0, 4);
  if (mnemonicWords.length >= 3) {
    const acronym = mnemonicWords.map((w) => w[0].toUpperCase()).join("");
    hacks.push(`Mnemonic ${acronym}: ${mnemonicWords.map(titleCase).join(" → ")}.`);
  }
  hacks.push(`Active recall: close your notes and write the 3 biggest ideas about ${t} from memory.`);
  hacks.push("Spaced repetition: review this set after 1 day, 3 days, then 7 days.");
  hacks.push(`Teach-back: explain ${t} out loud in 2 simple sentences, as if to a classmate.`);
  hacks.push("Turn each short note into a question flashcard and quiz yourself.");
  return dedupeSimilar(hacks, 5);
}

/** Deterministic offline extractor used when no AI provider is available. */
export function generateShortsOffline(topicInput: string, sourceInput = ""): ShortsContent {
  const topic = topicInput.replace(/\s+/g, " ").trim().slice(0, 120) || "Quick study topic";
  const source = cleanText(sourceInput.slice(0, 16000));
  const formulas = extractFormulas(source);
  const keywords = extractKeywords(topic, source);

  let notes: string[] = [];
  if (source) {
    const sentences = splitSentences(source);
    const topicWords = new Set(
      `${topic.toLowerCase()} ${keywords.join(" ")}`.match(/[a-z]{4,}/g) ?? [],
    );
    const ranked = sentences
      .map((s, i) => ({ s, i, score: scoreSentence(s, topicWords) - i * 0.001 }))
      .filter((x) => !x.s.includes("=") || x.s.length > 24)
      .sort((a, b) => b.score - a.score);
    notes = dedupeSimilar(
      ranked.map((r) => trimSentence(r.s.replace(/^[-–—:]\s*/, ""), 190)),
      7,
    );
    if (notes.length < 3 && formulas.length) {
      notes.push(`Key formula: ${formulas[0].expression}`);
    }
    if (notes.length < 3) notes = [...notes, ...topicScaffoldNotes(topic).slice(0, 4 - notes.length)];
  } else {
    notes = topicScaffoldNotes(topic);
  }

  const mantras = buildMantras(topic, notes, keywords);
  const hacks = buildHacks(topic, keywords);
  const summary = source
    ? trimSentence(
        notes.slice(0, 2).join(" ") ||
          `${topic}: a quick revision kit extracted from your notes.`,
        240,
      )
    : `A quick-study scaffold for ${topic}. Paste your notes to get specific facts, formulas and mantras.`;

  return {
    title: topic,
    summary,
    notes,
    mantras,
    formulas,
    hacks,
  };
}

function asStringArray(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (typeof item === "string" && item.trim()) out.push(trimSentence(item, 260));
    if (out.length >= max) break;
  }
  return out;
}

/** Normalise AI JSON (or partial AI output) into a complete ShortsContent. */
export function normalizeShortsContent(raw: unknown, fallback: ShortsContent): ShortsContent {
  const obj = (raw ?? {}) as Record<string, unknown>;
  const str = (v: unknown, fb: string, max = 320) =>
    typeof v === "string" && v.trim() ? trimSentence(v, max) : fb;

  let formulas: ShortsFormula[] = [];
  if (Array.isArray(obj.formulas)) {
    formulas = obj.formulas
      .map((f): ShortsFormula | null => {
        if (typeof f === "string" && f.includes("=")) return { name: "Formula", expression: f.trim() };
        if (!f || typeof f !== "object") return null;
        const rec = f as Record<string, unknown>;
        const expression =
          typeof rec.expression === "string"
            ? rec.expression.trim()
            : typeof rec.formula === "string"
              ? rec.formula.trim()
              : "";
        if (!expression) return null;
        const out: ShortsFormula = {
          name: typeof rec.name === "string" && rec.name.trim() ? rec.name.trim().slice(0, 80) : "Formula",
          expression: expression.slice(0, 160),
        };
        if (typeof rec.note === "string" && rec.note.trim()) out.note = rec.note.trim().slice(0, 180);
        else if (typeof rec.when === "string" && rec.when.trim()) out.note = rec.when.trim().slice(0, 180);
        return out;
      })
      .filter((f): f is ShortsFormula => f !== null)
      .slice(0, 10);
  } else {
    formulas = fallback.formulas;
  }

  const notes = asStringArray(obj.notes, 10);
  const mantras = asStringArray(obj.mantras, 6);
  const hacks = asStringArray(obj.hacks, 8);

  return {
    title: str(obj.title, fallback.title, 120),
    summary: str(obj.summary, fallback.summary, 480),
    notes: notes.length ? notes : fallback.notes,
    mantras: mantras.length ? mantras : fallback.mantras,
    formulas,
    hacks: hacks.length ? hacks : fallback.hacks,
  };
}

export function formatShortsText(content: ShortsContent): string {
  const lines: string[] = [];
  lines.push(`📌 ${content.title}`);
  if (content.summary) lines.push(content.summary);
  const section = (heading: string, items: string[]) => {
    if (!items.length) return;
    lines.push("", heading, ...items.map((i) => `• ${i}`));
  };
  section("⚡ Short notes", content.notes);
  section("🧠 Mantras", content.mantras);
  section(
    "🧮 Formulas",
    content.formulas.map((f) => `${f.name}: ${f.expression}${f.note ? ` — ${f.note}` : ""}`),
  );
  section("🚀 Hacks", content.hacks);
  return lines.join("\n");
}

export function formatShortsSection(key: "notes" | "mantras" | "formulas" | "hacks", content: ShortsContent): string {
  if (key === "formulas")
    return content.formulas.map((f) => `${f.name}: ${f.expression}${f.note ? ` — ${f.note}` : ""}`).join("\n");
  return content[key].map((i) => `• ${i}`).join("\n");
}
