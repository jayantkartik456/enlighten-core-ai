import { ncertBookUrl, ncertChapterUrl } from "./ebooks";

// Titles/order transcribed from NCERT's official prelims PDFs, checked 2026-11-03.
// The host currently serves the 2024–25 reprints; do not label them current syllabus.
export const VERIFIED_GRADE_8_BOOKS = {
  mathematics: {
    title: "Mathematics", code: "hemh1", edition: "NCERT · Reprint 2024–25",
    chapters: ["Rational Numbers", "Linear Equations in One Variable", "Understanding Quadrilaterals", "Data Handling", "Squares and Square Roots", "Cubes and Cube Roots", "Comparing Quantities", "Algebraic Expressions and Identities", "Mensuration", "Exponents and Powers", "Direct and Inverse Proportions", "Factorisation", "Introduction to Graphs"],
  },
  science: {
    title: "Science", code: "hesc1", edition: "NCERT · Reprint 2024–25",
    chapters: ["Crop Production and Management", "Microorganisms: Friend and Foe", "Coal and Petroleum", "Combustion and Flame", "Conservation of Plants and Animals", "Reproduction in Animals", "Reaching the Age of Adolescence", "Force and Pressure", "Friction", "Sound", "Chemical Effects of Electric Current", "Some Natural Phenomena", "Light"],
  },
};

export function verifiedSchoolBook(board: string, grade: number, subject: string, isCustom = false) {
  if (isCustom || !["CBSE", "NCERT"].includes(board) || grade !== 8) return undefined;
  const normalized = subject.trim().toLowerCase();
  if (normalized === "mathematics" || normalized === "math" || normalized === "maths") return VERIFIED_GRADE_8_BOOKS.mathematics;
  if (normalized === "science") return VERIFIED_GRADE_8_BOOKS.science;
  return undefined;
}

function normalizeTitle(title: string) { return title.toLowerCase().replace(/[^a-z0-9]/g, ""); }

export function verifiedChapterUrl(book: { code: string; chapters: string[] }, title: string) {
  const index = book.chapters.findIndex((chapter) => normalizeTitle(chapter) === normalizeTitle(title));
  return index < 0 ? undefined : ncertChapterUrl(book.code, index + 1);
}

export { ncertBookUrl, ncertChapterUrl };