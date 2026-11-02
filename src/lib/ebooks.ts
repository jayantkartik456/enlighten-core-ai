/**
 * CBSE / NCERT e-book + syllabus catalogue.
 *
 * NCERT publishes every textbook as chapter-wise PDFs under a stable code:
 *   https://ncert.nic.in/textbook/pdf/<code><NN>.pdf   → chapter NN
 *   https://ncert.nic.in/textbook/pdf/<code>ps.pdf     → prelims / contents
 * e.g. `jemh1` is Class 10 Mathematics, so chapter 3 is `jemh103.pdf`.
 */

export type EbookEntry = {
  subject: string;
  emoji: string;
  /** NCERT textbook code, e.g. "jemh1" */
  code: string;
  title: string;
  /** number of chapters in the printed book */
  chapters: number;
};

export const NCERT_BASE = "https://ncert.nic.in/textbook/pdf";
export const NCERT_LIBRARY = "https://ncert.nic.in/textbook.php";
export const EPATHSHALA = "https://epathshala.nic.in/";

/** Official CBSE curriculum / syllabus hub, per stage. */
export const CBSE_SYLLABUS: Record<string, string> = {
  primary: "https://cbseacademic.nic.in/curriculum.html",
  middle: "https://cbseacademic.nic.in/curriculum.html",
  secondary: "https://cbseacademic.nic.in/curriculum.html",
  senior: "https://cbseacademic.nic.in/curriculum.html",
};

export function cbseSyllabusUrl(grade: number) {
  if (grade <= 5) return CBSE_SYLLABUS.primary!;
  if (grade <= 8) return CBSE_SYLLABUS.middle!;
  if (grade <= 10) return CBSE_SYLLABUS.secondary!;
  return CBSE_SYLLABUS.senior!;
}

export function ncertBookUrl(code: string) {
  return `${NCERT_BASE}/${code}ps.pdf`;
}

export function ncertChapterUrl(code: string, chapter: number) {
  return `${NCERT_BASE}/${code}${String(chapter).padStart(2, "0")}.pdf`;
}

/** Grade → NCERT books available for that class. */
export const NCERT_BY_GRADE: Record<number, EbookEntry[]> = {
  1: [
    { subject: "Mathematics", emoji: "➗", code: "aemh1", title: "Joyful Mathematics", chapters: 13 },
    { subject: "English", emoji: "🔤", code: "aeen1", title: "Mridang", chapters: 10 },
    { subject: "Hindi", emoji: "🇮🇳", code: "aahi1", title: "Sarangi", chapters: 12 },
  ],
  2: [
    { subject: "Mathematics", emoji: "➗", code: "bemh1", title: "Joyful Mathematics 2", chapters: 12 },
    { subject: "English", emoji: "🔤", code: "been1", title: "Mridang 2", chapters: 10 },
  ],
  3: [
    { subject: "Mathematics", emoji: "➗", code: "cemh1", title: "Maths Mela", chapters: 14 },
    { subject: "English", emoji: "🔤", code: "ceen1", title: "Santoor", chapters: 10 },
    { subject: "Environmental Studies", emoji: "🌱", code: "ceev1", title: "Our Wondrous World", chapters: 12 },
  ],
  4: [
    { subject: "Mathematics", emoji: "➗", code: "demh1", title: "Math Magic", chapters: 14 },
    { subject: "English", emoji: "🔤", code: "deen1", title: "Marigold 4", chapters: 10 },
    { subject: "Environmental Studies", emoji: "🌱", code: "deap1", title: "Looking Around", chapters: 27 },
  ],
  5: [
    { subject: "Mathematics", emoji: "➗", code: "eemh1", title: "Math Magic 5", chapters: 14 },
    { subject: "English", emoji: "🔤", code: "eeen1", title: "Marigold 5", chapters: 10 },
    { subject: "Environmental Studies", emoji: "🌱", code: "eeap1", title: "Looking Around 5", chapters: 22 },
  ],
  6: [
    { subject: "Mathematics", emoji: "➗", code: "femh1", title: "Ganita Prakash", chapters: 10 },
    { subject: "Science", emoji: "🔬", code: "fecu1", title: "Curiosity", chapters: 12 },
    { subject: "English", emoji: "🔤", code: "fepo1", title: "Poorvi", chapters: 12 },
    { subject: "Social Science", emoji: "🌍", code: "fees1", title: "Exploring Society: India & Beyond", chapters: 14 },
    { subject: "Hindi", emoji: "🇮🇳", code: "fhmr1", title: "Malhaar", chapters: 15 },
  ],
  7: [
    { subject: "Mathematics", emoji: "➗", code: "gemh1", title: "Ganita Prakash 7", chapters: 9 },
    { subject: "Science", emoji: "🔬", code: "gecu1", title: "Curiosity 7", chapters: 13 },
    { subject: "English", emoji: "🔤", code: "gepo1", title: "Poorvi 7", chapters: 10 },
    { subject: "Social Science", emoji: "🌍", code: "gees1", title: "Exploring Society 7", chapters: 12 },
    { subject: "Hindi", emoji: "🇮🇳", code: "ghmr1", title: "Malhaar 7", chapters: 14 },
  ],
  8: [
    { subject: "Mathematics", emoji: "➗", code: "hemh1", title: "Mathematics", chapters: 16 },
    { subject: "Science", emoji: "🔬", code: "hesc1", title: "Science", chapters: 18 },
    { subject: "English", emoji: "🔤", code: "hehd1", title: "Honeydew", chapters: 10 },
    { subject: "Social Science", emoji: "🌍", code: "hess3", title: "Social & Political Life III", chapters: 10 },
    { subject: "Hindi", emoji: "🇮🇳", code: "hhvs1", title: "Vasant", chapters: 18 },
  ],
  9: [
    { subject: "Mathematics", emoji: "➗", code: "iemh1", title: "Mathematics", chapters: 15 },
    { subject: "Science", emoji: "🔬", code: "iesc1", title: "Science", chapters: 15 },
    { subject: "English", emoji: "🔤", code: "iebe1", title: "Beehive", chapters: 11 },
    { subject: "Economics", emoji: "📈", code: "iess4", title: "Economics", chapters: 4 },
    { subject: "History", emoji: "🏛️", code: "iess1", title: "India and the Contemporary World I", chapters: 8 },
    { subject: "Hindi", emoji: "🇮🇳", code: "ihks1", title: "Kshitij", chapters: 17 },
  ],
  10: [
    { subject: "Mathematics", emoji: "➗", code: "jemh1", title: "Mathematics", chapters: 15 },
    { subject: "Science", emoji: "🔬", code: "jesc1", title: "Science", chapters: 16 },
    { subject: "English", emoji: "🔤", code: "jeff1", title: "First Flight", chapters: 11 },
    { subject: "History", emoji: "🏛️", code: "jess3", title: "India and the Contemporary World II", chapters: 8 },
    { subject: "Economics", emoji: "📈", code: "jess4", title: "Understanding Economic Development", chapters: 5 },
    { subject: "Hindi", emoji: "🇮🇳", code: "jhks1", title: "Kshitij 2", chapters: 17 },
  ],
  11: [
    { subject: "Mathematics", emoji: "➗", code: "kemh1", title: "Mathematics", chapters: 14 },
    { subject: "Physics", emoji: "🧲", code: "keph1", title: "Physics Part I", chapters: 8 },
    { subject: "Chemistry", emoji: "⚗️", code: "kech1", title: "Chemistry Part I", chapters: 9 },
    { subject: "Biology", emoji: "🧬", code: "kebo1", title: "Biology", chapters: 19 },
    { subject: "Accountancy", emoji: "🧾", code: "keac1", title: "Financial Accounting I", chapters: 8 },
    { subject: "Computer Science", emoji: "💻", code: "kecs1", title: "Computer Science", chapters: 11 },
    { subject: "English", emoji: "🔤", code: "kehl1", title: "Hornbill", chapters: 8 },
  ],
  12: [
    { subject: "Mathematics", emoji: "➗", code: "lemh1", title: "Mathematics Part I", chapters: 6 },
    { subject: "Physics", emoji: "🧲", code: "leph1", title: "Physics Part I", chapters: 8 },
    { subject: "Chemistry", emoji: "⚗️", code: "lech1", title: "Chemistry Part I", chapters: 9 },
    { subject: "Biology", emoji: "🧬", code: "lebo1", title: "Biology", chapters: 16 },
    { subject: "Accountancy", emoji: "🧾", code: "leac1", title: "Accountancy Part I", chapters: 5 },
    { subject: "Computer Science", emoji: "💻", code: "lecs1", title: "Computer Science", chapters: 10 },
    { subject: "English", emoji: "🔤", code: "lefl1", title: "Flamingo", chapters: 8 },
  ],
};

/** Best-effort match of a school subject name to its NCERT book for a grade. */
export function bookForSubject(grade: number, subject: string): EbookEntry | undefined {
  const list = NCERT_BY_GRADE[grade] ?? [];
  const norm = subject.trim().toLowerCase();
  return (
    list.find((b) => b.subject.toLowerCase() === norm) ??
    list.find((b) => norm.includes(b.subject.toLowerCase().split(" ")[0]!)) ??
    list.find((b) => b.subject.toLowerCase().includes(norm))
  );
}

/** Direct textbook URL for a school subject, falling back to the NCERT library. */
export function subjectBookUrl(grade: number, subject: string) {
  const b = bookForSubject(grade, subject);
  return b ? ncertBookUrl(b.code) : NCERT_LIBRARY;
}

/**
 * Official textbook / syllabus access per board.
 *
 * Only CBSE schools are backed by the NCERT chapter-PDF catalogue above
 * (NCERT textbooks are what CBSE prescribes). Every other board gets the
 * board's own official publication portal — we never invent chapter counts,
 * titles or PDF links for boards we don't catalogue.
 */
export type BoardResource = { label: string; url: string };

export const BOARD_RESOURCES: Record<string, BoardResource[]> = {
  CBSE: [
    { label: "NCERT textbook library (all classes)", url: NCERT_LIBRARY },
    { label: "CBSE academic curriculum & syllabus", url: "https://cbseacademic.nic.in/curriculum.html" },
    { label: "ePathshala (NCERT/MHRD e-books)", url: EPATHSHALA },
  ],
  ICSE: [
    { label: "CISCE publications & textbooks list", url: "https://cisce.org/publications.html" },
    { label: "CISCE official website", url: "https://cisce.org/" },
  ],
  IB: [
    { label: "IB programme resources (PYP · MYP · DP)", url: "https://www.ibo.org/programmes/" },
    { label: "IB store (official publications)", url: "https://store.ibo.org/" },
  ],
  Cambridge: [
    { label: "Cambridge IGCSE syllabuses & support", url: "https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-secondary-2/" },
    { label: "Cambridge official website", url: "https://www.cambridgeinternational.org/" },
  ],
  State: [
    { label: "NCERT textbooks (used by many state boards)", url: NCERT_LIBRARY },
    { label: "ePathshala national e-book portal", url: EPATHSHALA },
    { label: "Kerala — Samagra e-resource portal", url: "https://samagra.kite.kerala.gov.in/" },
    { label: "Maharashtra — eBalbharati", url: "https://ebalbharati.in/" },
    { label: "Karnataka — KTBS textbooks", url: "https://ktbs.karnataka.gov.in/" },
  ],
  Other: [
    { label: "NCERT textbook library", url: NCERT_LIBRARY },
  ],
};

export function resourcesForBoard(board: string): BoardResource[] {
  return BOARD_RESOURCES[board] ?? BOARD_RESOURCES.Other!;
}

/** True when we can offer real chapter-wise PDFs for this board. */
export function boardHasCatalogue(board: string) {
  return board === "CBSE";
}
