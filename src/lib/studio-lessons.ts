/**
 * Lesson content model for the Interactive Learning Studio ("Custom Lessons").
 *
 * A lesson is a sequence of scenes. Each scene has narration (spoken by the
 * tutor), explanation bullets, key words, an optional quick check, and lines
 * the AI classroom writes progressively on its board. Curated lessons model
 * the reference experiences (guided narrated lessons + live AI classroom);
 * `buildGenericLesson` turns school chapters, courses and custom topics into
 * the same structure so every source teaches through the same player.
 */

export type LessonVisual = "percentages" | "blackhole" | "cell" | "generic";

export interface Keyword {
  word: string;
  definition: string;
  example: string;
}

export interface QuickCheck {
  question: string;
  options: string[];
  answer: number;
  explain: string;
}

export interface LessonScene {
  id: string;
  heading: string;
  pathLabel: string;
  narration: string;
  bullets: string[];
  formula?: string;
  keywords?: Keyword[];
  check?: QuickCheck;
  /** Lines the AI tutor writes on the board, one per teaching beat. */
  boardLines: string[];
  /** Short spoken answer to "why?" in the AI classroom. */
  why?: string;
  /** Short spoken extra example for "give me another example". */
  example?: string;
  /** Short spoken simpler rephrasing for "explain simpler". */
  simpler?: string;
}

export interface StudioLesson {
  id: string;
  title: string;
  subtitle: string;
  subject: string;
  classLabel: string;
  bookLabel: string;
  emoji: string;
  durationMins: number;
  difficulty: "Easy" | "Medium" | "Advanced";
  xp: number;
  kindLabel: string;
  intro: string;
  objectives: string[];
  questions: string[];
  visual: LessonVisual;
  scenes: LessonScene[];
  recap: string[];
  formulas: string[];
  /** Optional external resources (textbook / course page). */
  href?: string;
  hrefLabel?: string;
  ncertCode?: string;
  ncertChapter?: number;
}

export function splitSentences(text: string): string[] {
  const out = text
    .replace(/\s+/g, " ")
    .trim()
    .match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g);
  return (out ?? []).map((s) => s.trim()).filter(Boolean);
}

/* ------------------------------------------------------------------ curated */

const PERCENTAGES: StudioLesson = {
  id: "curated-percentages",
  title: "Fractions in Disguise: Percentages",
  subtitle: "Why 100? Percentages around us",
  subject: "Mathematics",
  classLabel: "Class 8",
  bookLabel: "Mathematics — Ganita Prakash Part I",
  emoji: "🛍️",
  durationMins: 12,
  difficulty: "Medium",
  xp: 100,
  kindLabel: "Guided Lesson",
  intro:
    "Percentages look like a new idea, but they are just fractions wearing a disguise — fractions out of 100. Once you see the disguise, discounts, profit, tax and growth all become easy to calculate.",
  objectives: [
    "Explain what a percentage means (per hundred).",
    "Convert between fractions, decimals and percentages.",
    "Calculate a percentage of a quantity, and discounts on marked prices.",
    "Use percentages in profit, loss, tax and growth problems.",
  ],
  questions: [
    "Why are percentages just fractions with denominator 100 — and why is 100 so handy?",
    "How do we find a percentage of a quantity, or the whole from a part?",
    "How do profit, loss, discounts, interest and compounding use percentages?",
  ],
  visual: "percentages",
  scenes: [
    {
      id: "p1",
      heading: "Imagine a shopping mall",
      pathLabel: "A shocking sale price",
      narration:
        "Imagine you visit a shopping mall. A store announces a 30 percent discount. The jacket you like costs 2000 rupees before the discount. How much will you actually pay? Let's find out together, step by step.",
      bullets: [
        "A 30% discount means the shop takes 30 rupees off for every 100 rupees of price.",
        "Marked price = ₹2,000. We need 30% of 2,000, then subtract.",
        "By the end of this lesson you will calculate this in seconds.",
      ],
      keywords: [
        {
          word: "Percent",
          definition: "Per hundred — a fraction with denominator 100.",
          example: "30% means 30 out of every 100.",
        },
        {
          word: "Discount",
          definition: "An amount reduced from the marked price.",
          example: "On a ₹2,000 jacket, 30% off saves ₹600.",
        },
      ],
      boardLines: [
        "Percentages — fractions in disguise",
        "Sale! 30% OFF on ₹2,000 — what do we pay?",
      ],
      example:
        "A book marked at ₹500 with 20% off: discount is 20% of 500, which is ₹100, so you pay ₹400.",
      simpler: "Percent just means 'out of 100'. 30% means 30 out of every 100 rupees come off.",
    },
    {
      id: "p2",
      heading: "Why 100? Percentages around us",
      pathLabel: "Why 100 is handy",
      narration:
        "Sugar 9 by 34 versus 13 by 45 — hard to compare. But 26.47 percent versus 28.88 percent is easy. Why? Because 100 fits our base-10 system. And this idea is old: Kautilya's Arthashastra, from the 4th century BCE, spoke of interest per cent.",
      bullets: [
        "9/34 vs 13/45 — hard! 26.47% vs 28.88% — easy to compare.",
        "100 fits our base-10 number system: 31% = 0.31.",
        "Kautilya's Arthashastra (4th century BCE) spoke of interest per cent.",
      ],
      keywords: [
        {
          word: "Per cent",
          definition: "Latin per centum — 'for every hundred'.",
          example: "Interest per cent means interest charged on every ₹100 borrowed.",
        },
        {
          word: "Base-10",
          definition: "Our number system groups things in tens and hundreds.",
          example: "Because 100 = 10 × 10, converting to decimals is easy: 45% = 0.45.",
        },
      ],
      boardLines: ["Why 100?", "9/34 vs 13/45 — hard!", "26.47% vs 28.88% — easy!"],
      why: "Comparing fractions with different denominators is hard because the parts are different sizes. Percents fix the part size at 100, so the numbers compare directly.",
      simpler:
        "Percentages put every fraction on the same scale — out of 100 — so comparing them is easy.",
    },
    {
      id: "p3",
      heading: "Calculating a percentage",
      pathLabel: "Calculating percentages",
      narration:
        "Now let's calculate. To find 30 percent of 2000, multiply 30 by 2000 and divide by 100. That gives 600 rupees of discount. Subtract from 2000, and the sale price is 1400 rupees. Quick check: what is 25 percent of 200?",
      bullets: [
        "Discount = (Percent ÷ 100) × Marked price.",
        "30% of ₹2,000 = 30/100 × 2000 = ₹600.",
        "Sale price = 2000 − 600 = ₹1,400.",
      ],
      formula: "x% of N = (x ÷ 100) × N  •  Sale price = Marked price − Discount",
      keywords: [
        {
          word: "Marked price",
          definition: "The printed price before any discount.",
          example: "The tag says ₹2,000 — that is the marked price.",
        },
      ],
      check: {
        question: "What is 25% of 200?",
        options: ["25", "50", "75", "100"],
        answer: 1,
        explain: "25% of 200 = 25/100 × 200 = 50. One quarter of 200 is 50.",
      },
      boardLines: [
        "Discount = 30/100 × 2000 = ₹600",
        "Sale price = 2000 − 600 = ₹1,400",
        "Quick check: 25% of 200?",
      ],
      why: "Percent means hundredths, so '25% of 200' literally means 25 hundredths of 200 — that's (25 × 200) ÷ 100 = 50.",
      example: "10% of ₹800 is ₹80, so with 10% off you would pay ₹720.",
      simpler:
        "To take 30% of 2000: find 1% first (that's 20), then multiply by 30 — 600. Then subtract.",
    },
    {
      id: "p4",
      heading: "Profit, loss and growth",
      pathLabel: "Real-world applications",
      narration:
        "Shops use percentages for discounts, banks for interest, and newspapers for growth. If a town grows by 5 percent every year, you multiply by 105 hundredths each year. Percentages are fractions in disguise — and now you can spot the disguise anywhere.",
      bullets: [
        "Profit % = (Profit ÷ Cost price) × 100. Loss % works the same way.",
        "Interest and growth multiply by (1 + r/100) each period.",
        "Always ask: percentage of what? The base decides the answer.",
      ],
      formula: "New value = Old value × (1 + r/100)",
      check: {
        question: "A price rises from ₹400 to ₹440. What is the percentage increase?",
        options: ["4%", "10%", "40%", "14%"],
        answer: 1,
        explain: "Increase = ₹40. Percentage increase = 40/400 × 100 = 10%.",
      },
      boardLines: ["Profit, loss, interest — all percentages", "New value = Old × (1 + r/100)"],
      example: "Money doubles quickly at interest: ₹1,000 at 10% for one year becomes ₹1,100.",
      simpler: "If something grows by 10%, you keep all of it and add a tenth more.",
    },
  ],
  recap: [
    "A percentage is a fraction out of 100, written with the % sign.",
    "x% of N = (x/100) × N. Sale price = marked price − discount.",
    "Percentages make comparisons easy because every part is the same size.",
    "Profit %, loss %, interest and growth are all built from the same idea.",
  ],
  formulas: [
    "x% of N = (x ÷ 100) × N",
    "Sale price = Marked price − Discount",
    "New value = Old value × (1 + r/100)",
  ],
};

const BLACKHOLE: StudioLesson = {
  id: "curated-blackhole",
  title: "What Is a Black Hole?",
  subtitle: "Escape velocity, event horizon and singularity",
  subject: "Science",
  classLabel: "Class 10+",
  bookLabel: "Universe & Gravity",
  emoji: "🕳️",
  durationMins: 10,
  difficulty: "Advanced",
  xp: 120,
  kindLabel: "AI Classroom",
  intro:
    "A black hole is a place where an immense amount of mass is packed into an unimaginably tiny space. Its gravity is so strong that nothing — not even light — can escape. Let's build one, piece by piece.",
  objectives: [
    "Explain escape velocity and why speed matters against gravity.",
    "Describe the event horizon and the singularity.",
    "Explain what the accretion disk is and why it glows.",
    "Say why light itself cannot escape from inside.",
  ],
  questions: [
    "How fast must something move to escape gravity?",
    "What happens at the event horizon?",
    "Why does nothing — not even light — ever come out?",
  ],
  visual: "blackhole",
  scenes: [
    {
      id: "b1",
      heading: "Throw a ball into space",
      pathLabel: "Escape velocity & gravity",
      narration:
        "Think of throwing a cricket ball in the air. It falls back because of Earth's gravity. But throw it fast enough, and it shoots into orbit and never comes back. That critical speed is called escape velocity.",
      bullets: [
        "Earth's escape velocity is about 11 km per second.",
        "To escape, a projectile must move faster than gravity can pull it back.",
        "More mass in a smaller space means a much higher escape velocity.",
      ],
      keywords: [
        {
          word: "Escape velocity",
          definition: "The minimum speed needed to break free from a body's gravity.",
          example:
            "For Earth it is about 11.2 km/s — a cricket ball would need to be thrown incredibly fast.",
        },
        {
          word: "Gravity",
          definition: "The pull between masses; stronger when mass is packed closer together.",
          example: "Squash the same mass into a smaller space and gravity near it grows fiercely.",
        },
      ],
      boardLines: [
        "What is a black hole?",
        "Core idea: immense mass packed into a tiny space.",
        "Gravity so strong that nothing can escape.",
      ],
      why: "Gravity pulls the ball back down while it is slow. If the ball's speed is high enough, gravity can bend its path into an orbit but never catch it.",
      example:
        "The Moon orbits Earth because it is fast enough to keep falling around us, but too fast to land.",
      simpler:
        "Throw a ball gently — it falls back. Throw it super fast — it flies away forever. That super-fast speed is escape velocity.",
    },
    {
      id: "b2",
      heading: "The event horizon",
      pathLabel: "Event horizon & singularity",
      narration:
        "Now imagine crushing a star into a tiny point. Its escape velocity becomes larger than the speed of light. The boundary around it, beyond which nothing can escape, is the event horizon. At the centre sits the singularity, where our equations break down.",
      bullets: [
        "Event horizon: the boundary of no return around a black hole.",
        "Singularity: all the mass crushed into a single point at the centre.",
        "Cross the horizon and every path leads inward — even for light.",
      ],
      keywords: [
        {
          word: "Event horizon",
          definition: "The surface where escape velocity equals the speed of light.",
          example: "Past the horizon, all possible paths move toward the centre.",
        },
        {
          word: "Singularity",
          definition: "A point of crushingly dense mass where known physics breaks down.",
          example: "It is not a place so much as where our equations stop working.",
        },
      ],
      boardLines: [
        "Escape velocity = speed of light?",
        "That boundary is the event horizon.",
        "Centre: the singularity.",
      ],
      why: "Light is the fastest thing in the universe. If even light cannot climb out, nothing can — that is exactly what the horizon means.",
      simpler:
        "The event horizon is like the edge of a waterfall in space: cross it and you are carried in, no matter how hard you swim.",
    },
    {
      id: "b3",
      heading: "The glowing accretion disk",
      pathLabel: "How they form",
      narration:
        "Black holes themselves are invisible, but the gas falling toward them heats up and glows. This spinning, glowing ring is the accretion disk. It is how telescopes 'see' black holes — by the light of the material about to fall in.",
      bullets: [
        "Gas spiralling in heats up through friction and glows brightly.",
        "The glowing ring is called the accretion disk.",
        "Black holes form when massive stars collapse under their own gravity.",
      ],
      keywords: [
        {
          word: "Accretion disk",
          definition: "A ring of hot gas spiralling into a black hole, glowing as it heats.",
          example: "The orange ring in photos of black holes is an accretion disk.",
        },
      ],
      check: {
        question: "Can light from inside a black hole ever reach our eyes directly?",
        options: [
          "Yes, with powerful X-ray telescopes",
          "Yes, if we wait long enough",
          "No, nothing from inside can ever reach our eyes",
        ],
        answer: 2,
        explain:
          "Light itself is trapped inside. We only see the glowing disk outside the horizon — never the black hole itself.",
      },
      boardLines: [
        "Falling gas glows: the accretion disk",
        "That glow is how we 'see' a black hole.",
      ],
      example:
        "Water swirling down a drain glows with speed — imagine that at near light-speed, hot enough to shine.",
      simpler:
        "The bright ring is gas getting squeezed and heated as it falls in — like rubbing your hands fast until they warm up.",
    },
  ],
  recap: [
    "Escape velocity is the speed needed to break free from gravity.",
    "A black hole packs immense mass into a tiny space, so escape velocity exceeds light speed.",
    "The event horizon is the boundary of no return; the singularity is the crushed centre.",
    "We see black holes by the glow of their accretion disks, never the hole itself.",
  ],
  formulas: [
    "Escape velocity (Earth) ≈ 11.2 km/s",
    "At the event horizon: v_escape = speed of light",
  ],
};

const CELL: StudioLesson = {
  id: "curated-cell",
  title: "Inside a Living Cell",
  subtitle: "The factory that builds you",
  subject: "Science",
  classLabel: "Class 8",
  bookLabel: "Science — Curiosity",
  emoji: "🔬",
  durationMins: 10,
  difficulty: "Easy",
  xp: 80,
  kindLabel: "Guided Lesson",
  intro:
    "Every living thing is built from cells — tiny rooms where life happens. Let's walk inside one and meet the parts that feed it, control it, and build with it.",
  objectives: [
    "Name the main parts of a cell and what each one does.",
    "Explain why mitochondria are called the powerhouse of the cell.",
    "Describe how the nucleus controls the cell's activities.",
  ],
  questions: [
    "What are the main parts inside a cell?",
    "Which part makes the cell's energy?",
    "Who gives the orders inside a cell?",
  ],
  visual: "cell",
  scenes: [
    {
      id: "c1",
      heading: "A factory in every cell",
      pathLabel: "Meet the cell",
      narration:
        "Imagine a tiny factory. It needs walls to hold everything in, workers to do jobs, and a manager's office giving instructions. A cell is exactly like that — a small, busy factory that keeps living things alive.",
      bullets: [
        "Cell membrane: the factory wall that controls what enters and leaves.",
        "Cytoplasm: the jelly-like space where the work happens.",
        "Every part has a job — and they all depend on each other.",
      ],
      keywords: [
        {
          word: "Cell membrane",
          definition: "The thin boundary that lets useful things in and keeps harmful things out.",
          example: "Like a factory gate with a guard.",
        },
        {
          word: "Cytoplasm",
          definition: "The jelly in which all the cell's parts float and work.",
          example: "Think of fruit jelly holding pieces of fruit.",
        },
      ],
      boardLines: [
        "Inside a living cell",
        "Membrane = walls + gate",
        "Cytoplasm = the working space",
      ],
      why: "A cell must be organised so its chemistry happens in the right places, at the right time — that is what the parts are for.",
      example: "A skin cell and a leaf cell are different factories tuned for different jobs.",
      simpler:
        "A cell is a tiny room. The walls keep things in, and jelly fills the room where the work happens.",
    },
    {
      id: "c2",
      heading: "The powerhouse",
      pathLabel: "Mitochondria & nucleus",
      narration:
        "Every factory needs power. Inside the cell, bean-shaped mitochondria burn food with oxygen and release energy. That is why they are called the powerhouse of the cell. And the nucleus, the round office in the middle, holds the instructions for everything.",
      bullets: [
        "Mitochondria release energy from food — the powerhouse of the cell.",
        "Nucleus stores the instructions (DNA) that control the cell.",
        "Ribosomes are tiny workers that build proteins from those instructions.",
      ],
      keywords: [
        {
          word: "Mitochondria",
          definition: "Bean-shaped parts that release energy from food.",
          example: "Muscle cells have extra mitochondria because they need lots of energy.",
        },
        {
          word: "Nucleus",
          definition: "The centre that stores DNA and controls the cell.",
          example: "Like a manager's office with all the instruction files.",
        },
      ],
      check: {
        question: "Which part of the cell is called its powerhouse?",
        options: ["Nucleus", "Mitochondria", "Cell membrane", "Cytoplasm"],
        answer: 1,
        explain:
          "Mitochondria release energy from food — that is why they earn the nickname 'powerhouse of the cell'.",
      },
      boardLines: ["Mitochondria = powerhouse (energy)", "Nucleus = control room (DNA)"],
      why: "Breaking food down in one place lets the cell release energy in a controlled way, instead of all at once like a tiny explosion.",
      example: "When you run, your muscles burn more food — their mitochondria work harder.",
      simpler:
        "Mitochondria are the cell's batteries being charged from food. The nucleus is the boss giving orders.",
    },
  ],
  recap: [
    "Cells are organised like tiny factories with specialised parts.",
    "The membrane controls entry; the cytoplasm is the working space.",
    "Mitochondria release energy from food — the powerhouse of the cell.",
    "The nucleus stores DNA and controls the cell's activities.",
  ],
  formulas: [],
};

export const CURATED_LESSONS: StudioLesson[] = [PERCENTAGES, BLACKHOLE, CELL];

/* ------------------------------------------------------- generic builder */

/** Turn any school chapter / course / custom topic into a teachable lesson. */
export function buildGenericLesson(input: {
  id: string;
  title: string;
  subtitle?: string;
  subject: string;
  classLabel?: string;
  bookLabel?: string;
  emoji?: string;
  kindLabel?: string;
  topics?: string[];
  summary?: string | null;
  href?: string;
  hrefLabel?: string;
  ncertCode?: string;
  ncertChapter?: number;
}): StudioLesson {
  const topics = (input.topics ?? []).map((t) => t.trim()).filter(Boolean);
  const mainIdeas = topics.length
    ? topics.slice(0, 6)
    : [input.title, "Key terms and ideas", "Worked examples", "Common mistakes", "Summary"];
  const summary = (input.summary ?? "").trim();

  const scenes: LessonScene[] = [
    {
      id: "g1",
      heading: `Getting started with ${input.title}`,
      pathLabel: "Introduction",
      narration:
        `Welcome to your lesson on ${input.title}. In the next few minutes we will build the idea step by step, look at clear examples, and check your understanding as we go. ${summary ? "" : "By the end, you will be able to explain the main ideas in your own words."}`.trim(),
      bullets: [
        summary ? summary.slice(0, 160) : `This lesson covers ${mainIdeas.slice(0, 3).join(", ")}.`,
        "We will move from the big idea to small, clear steps.",
        "Keep your notebook ready — important points will appear in your notes.",
      ],
      boardLines: [
        input.title,
        ...(summary ? [summary.slice(0, 90)] : ["Big idea first, then steps."]),
      ],
      why: `We start with the big picture of ${input.title} so each new step has a place to fit.`,
      example: `A down-to-earth way to think of ${input.title}: first name the parts, then see how they connect.`,
      simpler: `Think of ${input.title} as a small map: we learn what the places are, then how to travel between them.`,
    },
    {
      id: "g2",
      heading: "The key ideas",
      pathLabel: "Key ideas",
      narration: `Here are the key ideas of ${input.title}: ${mainIdeas.join(". ")}. Take a moment with each one. Notice how they connect to each other — that connection is where real understanding grows.`,
      bullets: mainIdeas.map((t) => `${t} — one of the core ideas of this lesson.`),
      boardLines: mainIdeas.slice(0, 4).map((t, i) => `${i + 1}. ${t}`),
      keywords: mainIdeas.slice(0, 2).map((t) => ({
        word: t,
        definition: `A core idea in ${input.title}.`,
        example: `Watch for ${t} in the examples that follow.`,
      })),
      why: `These ideas fit together: ${mainIdeas.slice(0, 2).join(" and ")} are the two you will use most.`,
      example: `Try explaining "${mainIdeas[0]}" out loud in one sentence — if you can, you own it.`,
      simpler: `These are the building blocks of ${input.title}. Learn these few pieces and the rest falls into place.`,
    },
    {
      id: "g3",
      heading: "See it in action",
      pathLabel: "Worked example",
      narration: `Let's apply ${input.title} to a concrete example. Start by identifying what is given. Then choose the key idea that fits. Finally, work step by step and check your answer makes sense. This pattern works far beyond this lesson.`,
      bullets: [
        "Step 1: Read the problem and note what is given and what is asked.",
        "Step 2: Pick the matching key idea from this lesson.",
        "Step 3: Work step by step, then sanity-check the result.",
      ],
      boardLines: ["Given → Asked → Idea → Steps → Check"],
      example: `Apply the three steps to any ${input.subject} question — the pattern stays the same.`,
      simpler:
        "First understand, then pick your tool, then go step by step. Like cooking: read the recipe before you switch on the stove.",
    },
    {
      id: "g4",
      heading: "Check yourself",
      pathLabel: "Quick check",
      narration: `Time for a quick check. Which of these is a core idea of ${input.title}? Choose carefully — this one question tells us if the lesson has landed.`,
      bullets: [
        "Answer the quick check to lock in today's learning.",
        "Review the key ideas if you get stuck — that is allowed and smart.",
      ],
      check: {
        question: `Which is a core idea of ${input.title}?`,
        options: [
          mainIdeas[0] ?? input.title,
          "Something completely unrelated",
          "Only memorising dates",
          "Guessing randomly",
        ],
        answer: 0,
        explain: `"${mainIdeas[0] ?? input.title}" is one of the key ideas from this lesson. The others describe shortcuts, not understanding.`,
      },
      boardLines: ["Quick check", `Core idea: ${mainIdeas[0] ?? input.title}`],
      why: "Answering from memory (without looking) is what makes the idea stick — psychologists call it retrieval practice.",
      example:
        "Try the same trick after any lesson: close the book and recall the three main ideas.",
      simpler: "This is just a friendly test of what you remember. Use it to see what to revise.",
    },
  ];

  return {
    id: input.id,
    title: input.title,
    subtitle: input.subtitle ?? "",
    subject: input.subject,
    classLabel: input.classLabel ?? "",
    bookLabel: input.bookLabel ?? input.subject,
    emoji: input.emoji ?? "📚",
    durationMins: 8,
    difficulty: "Medium",
    xp: 60,
    kindLabel: input.kindLabel ?? "Lesson",
    intro: summary
      ? summary.slice(0, 300)
      : `An interactive lesson on ${input.title} — built from your ${input.subject} material. Guided narration, key ideas, a worked example and a quick check.`,
    objectives: [
      `Explain the main ideas of ${input.title} in your own words.`,
      ...mainIdeas.slice(0, 3).map((t) => `Understand: ${t}`),
      "Apply the ideas to a new problem confidently.",
    ],
    questions: mainIdeas.slice(0, 3).map((t) => `What is ${t}, and why does it matter?`),
    visual: "generic",
    scenes,
    recap: [
      ...mainIdeas.slice(0, 4).map((t) => `${t} — a core idea of ${input.title}.`),
      "Read the problem, choose the right idea, work step by step, then check.",
    ],
    formulas: [],
    href: input.href,
    hrefLabel: input.hrefLabel,
    ncertCode: input.ncertCode,
    ncertChapter: input.ncertChapter,
  };
}
