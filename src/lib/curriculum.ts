/**
 * Board-aware curriculum catalog.
 * Drives automatic grade → stream → subject → chapter generation for School Mode.
 */

export const BOARDS = [
  { code: "CBSE", label: "CBSE", detail: "Central Board of Secondary Education (India)" },
  { code: "ICSE", label: "ICSE / CISCE", detail: "Council for the Indian School Certificate" },
  { code: "IB", label: "IB", detail: "International Baccalaureate (PYP/MYP/DP)" },
  { code: "Cambridge", label: "Cambridge", detail: "Cambridge Assessment (IGCSE / A-Level)" },
  { code: "State", label: "State Board", detail: "Regional state board syllabus" },
  { code: "Other", label: "Custom School", detail: "Build your own curriculum from scratch" },
] as const;

export type BoardCode = (typeof BOARDS)[number]["code"];

export const STREAMS = [
  { code: "Science", label: "Science", detail: "Physics · Chemistry · Maths / Biology" },
  { code: "Commerce", label: "Commerce", detail: "Accountancy · Business · Economics" },
  { code: "Arts", label: "Arts / Humanities", detail: "History · Political Science · Psychology" },
  { code: "Custom", label: "Custom", detail: "Pick your own subject mix" },
] as const;

export const GRADES = Array.from({ length: 12 }, (_, i) => i + 1);

export const NCERT_BOOKS = "https://ncert.nic.in/textbook.php";

export type SubjectSeed = {
  name: string;
  emoji: string;
  optional?: boolean;
  book?: string;
  bookUrl?: string;
};

const PRIMARY: SubjectSeed[] = [
  { name: "Mathematics", emoji: "➗" },
  { name: "English", emoji: "🔤" },
  { name: "Environmental Studies", emoji: "🌱" },
  { name: "Hindi", emoji: "🇮🇳", optional: true },
  { name: "General Knowledge", emoji: "🧠", optional: true },
  { name: "Art & Craft", emoji: "🎨", optional: true },
];

const MIDDLE: SubjectSeed[] = [
  { name: "Mathematics", emoji: "➗" },
  { name: "Science", emoji: "🔬" },
  { name: "English", emoji: "🔤" },
  { name: "Social Science", emoji: "🌍" },
  { name: "Hindi", emoji: "🇮🇳", optional: true },
  { name: "Sanskrit", emoji: "📜", optional: true },
  { name: "Computer Science", emoji: "💻" },
  { name: "General Knowledge", emoji: "🧠", optional: true },
];

const SECONDARY: SubjectSeed[] = [
  { name: "Mathematics", emoji: "➗" },
  { name: "Science", emoji: "🔬" },
  { name: "English", emoji: "🔤" },
  { name: "Social Science", emoji: "🌍" },
  { name: "Hindi", emoji: "🇮🇳", optional: true },
  { name: "Computer Applications", emoji: "💻", optional: true },
];

const SCIENCE_STREAM: SubjectSeed[] = [
  { name: "Physics", emoji: "🧲" },
  { name: "Chemistry", emoji: "⚗️" },
  { name: "Mathematics", emoji: "➗" },
  { name: "Biology", emoji: "🧬", optional: true },
  { name: "Computer Science", emoji: "💻", optional: true },
  { name: "English Core", emoji: "🔤" },
  { name: "Physical Education", emoji: "🏃", optional: true },
];

const COMMERCE_STREAM: SubjectSeed[] = [
  { name: "Accountancy", emoji: "📒" },
  { name: "Business Studies", emoji: "🏢" },
  { name: "Economics", emoji: "📈" },
  { name: "Mathematics", emoji: "➗", optional: true },
  { name: "English Core", emoji: "🔤" },
  { name: "Entrepreneurship", emoji: "🚀", optional: true },
];

const ARTS_STREAM: SubjectSeed[] = [
  { name: "History", emoji: "🏛️" },
  { name: "Political Science", emoji: "🗳️" },
  { name: "Geography", emoji: "🗺️" },
  { name: "Psychology", emoji: "🧠", optional: true },
  { name: "Sociology", emoji: "👥", optional: true },
  { name: "English Core", emoji: "🔤" },
];

const IB_MYP: SubjectSeed[] = [
  { name: "Mathematics", emoji: "➗" },
  { name: "Sciences", emoji: "🔬" },
  { name: "Language & Literature", emoji: "🔤" },
  { name: "Individuals & Societies", emoji: "🌍" },
  { name: "Design", emoji: "🛠️" },
  { name: "Arts", emoji: "🎨", optional: true },
  { name: "Physical & Health Education", emoji: "🏃", optional: true },
];

const CAMBRIDGE_LOWER: SubjectSeed[] = [
  { name: "Cambridge Mathematics", emoji: "➗" },
  { name: "Cambridge Science", emoji: "🔬" },
  { name: "Cambridge English", emoji: "🔤" },
  { name: "Global Perspectives", emoji: "🌍" },
  { name: "ICT Starters", emoji: "💻", optional: true },
];

const CAMBRIDGE_IGCSE: SubjectSeed[] = [
  { name: "IGCSE Mathematics", emoji: "➗" },
  { name: "IGCSE Physics", emoji: "🧲" },
  { name: "IGCSE Chemistry", emoji: "⚗️" },
  { name: "IGCSE Biology", emoji: "🧬", optional: true },
  { name: "IGCSE English", emoji: "🔤" },
  { name: "IGCSE Computer Science", emoji: "💻", optional: true },
  { name: "IGCSE Business Studies", emoji: "🏢", optional: true },
];

export function streamRequired(grade: number) {
  return grade >= 11;
}

/** Subjects auto-generated for a board + grade (+ stream for 11-12). */
export function subjectsFor(board: string, grade: number, stream?: string | null): SubjectSeed[] {
  const withBooks = (list: SubjectSeed[]) =>
    list.map((s) => ({ ...s, bookUrl: board === "CBSE" || board === "State" ? NCERT_BOOKS : undefined }));

  if (grade >= 11) {
    const base =
      stream === "Commerce"
        ? COMMERCE_STREAM
        : stream === "Arts"
          ? ARTS_STREAM
          : stream === "Custom"
            ? [{ name: "English Core", emoji: "🔤" }]
            : SCIENCE_STREAM;
    if (board === "Cambridge") return CAMBRIDGE_IGCSE;
    if (board === "IB") return [...base, { name: "Theory of Knowledge", emoji: "💭" }];
    return withBooks(base);
  }

  if (board === "IB") return grade <= 5 ? PRIMARY : IB_MYP;
  if (board === "Cambridge") return grade <= 8 ? CAMBRIDGE_LOWER : CAMBRIDGE_IGCSE;
  if (board === "Other") return [{ name: "Homeroom", emoji: "🏫" }];

  if (grade <= 5) return withBooks(PRIMARY);
  if (grade <= 8) return withBooks(MIDDLE);
  return withBooks(SECONDARY);
}

/** Real NCERT chapter lists for the highest-traffic CBSE subjects. */
const NCERT_CHAPTERS: Record<string, string[]> = {
  "6|Mathematics": [
    "Knowing Our Numbers", "Whole Numbers", "Playing with Numbers", "Basic Geometrical Ideas",
    "Understanding Elementary Shapes", "Integers", "Fractions", "Decimals", "Data Handling",
    "Mensuration", "Algebra", "Ratio and Proportion",
  ],
  "6|Science": [
    "Components of Food", "Sorting Materials into Groups", "Separation of Substances",
    "Getting to Know Plants", "Body Movements", "The Living Organisms and Their Surroundings",
    "Motion and Measurement of Distances", "Light, Shadows and Reflections", "Electricity and Circuits",
    "Fun with Magnets", "Water", "Air Around Us",
  ],
  "7|Mathematics": [
    "Integers", "Fractions and Decimals", "Data Handling", "Simple Equations", "Lines and Angles",
    "The Triangle and Its Properties", "Comparing Quantities", "Rational Numbers",
    "Perimeter and Area", "Algebraic Expressions", "Exponents and Powers", "Symmetry",
    "Visualising Solid Shapes",
  ],
  "7|Science": [
    "Nutrition in Plants", "Nutrition in Animals", "Heat", "Acids, Bases and Salts",
    "Physical and Chemical Changes", "Respiration in Organisms", "Transportation in Animals and Plants",
    "Reproduction in Plants", "Motion and Time", "Electric Current and Its Effects", "Light",
    "Forests: Our Lifeline", "Wastewater Story",
  ],
  "8|Mathematics": [
    "Rational Numbers", "Linear Equations in One Variable", "Understanding Quadrilaterals",
    "Data Handling", "Squares and Square Roots", "Cubes and Cube Roots", "Comparing Quantities",
    "Algebraic Expressions and Identities", "Mensuration", "Exponents and Powers",
    "Direct and Inverse Proportions", "Factorisation", "Introduction to Graphs",
  ],
  "8|Science": [
    "Crop Production and Management", "Microorganisms: Friend and Foe", "Coal and Petroleum",
    "Combustion and Flame", "Conservation of Plants and Animals", "Cell — Structure and Functions",
    "Reproduction in Animals", "Reaching the Age of Adolescence", "Force and Pressure", "Friction",
    "Sound", "Chemical Effects of Electric Current", "Some Natural Phenomena", "Light",
  ],
  "9|Mathematics": [
    "Number Systems", "Polynomials", "Coordinate Geometry", "Linear Equations in Two Variables",
    "Introduction to Euclid's Geometry", "Lines and Angles", "Triangles", "Quadrilaterals",
    "Circles", "Heron's Formula", "Surface Areas and Volumes", "Statistics",
  ],
  "9|Science": [
    "Matter in Our Surroundings", "Is Matter Around Us Pure", "Atoms and Molecules",
    "Structure of the Atom", "The Fundamental Unit of Life", "Tissues", "Motion",
    "Force and Laws of Motion", "Gravitation", "Work and Energy", "Sound",
    "Improvement in Food Resources",
  ],
  "10|Mathematics": [
    "Real Numbers", "Polynomials", "Pair of Linear Equations in Two Variables",
    "Quadratic Equations", "Arithmetic Progressions", "Triangles", "Coordinate Geometry",
    "Introduction to Trigonometry", "Some Applications of Trigonometry", "Circles",
    "Areas Related to Circles", "Surface Areas and Volumes", "Statistics", "Probability",
  ],
  "10|Science": [
    "Chemical Reactions and Equations", "Acids, Bases and Salts", "Metals and Non-metals",
    "Carbon and Its Compounds", "Life Processes", "Control and Coordination",
    "How do Organisms Reproduce?", "Heredity", "Light — Reflection and Refraction",
    "The Human Eye and the Colourful World", "Electricity", "Magnetic Effects of Electric Current",
    "Our Environment",
  ],
  "10|Social Science": [
    "The Rise of Nationalism in Europe", "Nationalism in India", "The Making of a Global World",
    "Print Culture and the Modern World", "Resources and Development", "Forest and Wildlife Resources",
    "Water Resources", "Agriculture", "Minerals and Energy Resources", "Manufacturing Industries",
    "Power Sharing", "Federalism", "Political Parties", "Development", "Sectors of the Indian Economy",
    "Money and Credit", "Globalisation and the Indian Economy",
  ],
  "11|Physics": [
    "Units and Measurements", "Motion in a Straight Line", "Motion in a Plane", "Laws of Motion",
    "Work, Energy and Power", "System of Particles and Rotational Motion", "Gravitation",
    "Mechanical Properties of Solids", "Mechanical Properties of Fluids", "Thermal Properties of Matter",
    "Thermodynamics", "Kinetic Theory", "Oscillations", "Waves",
  ],
  "11|Chemistry": [
    "Some Basic Concepts of Chemistry", "Structure of Atom",
    "Classification of Elements and Periodicity", "Chemical Bonding and Molecular Structure",
    "Thermodynamics", "Equilibrium", "Redox Reactions", "Organic Chemistry: Basic Principles",
    "Hydrocarbons",
  ],
  "12|Physics": [
    "Electric Charges and Fields", "Electrostatic Potential and Capacitance", "Current Electricity",
    "Moving Charges and Magnetism", "Magnetism and Matter", "Electromagnetic Induction",
    "Alternating Current", "Electromagnetic Waves", "Ray Optics and Optical Instruments",
    "Wave Optics", "Dual Nature of Radiation and Matter", "Atoms", "Nuclei", "Semiconductor Electronics",
  ],
  "12|Chemistry": [
    "Solutions", "Electrochemistry", "Chemical Kinetics", "The d- and f-Block Elements",
    "Coordination Compounds", "Haloalkanes and Haloarenes", "Alcohols, Phenols and Ethers",
    "Aldehydes, Ketones and Carboxylic Acids", "Amines", "Biomolecules",
  ],
  "12|Biology": [
    "Sexual Reproduction in Flowering Plants", "Human Reproduction", "Reproductive Health",
    "Principles of Inheritance and Variation", "Molecular Basis of Inheritance", "Evolution",
    "Human Health and Disease", "Microbes in Human Welfare", "Biotechnology: Principles and Processes",
    "Biotechnology and Its Applications", "Organisms and Populations", "Ecosystem", "Biodiversity",
  ],
  "12|Accountancy": [
    "Accounting for Not-for-Profit Organisations", "Accounting for Partnership: Basic Concepts",
    "Reconstitution of a Partnership Firm — Admission", "Retirement/Death of a Partner",
    "Dissolution of Partnership Firm", "Accounting for Share Capital", "Issue and Redemption of Debentures",
    "Financial Statements of a Company", "Analysis of Financial Statements", "Accounting Ratios",
    "Cash Flow Statement",
  ],
  "12|Business Studies": [
    "Nature and Significance of Management", "Principles of Management", "Business Environment",
    "Planning", "Organising", "Staffing", "Directing", "Controlling", "Financial Management",
    "Financial Markets", "Marketing Management", "Consumer Protection",
  ],
  "12|Economics": [
    "Introduction to Macroeconomics", "National Income Accounting", "Money and Banking",
    "Determination of Income and Employment", "Government Budget and the Economy",
    "Open Economy Macroeconomics", "Indian Economy on the Eve of Independence",
    "Indian Economy 1950-1990", "Liberalisation, Privatisation and Globalisation",
    "Human Capital Formation", "Rural Development", "Employment", "Environment and Sustainable Development",
  ],
};

const GENERIC_UNITS: Record<string, string[]> = {
  English: [
    "Reading Comprehension", "Prose — Short Stories", "Poetry Appreciation", "Grammar Essentials",
    "Writing Skills: Letters & Notices", "Writing Skills: Essays", "Vocabulary Building",
    "Speaking & Listening", "Drama & Dialogue", "Literature Review",
  ],
  Hindi: [
    "गद्य खंड — कहानी", "गद्य खंड — निबंध", "काव्य खंड — कविता", "व्याकरण — संज्ञा और सर्वनाम",
    "व्याकरण — क्रिया और काल", "अपठित गद्यांश", "पत्र लेखन", "निबंध लेखन", "मुहावरे और लोकोक्तियाँ",
    "रचनात्मक लेखन",
  ],
  Sanskrit: [
    "वर्णमाला और उच्चारण", "शब्दरूप", "धातुरूप", "सन्धि", "समास", "कारक और विभक्ति",
    "अनुवाद अभ्यास", "श्लोक और सुभाषितानि", "गद्य पाठ", "व्याकरण पुनरावृत्ति",
  ],
  "Computer Science": [
    "Computer Fundamentals", "Operating Systems Basics", "Word Processing & Spreadsheets",
    "Introduction to Programming", "Loops & Conditions", "Functions & Modules",
    "Data Representation", "Internet & Networking", "Cyber Safety", "Mini Project",
  ],
  "Computer Applications": [
    "Number Systems", "Introduction to Programming", "Data Types & Operators", "Control Structures",
    "Arrays & Strings", "Functions", "Databases Basics", "HTML & Web Pages",
    "Cyber Ethics", "Project Work",
  ],
  "Social Science": [
    "Sources of History", "Ancient Civilisations", "Medieval Period", "Modern World",
    "Physical Geography: Landforms", "Climate & Vegetation", "Resources & Industries",
    "Democracy & Government", "Rights & Duties", "Economics Basics",
  ],
  "Environmental Studies": [
    "My Family & Friends", "Plants Around Us", "Animals Around Us", "Food We Eat",
    "Water & Its Uses", "Shelter & Houses", "Travel & Transport", "Our Body",
    "Weather & Seasons", "Keeping Clean",
  ],
  "General Knowledge": [
    "World Geography", "Indian History Highlights", "Science & Inventions", "Sports & Games",
    "Current Affairs", "Literature & Arts", "Space & Astronomy", "Environment & Wildlife",
    "Logical Reasoning", "Quiz Practice",
  ],
};

function fallbackChapters(subject: string): string[] {
  for (const key of Object.keys(GENERIC_UNITS)) {
    if (subject.toLowerCase().includes(key.toLowerCase())) return GENERIC_UNITS[key]!;
  }
  return Array.from({ length: 10 }, (_, i) => `${subject} — Unit ${i + 1}`);
}

/** Chapter titles for a subject in a grade. Real NCERT lists where available. */
export function chaptersFor(grade: number, subject: string): string[] {
  const direct = NCERT_CHAPTERS[`${grade}|${subject}`];
  if (direct) return direct;
  const stripped = subject.replace(/^(IGCSE|Cambridge)\s+/i, "").replace(/\s+Core$/i, "");
  const alt = NCERT_CHAPTERS[`${grade}|${stripped}`];
  if (alt) return alt;
  return fallbackChapters(stripped);
}

export function gradeLabel(grade: number, stream?: string | null) {
  return stream ? `Grade ${grade} · ${stream}` : `Grade ${grade}`;
}

export const EXAM_TYPES = [
  { code: "unit_test", label: "Unit Test" },
  { code: "weekly", label: "Weekly Test" },
  { code: "monthly", label: "Monthly Exam" },
  { code: "mid_term", label: "Mid-Term" },
  { code: "final", label: "Final Exam" },
  { code: "practical", label: "Practical Exam" },
  { code: "oral", label: "Oral Exam" },
] as const;

export const HOUSES = ["Aether", "Nova", "Orion", "Vega"] as const;
