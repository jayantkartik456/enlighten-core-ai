/**
 * CBSE / NCERT e-book + syllabus catalogue.
 *
 * NCERT publishes every textbook as chapter-wise PDFs under a stable code:
 *   https://ncert.nic.in/textbook/pdf/<code><NN>.pdf   → chapter NN
 *   https://ncert.nic.in/textbook/pdf/<code>ps.pdf     → prelims / contents
 * e.g. `jemh1` is Class 10 Mathematics, so chapter 3 is `jemh103.pdf`.
 *
 * Catalogue updated to the latest NCERT editions (verified against NCERT's
 * own textbook pages and the CBSE circular of 28 Jul 2025 "Availability of
 * New Textbooks"): new books for Grade 5 and Grade 8 (2025-26) and Grade 9
 * (2026-27) replace the older titles, which NCERT no longer prescribes.
 * NCERT does not reissue every book each year, so "edition year" applies
 * per book — this list always shows the current prescribed edition.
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

/** Grade → NCERT books available for that class (latest prescribed editions). */
export const NCERT_BY_GRADE: Record<number, EbookEntry[]> = {
  1: [
    {
      subject: "Mathematics",
      emoji: "➗",
      code: "aemh1",
      title: "Joyful Mathematics",
      chapters: 13,
    },
    { subject: "English", emoji: "🔤", code: "aeen1", title: "Mridang", chapters: 10 },
    { subject: "Hindi", emoji: "🇮🇳", code: "aahi1", title: "Sarangi", chapters: 12 },
  ],
  2: [
    {
      subject: "Mathematics",
      emoji: "➗",
      code: "bemh1",
      title: "Joyful Mathematics 2",
      chapters: 12,
    },
    { subject: "English", emoji: "🔤", code: "been1", title: "Mridang 2", chapters: 10 },
    { subject: "Hindi", emoji: "🇮🇳", code: "bhsr1", title: "Sarangi II", chapters: 21 },
  ],
  3: [
    { subject: "Mathematics", emoji: "➗", code: "cemh1", title: "Math Mela", chapters: 14 },
    { subject: "English", emoji: "🔤", code: "ceen1", title: "Santoor", chapters: 10 },
    { subject: "Hindi", emoji: "🇮🇳", code: "chve1", title: "Veena", chapters: 18 },
    {
      subject: "Environmental Studies",
      emoji: "🌱",
      code: "ceev1",
      title: "Our Wondrous World",
      chapters: 12,
    },
  ],
  4: [
    { subject: "Mathematics", emoji: "➗", code: "demh1", title: "Math Magic", chapters: 14 },
    { subject: "English", emoji: "🔤", code: "deen1", title: "Marigold 4", chapters: 10 },
    { subject: "Hindi", emoji: "🇮🇳", code: "dhve1", title: "Veena", chapters: 14 },
    {
      subject: "Environmental Studies",
      emoji: "🌱",
      code: "deap1",
      title: "Looking Around",
      chapters: 27,
    },
  ],
  // Grade 5: new NCF books from 2025-26 (CBSE circular 28 Jul 2025) — Santoor, Math Mela, Veena, Our Wondrous World.
  5: [
    { subject: "Mathematics", emoji: "➗", code: "eemm1", title: "Math Mela", chapters: 15 },
    { subject: "English", emoji: "🔤", code: "eesa1", title: "Santoor", chapters: 10 },
    { subject: "Hindi", emoji: "🇮🇳", code: "ehve1", title: "Veena", chapters: 12 },
    {
      subject: "Environmental Studies",
      emoji: "🌱",
      code: "eeev1",
      title: "Our Wondrous World",
      chapters: 10,
    },
  ],
  6: [
    { subject: "Mathematics", emoji: "➗", code: "femh1", title: "Ganita Prakash", chapters: 10 },
    { subject: "Science", emoji: "🔬", code: "fecu1", title: "Curiosity", chapters: 12 },
    { subject: "English", emoji: "🔤", code: "fepo1", title: "Poorvi", chapters: 12 },
    {
      subject: "Social Science",
      emoji: "🌍",
      code: "fees1",
      title: "Exploring Society: India & Beyond",
      chapters: 14,
    },
    { subject: "Hindi", emoji: "🇮🇳", code: "fhml1", title: "Malhar", chapters: 13 },
  ],
  7: [
    { subject: "Mathematics", emoji: "➗", code: "gemh1", title: "Ganita Prakash 7", chapters: 9 },
    { subject: "Science", emoji: "🔬", code: "gecu1", title: "Curiosity 7", chapters: 13 },
    { subject: "English", emoji: "🔤", code: "gepo1", title: "Poorvi 7", chapters: 10 },
    {
      subject: "Social Science",
      emoji: "🌍",
      code: "gees1",
      title: "Exploring Society 7",
      chapters: 12,
    },
    { subject: "Hindi", emoji: "🇮🇳", code: "ghml1", title: "Malhar", chapters: 10 },
  ],
  // Grade 8: new NCF books from 2025-26 (CBSE circular 28 Jul 2025). Maths and Social Science are in two parts.
  8: [
    {
      subject: "Mathematics",
      emoji: "➗",
      code: "hegp1",
      title: "Ganita Prakash Part I",
      chapters: 7,
    },
    {
      subject: "Mathematics",
      emoji: "➗",
      code: "hegp2",
      title: "Ganita Prakash Part II",
      chapters: 7,
    },
    { subject: "Science", emoji: "🔬", code: "hecu1", title: "Curiosity", chapters: 13 },
    {
      subject: "Social Science",
      emoji: "🌍",
      code: "hees1",
      title: "Exploring Society: India & Beyond Part I",
      chapters: 7,
    },
    {
      subject: "Social Science",
      emoji: "🌍",
      code: "hees2",
      title: "Exploring Society: India & Beyond Part II",
      chapters: 8,
    },
    { subject: "English", emoji: "🔤", code: "hepr1", title: "Poorvi", chapters: 5 },
    { subject: "Hindi", emoji: "🇮🇳", code: "hhml1", title: "Malhar", chapters: 10 },
    { subject: "Sanskrit", emoji: "🕉️", code: "hsde1", title: "Deepakam", chapters: 16 },
    { subject: "Urdu", emoji: "📖", code: "huky1", title: "Khayal", chapters: 14 },
    { subject: "Arts", emoji: "🎨", code: "hekr1", title: "Kriti", chapters: 19 },
    { subject: "Physical Education", emoji: "🏃", code: "heky1", title: "Khel Yatra", chapters: 6 },
    {
      subject: "Vocational Education",
      emoji: "🛠️",
      code: "hekb1",
      title: "Kaushal Bodh",
      chapters: 8,
    },
  ],
  // Grade 9: new NCF-SE books from 2026-27 replace Mathematics, Science, Beehive, Kshitij/Sparsh and the four old Social Science books.
  9: [
    {
      subject: "Mathematics",
      emoji: "➗",
      code: "iemh1",
      title: "Ganita Manjari Part I",
      chapters: 8,
    },
    {
      subject: "Mathematics",
      emoji: "➗",
      code: "iemh2",
      title: "Ganita Manjari Part II",
      chapters: 6,
    },
    { subject: "Science", emoji: "🔬", code: "iesc1", title: "Exploration", chapters: 13 },
    {
      subject: "Social Science",
      emoji: "🌍",
      code: "iest1",
      title: "Understanding Society: India & Beyond Part I",
      chapters: 9,
    },
    {
      subject: "Social Science",
      emoji: "🌍",
      code: "iest2",
      title: "Understanding Society: India & Beyond Part II",
      chapters: 6,
    },
    { subject: "English", emoji: "🔤", code: "iebe1", title: "Kaveri", chapters: 8 },
    { subject: "Hindi", emoji: "🇮🇳", code: "ihga1", title: "Ganga", chapters: 12 },
    { subject: "Sanskrit", emoji: "🕉️", code: "ihsh1", title: "Sharada", chapters: 16 },
  ],
  10: [
    { subject: "Mathematics", emoji: "➗", code: "jemh1", title: "Mathematics", chapters: 14 },
    { subject: "Science", emoji: "🔬", code: "jesc1", title: "Science", chapters: 16 },
    { subject: "English", emoji: "🔤", code: "jeff1", title: "First Flight", chapters: 11 },
    {
      subject: "History",
      emoji: "🏛️",
      code: "jess3",
      title: "India and the Contemporary World II",
      chapters: 5,
    },
    {
      subject: "Geography",
      emoji: "🗺️",
      code: "jess1",
      title: "Contemporary India II",
      chapters: 7,
    },
    {
      subject: "Political Science",
      emoji: "🏛️",
      code: "jess4",
      title: "Democratic Politics II",
      chapters: 5,
    },
    {
      subject: "Economics",
      emoji: "📈",
      code: "jess2",
      title: "Understanding Economic Development",
      chapters: 5,
    },
    { subject: "Hindi", emoji: "🇮🇳", code: "jhks1", title: "Kshitij 2", chapters: 17 },
  ],
  11: [
    {
      subject: "Mathematics",
      emoji: "➗",
      code: "kemh1",
      title: "Mathematics Part I",
      chapters: 8,
    },
    {
      subject: "Mathematics",
      emoji: "➗",
      code: "kemh2",
      title: "Mathematics Part II",
      chapters: 6,
    },
    { subject: "Physics", emoji: "🧲", code: "keph1", title: "Physics Part I", chapters: 8 },
    { subject: "Physics", emoji: "🧲", code: "keph2", title: "Physics Part II", chapters: 6 },
    { subject: "Chemistry", emoji: "⚗️", code: "kech1", title: "Chemistry", chapters: 9 },
    { subject: "Biology", emoji: "🧬", code: "kebo1", title: "Biology", chapters: 19 },
    {
      subject: "Accountancy",
      emoji: "🧾",
      code: "keac1",
      title: "Financial Accounting I",
      chapters: 8,
    },
    {
      subject: "Computer Science",
      emoji: "💻",
      code: "kecs1",
      title: "Computer Science",
      chapters: 11,
    },
    { subject: "English", emoji: "🔤", code: "kehl1", title: "Hornbill", chapters: 8 },
    { subject: "English", emoji: "📖", code: "kesp1", title: "Snapshots", chapters: 5 },
    {
      subject: "Business Studies",
      emoji: "💼",
      code: "kebs1",
      title: "Business Studies",
      chapters: 11,
    },
    {
      subject: "Economics",
      emoji: "📊",
      code: "kest1",
      title: "Statistics for Economics",
      chapters: 9,
    },
    {
      subject: "Economics",
      emoji: "📈",
      code: "keec1",
      title: "Indian Economic Development",
      chapters: 8,
    },
    {
      subject: "Geography",
      emoji: "🗺️",
      code: "kegy2",
      title: "Fundamentals of Physical Geography",
      chapters: 14,
    },
    {
      subject: "Geography",
      emoji: "🌍",
      code: "kegy1",
      title: "India Physical Environment",
      chapters: 6,
    },
    {
      subject: "Geography",
      emoji: "🧭",
      code: "kegy3",
      title: "Practical Work in Geography",
      chapters: 6,
    },
    {
      subject: "History",
      emoji: "🏛️",
      code: "kehs1",
      title: "Themes in World History",
      chapters: 7,
    },
    {
      subject: "Political Science",
      emoji: "⚖️",
      code: "keps2",
      title: "Indian Constitution at Work",
      chapters: 10,
    },
    {
      subject: "Political Science",
      emoji: "🗳️",
      code: "keps1",
      title: "Political Theory",
      chapters: 8,
    },
    { subject: "Psychology", emoji: "🧠", code: "kepy1", title: "Psychology", chapters: 8 },
    {
      subject: "Sociology",
      emoji: "👥",
      code: "kesy1",
      title: "Introducing Sociology",
      chapters: 5,
    },
    {
      subject: "Sociology",
      emoji: "🔍",
      code: "kesy2",
      title: "Understanding Society",
      chapters: 5,
    },
    { subject: "Hindi", emoji: "🇮🇳", code: "khar1", title: "Aroh", chapters: 16 },
    { subject: "Hindi", emoji: "📚", code: "khvt1", title: "Vitan", chapters: 4 },
    {
      subject: "Informatics Practices",
      emoji: "💻",
      code: "keip1",
      title: "Informatics Practices",
      chapters: 8,
    },
  ],
  12: [
    {
      subject: "Mathematics",
      emoji: "➗",
      code: "lemh1",
      title: "Mathematics Part I",
      chapters: 6,
    },
    {
      subject: "Mathematics",
      emoji: "➗",
      code: "lemh2",
      title: "Mathematics Part II",
      chapters: 7,
    },
    { subject: "Physics", emoji: "🧲", code: "leph1", title: "Physics Part I", chapters: 8 },
    { subject: "Physics", emoji: "🧲", code: "leph2", title: "Physics Part II", chapters: 6 },
    { subject: "Chemistry", emoji: "⚗️", code: "lech1", title: "Chemistry Part I", chapters: 5 },
    { subject: "Chemistry", emoji: "⚗️", code: "lech2", title: "Chemistry Part II", chapters: 4 },
    { subject: "Biology", emoji: "🧬", code: "lebo1", title: "Biology", chapters: 13 },
    {
      subject: "Accountancy",
      emoji: "🧾",
      code: "leac1",
      title: "Accountancy Part I",
      chapters: 5,
    },
    {
      subject: "Accountancy",
      emoji: "🧾",
      code: "leac2",
      title: "Accountancy Part II",
      chapters: 5,
    },
    {
      subject: "Computer Science",
      emoji: "💻",
      code: "lecs1",
      title: "Computer Science",
      chapters: 10,
    },
    { subject: "English", emoji: "🔤", code: "lefl1", title: "Flamingo", chapters: 8 },
    { subject: "English", emoji: "📖", code: "levt1", title: "Vistas", chapters: 6 },
    {
      subject: "Business Studies",
      emoji: "💼",
      code: "lebs1",
      title: "Business Studies Part I",
      chapters: 8,
    },
    {
      subject: "Business Studies",
      emoji: "💼",
      code: "lebs2",
      title: "Business Studies Part II",
      chapters: 3,
    },
    {
      subject: "Economics",
      emoji: "📈",
      code: "leec1",
      title: "Introductory Macroeconomics",
      chapters: 6,
    },
    {
      subject: "Geography",
      emoji: "🗺️",
      code: "legy1",
      title: "Fundamentals of Human Geography",
      chapters: 8,
    },
    {
      subject: "Geography",
      emoji: "🌍",
      code: "legy2",
      title: "India People and Economy",
      chapters: 9,
    },
    {
      subject: "Geography",
      emoji: "🧭",
      code: "legy3",
      title: "Practical Work in Geography Part II",
      chapters: 4,
    },
    {
      subject: "History",
      emoji: "🏛️",
      code: "lehs1",
      title: "Themes in Indian History Part I",
      chapters: 3,
    },
    {
      subject: "History",
      emoji: "🏛️",
      code: "lehs2",
      title: "Themes in Indian History Part II",
      chapters: 3,
    },
    {
      subject: "History",
      emoji: "🏛️",
      code: "lehs3",
      title: "Themes in Indian History Part III",
      chapters: 6,
    },
    {
      subject: "Political Science",
      emoji: "🗳️",
      code: "leps1",
      title: "Contemporary World Politics",
      chapters: 7,
    },
    {
      subject: "Political Science",
      emoji: "⚖️",
      code: "leps2",
      title: "Politics in India Since Independence",
      chapters: 8,
    },
    { subject: "Psychology", emoji: "🧠", code: "lepy1", title: "Psychology", chapters: 7 },
    { subject: "Sociology", emoji: "👥", code: "lesy1", title: "Indian Society", chapters: 7 },
    {
      subject: "Sociology",
      emoji: "🔍",
      code: "lesy2",
      title: "Social Change and Development in India",
      chapters: 8,
    },
    { subject: "Hindi", emoji: "🇮🇳", code: "lhar1", title: "Aroh", chapters: 15 },
    { subject: "Hindi", emoji: "📚", code: "lhvt1", title: "Vitan", chapters: 3 },
    {
      subject: "Informatics Practices",
      emoji: "💻",
      code: "leip1",
      title: "Informatics Practices",
      chapters: 7,
    },
  ],
};

/** Best-effort match of a school subject name to its NCERT book for a grade. */
export function bookForSubject(grade: number, subject: string): EbookEntry | undefined {
  const list = NCERT_BY_GRADE[grade] ?? [];
  const norm = subject.trim().replace(/\s+/g, " ").toLowerCase();
  const normalized = norm === "math" || norm === "maths" ? "mathematics" : norm;
  return list.find((book) => book.subject.trim().toLowerCase() === normalized);
}

/** Direct textbook URL for a school subject, falling back to the NCERT library. */
export function subjectBookUrl(grade: number, subject: string) {
  const b = bookForSubject(grade, subject);
  return b ? ncertBookUrl(b.code) : NCERT_LIBRARY;
}

/** Build a chapter PDF URL from an NCERT code and chapter number. */
export function chapterPdfUrl(code: string, chapter: number): string {
  return `${NCERT_BASE}/${code}${String(chapter).padStart(2, "0")}.pdf`;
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
    {
      label: "CBSE academic curriculum & syllabus",
      url: "https://cbseacademic.nic.in/curriculum.html",
    },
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
    {
      label: "Cambridge IGCSE syllabuses & support",
      url: "https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-secondary-2/",
    },
    { label: "Cambridge official website", url: "https://www.cambridgeinternational.org/" },
  ],
  State: [
    { label: "NCERT textbooks (used by many state boards)", url: NCERT_LIBRARY },
    { label: "ePathshala national e-book portal", url: EPATHSHALA },
    { label: "Kerala — Samagra e-resource portal", url: "https://samagra.kite.kerala.gov.in/" },
    { label: "Maharashtra — eBalbharati", url: "https://ebalbharati.in/" },
    { label: "Karnataka — KTBS textbooks", url: "https://ktbs.karnataka.gov.in/" },
  ],
  Other: [{ label: "NCERT textbook library", url: NCERT_LIBRARY }],
};

export function resourcesForBoard(board: string): BoardResource[] {
  return BOARD_RESOURCES[board] ?? BOARD_RESOURCES.Other!;
}

/** True when we can offer real chapter-wise PDFs for this board. */
export function boardHasCatalogue(board: string) {
  return board === "CBSE";
}
