import { expect, test } from "bun:test";
import {
  extractFormulas,
  extractKeywords,
  formatShortsSection,
  formatShortsText,
  generateShortsOffline,
  normalizeShortsContent,
} from "./shorts.ts";

const PHOTOSYNTHESIS = `
# Photosynthesis
Photosynthesis is the process by which green plants make their own food using sunlight, carbon dioxide and water.
It takes place in the chloroplasts, which contain the green pigment chlorophyll.
The overall equation is 6CO2 + 6H2O = C6H12O6 + 6O2.
Light reactions happen in the thylakoids and produce ATP and NADPH.
The Calvin cycle uses ATP and NADPH to fix carbon dioxide into glucose in the stroma.
Chlorophyll absorbs mostly red and blue light and reflects green light.
`;

test("offline extractor pulls notes, mantras, formulas and hacks from notes", () => {
  const kit = generateShortsOffline("Photosynthesis", PHOTOSYNTHESIS);
  expect(kit.title).toBe("Photosynthesis");
  expect(kit.notes.length).toBeGreaterThanOrEqual(3);
  expect(kit.notes.some((n) => /chlorophyll|glucose|chloroplast/i.test(n))).toBe(true);
  expect(kit.mantras.length).toBeGreaterThanOrEqual(2);
  expect(kit.formulas.length).toBeGreaterThanOrEqual(1);
  expect(kit.formulas[0]!.expression).toContain("=");
  expect(kit.hacks.length).toBeGreaterThanOrEqual(3);
  expect(kit.hacks.some((h) => /Active recall/i.test(h))).toBe(true);
});

test("formula extraction handles several equations and drops prose tails", () => {
  const formulas = extractFormulas(
    "Newton's second law: F = ma, where m is mass. Speed formula is speed = distance / time; a² + b² = c².",
  );
  const exprs = formulas.map((f) => f.expression);
  expect(exprs.some((e) => /F\s*=\s*ma/.test(e))).toBe(true);
  expect(exprs.some((e) => /speed\s*=\s*distance\s*\/\s*time/.test(e))).toBe(true);
  expect(exprs.some((e) => /a² \+ b² = c²/.test(e))).toBe(true);
});

test("topic-only offline kit still returns a useful scaffold", () => {
  const kit = generateShortsOffline("Newton's laws of motion");
  expect(kit.notes.length).toBeGreaterThanOrEqual(3);
  expect(kit.formulas).toEqual([]);
  expect(kit.mantras.length).toBeGreaterThanOrEqual(2);
  expect(kit.hacks.length).toBeGreaterThanOrEqual(3);
});

test("normalizeShortsContent keeps AI sections and fills missing ones from fallback", () => {
  const fallback = generateShortsOffline("Photosynthesis", PHOTOSYNTHESIS);
  const merged = normalizeShortsContent(
    {
      title: "Photosynthesis in a flash",
      notes: ["Plants use sunlight to make glucose.", "Chlorophyll absorbs red and blue light."],
      formulas: [{ name: "Balanced equation", expression: "6CO2 + 6H2O = C6H12O6 + 6O2", note: "Overall reaction" }],
      mantras: [],
      hacks: "not-an-array",
    },
    fallback,
  );
  expect(merged.title).toBe("Photosynthesis in a flash");
  expect(merged.notes).toHaveLength(2);
  expect(merged.formulas[0]!.name).toBe("Balanced equation");
  expect(merged.mantras.length).toBe(fallback.mantras.length);
  expect(merged.hacks.length).toBe(fallback.hacks.length);
});

test("keywords and formatting helpers produce readable output", () => {
  expect(extractKeywords("Photosynthesis", PHOTOSYNTHESIS)).toContain("photosynthesis");
  const kit = generateShortsOffline("Photosynthesis", PHOTOSYNTHESIS);
  const text = formatShortsText(kit);
  expect(text).toContain("Short notes");
  expect(text).toContain("Mantras");
  expect(text).toContain("Formulas");
  expect(text).toContain("Hacks");
  expect(formatShortsSection("notes", kit)).toContain("•");
});
