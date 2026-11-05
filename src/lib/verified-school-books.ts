import { ncertBookUrl, ncertChapterUrl } from "./ebooks";

/**
 * Chapter lists transcribed from NCERT's official prelims/contents PDFs on
 * ncert.nic.in (checked 2026-11-05, editions marked below). The host serves
 * the Reprint 2026-27 files. Never add a chapter list that has not been read
 * from the official source.
 */

export type VerifiedBookPart = { code: string; chapters: number };

export type VerifiedBook = {
  title: string;
  edition: string;
  /** NCERT part codes in official order; single-part books have one entry. */
  parts: VerifiedBookPart[];
  /** Chapter titles in official order across all parts. */
  chapters: string[];
};

const GRADE_8_EDITION = "NCERT · Reprint 2024–25";

export const VERIFIED_GRADE_8_BOOKS: Record<string, VerifiedBook> = {
  mathematics: {
    title: "Mathematics", edition: GRADE_8_EDITION,
    parts: [{ code: "hemh1", chapters: 13 }],
    chapters: ["Rational Numbers", "Linear Equations in One Variable", "Understanding Quadrilaterals", "Data Handling", "Squares and Square Roots", "Cubes and Cube Roots", "Comparing Quantities", "Algebraic Expressions and Identities", "Mensuration", "Exponents and Powers", "Direct and Inverse Proportions", "Factorisation", "Introduction to Graphs"],
  },
  science: {
    title: "Science", edition: GRADE_8_EDITION,
    parts: [{ code: "hesc1", chapters: 13 }],
    chapters: ["Crop Production and Management", "Microorganisms: Friend and Foe", "Coal and Petroleum", "Combustion and Flame", "Conservation of Plants and Animals", "Reproduction in Animals", "Reaching the Age of Adolescence", "Force and Pressure", "Friction", "Sound", "Chemical Effects of Electric Current", "Some Natural Phenomena", "Light"],
  },
};

/** Class 12 core books, verified from the official contents pages (Reprint 2026-27). */
export const VERIFIED_CLASS_12_BOOKS: Record<string, VerifiedBook> = {
  physics: {
    title: "Physics Part I & II", edition: "NCERT · Reprint 2026-27",
    parts: [{ code: "leph1", chapters: 8 }, { code: "leph2", chapters: 6 }],
    chapters: [
      "Electric Charges and Fields",
      "Electrostatic Potential and Capacitance",
      "Current Electricity",
      "Moving Charges and Magnetism",
      "Magnetism and Matter",
      "Electromagnetic Induction",
      "Alternating Current",
      "Electromagnetic Waves",
      "Ray Optics and Optical Instruments",
      "Wave Optics",
      "Dual Nature of Radiation and Matter",
      "Atoms",
      "Nuclei",
      "Semiconductor Electronics: Materials, Devices and Simple Circuits",
    ],
  },
  chemistry: {
    title: "Chemistry Part I & II", edition: "NCERT · Reprint 2026-27",
    parts: [{ code: "lech1", chapters: 5 }, { code: "lech2", chapters: 5 }],
    chapters: [
      "Solutions",
      "Electrochemistry",
      "Chemical Kinetics",
      "The d-and f-Block Elements",
      "Coordination Compounds",
      "Haloalkanes and Haloarenes",
      "Alcohols, Phenols and Ethers",
      "Aldehydes, Ketones and Carboxylic Acids",
      "Amines",
      "Biomolecules",
    ],
  },
  mathematics: {
    title: "Mathematics Part I & II", edition: "NCERT · Reprint 2026-27",
    parts: [{ code: "lemh1", chapters: 6 }, { code: "lemh2", chapters: 7 }],
    chapters: [
      "Relations and Functions",
      "Inverse Trigonometric Functions",
      "Matrices",
      "Determinants",
      "Continuity and Differentiability",
      "Application of Derivatives",
      "Integrals",
      "Application of Integrals",
      "Differential Equations",
      "Vector Algebra",
      "Three Dimensional Geometry",
      "Linear Programming",
      "Probability",
    ],
  },
  biology: {
    title: "Biology", edition: "NCERT · Reprint 2026-27",
    parts: [{ code: "lebo1", chapters: 13 }],
    chapters: [
      "Sexual Reproduction in Flowering Plants",
      "Human Reproduction",
      "Reproductive Health",
      "Principles of Inheritance and Variation",
      "Molecular Basis of Inheritance",
      "Evolution",
      "Human Health and Disease",
      "Microbes in Human Welfare",
      "Biotechnology: Principles and Processes",
      "Biotechnology and its Applications",
      "Organisms and Populations",
      "Ecosystem",
      "Biodiversity and Conservation",
    ],
  },
};

export function verifiedSchoolBook(board: string, grade: number, subject: string, isCustom = false): VerifiedBook | undefined {
  if (isCustom || !["CBSE", "NCERT"].includes(board)) return undefined;
  const normalized = subject.trim().toLowerCase();
  const key =
    normalized === "mathematics" || normalized === "math" || normalized === "maths" ? "mathematics"
    : normalized === "science" ? "science"
    : normalized === "physics" ? "physics"
    : normalized === "chemistry" ? "chemistry"
    : normalized === "biology" ? "biology"
    : undefined;
  if (!key) return undefined;
  if (grade === 8) return VERIFIED_GRADE_8_BOOKS[key];
  if (grade === 12) return VERIFIED_CLASS_12_BOOKS[key];
  return undefined;
}

/** Cover/prelims URL of the book's first part. */
export function verifiedBookUrl(book: VerifiedBook) {
  return ncertBookUrl(book.parts[0].code);
}

/** URL of the PDF file for the n-th chapter (1-based) across all parts. */
export function verifiedChapterFileUrl(book: VerifiedBook, n: number) {
  let k = n;
  for (const part of book.parts) {
    if (k <= part.chapters) return ncertChapterUrl(part.code, k);
    k -= part.chapters;
  }
  return undefined;
}

function normalizeTitle(title: string) { return title.toLowerCase().replace(/[^a-z0-9]/g, ""); }

export function verifiedChapterUrl(book: VerifiedBook, title: string) {
  const index = book.chapters.findIndex((chapter) => normalizeTitle(chapter) === normalizeTitle(title));
  return index < 0 ? undefined : verifiedChapterFileUrl(book, index + 1);
}

export { ncertBookUrl, ncertChapterUrl };
