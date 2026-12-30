import { useMemo, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, Lightbulb, RotateCcw, Star, XCircle } from "lucide-react";
import { toast } from "sonner";

/**
 * Interactive activity engine. Each activity opens in its own dedicated
 * environment with real manipulation (tap/click/drag-order/select), checking,
 * hints and XP — nothing here is a static card on the whiteboard.
 */

export interface ActivityDef {
  id: string;
  title: string;
  subject: string;
  emoji: string;
  description: string;
  type: string;
  durationMins: number;
  difficulty: string;
  xp: number;
}

export const ACTIVITIES: ActivityDef[] = [
  {
    id: "1",
    title: "Fraction Visualizer",
    subject: "Mathematics",
    emoji: "➗",
    description: "Shade fraction bars and circles to build the fraction shown.",
    type: "puzzle",
    durationMins: 5,
    difficulty: "Easy",
    xp: 30,
  },
  {
    id: "2",
    title: "Label the Cell",
    subject: "Science",
    emoji: "🔬",
    description: "Place each label on the right part of the cell.",
    type: "labeling",
    durationMins: 5,
    difficulty: "Easy",
    xp: 40,
  },
  {
    id: "3",
    title: "Match the Following",
    subject: "Science",
    emoji: "🔗",
    description: "Match each element with its chemical symbol.",
    type: "matching",
    durationMins: 4,
    difficulty: "Easy",
    xp: 30,
  },
  {
    id: "4",
    title: "Algebra Balance",
    subject: "Mathematics",
    emoji: "⚖️",
    description: "Solve x + a = b by keeping the balance equal.",
    type: "puzzle",
    durationMins: 6,
    difficulty: "Medium",
    xp: 50,
  },
  {
    id: "5",
    title: "Solar System Explorer",
    subject: "Science",
    emoji: "🪐",
    description: "Tap the planets in order from the Sun.",
    type: "ordering",
    durationMins: 4,
    difficulty: "Easy",
    xp: 30,
  },
  {
    id: "6",
    title: "Chemical Equation Balancer",
    subject: "Science",
    emoji: "⚗️",
    description: "Choose coefficients so both sides balance.",
    type: "puzzle",
    durationMins: 6,
    difficulty: "Medium",
    xp: 50,
  },
  {
    id: "7",
    title: "Timeline Builder",
    subject: "Social Studies",
    emoji: "📜",
    description: "Put historical events in chronological order.",
    type: "ordering",
    durationMins: 5,
    difficulty: "Medium",
    xp: 40,
  },
  {
    id: "8",
    title: "Sentence Constructor",
    subject: "Languages",
    emoji: "📝",
    description: "Build the correct sentence from word tiles.",
    type: "fill-blank",
    durationMins: 4,
    difficulty: "Easy",
    xp: 30,
  },
];

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function Shell({
  activity,
  hint,
  children,
  solved,
  onReset,
  resetKey,
}: {
  activity: ActivityDef;
  hint: string;
  children: React.ReactNode;
  solved: boolean;
  onReset: () => void;
  resetKey: number;
}) {
  const [showHint, setShowHint] = useState(false);
  return (
    <div className="rounded-2xl border border-border bg-card p-4 sm:p-5" key={resetKey}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-3xl">{activity.emoji}</span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg font-bold">{activity.title}</h3>
          <p className="text-xs text-muted-foreground">{activity.description}</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-600">
          <Star className="h-3.5 w-3.5" /> {activity.xp} XP
        </span>
        <button
          type="button"
          onClick={() => setShowHint((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:border-nova"
        >
          <Lightbulb className="h-3.5 w-3.5" /> Hint
        </button>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:border-nova"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </button>
      </div>
      {showHint && (
        <p className="mt-3 rounded-xl bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-300">
          💡 {hint}
        </p>
      )}
      {solved && (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-sm font-medium text-emerald-600">
          <CheckCircle2 className="h-4 w-4" /> Solved! +{activity.xp} XP added to your Studio total.
        </p>
      )}
      <div className="mt-4">{children}</div>
    </div>
  );
}

const chip = (active: boolean, wrong = false) =>
  `rounded-xl border px-3 py-2 text-sm font-medium transition ${
    wrong
      ? "border-red-400 bg-red-500/10 text-red-600"
      : active
        ? "border-nova bg-nova/20 text-foreground"
        : "border-border bg-background hover:border-nova"
  }`;

/* ---------------------------------------------------------------- widgets */

function FractionWidget({ done }: { done: () => void }) {
  const [target] = useState(() => {
    const denom = [4, 5, 6, 8][Math.floor(Math.random() * 4)];
    const num = 1 + Math.floor(Math.random() * (denom - 1));
    return { num, denom };
  });
  const [shaded, setShaded] = useState<boolean[]>(() => Array(target.denom).fill(false));
  const [wrong, setWrong] = useState(false);
  const count = shaded.filter(Boolean).length;
  const check = () => {
    if (count === target.num) {
      setWrong(false);
      done();
    } else {
      setWrong(true);
      toast.error(`That's ${count}/${target.denom}. Tap exactly ${target.num} parts.`);
    }
  };
  return (
    <div>
      <p className="text-sm">
        Shade{" "}
        <strong className="text-base">
          {target.num}/{target.denom}
        </strong>{" "}
        of the bar — tap parts to shade them.
      </p>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {shaded.map((on, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Part ${i + 1} of ${target.denom}`}
            onClick={() => {
              setWrong(false);
              setShaded((prev) => prev.map((v, j) => (j === i ? !v : v)));
            }}
            className={`h-14 flex-1 min-w-10 rounded-lg border-2 transition ${
              on
                ? "border-orange-500 bg-orange-500"
                : "border-slate-300 bg-white hover:border-orange-400"
            }`}
          />
        ))}
      </div>
      <svg viewBox="0 0 200 200" className="mt-4 h-40 w-40">
        {shaded.map((on, i) => {
          const a0 = (i * 2 * Math.PI) / target.denom - Math.PI / 2;
          const a1 = ((i + 1) * 2 * Math.PI) / target.denom - Math.PI / 2;
          const x0 = 100 + 85 * Math.cos(a0);
          const y0 = 100 + 85 * Math.sin(a0);
          const x1 = 100 + 85 * Math.cos(a1);
          const y1 = 100 + 85 * Math.sin(a1);
          const large = (2 * Math.PI) / target.denom > Math.PI ? 1 : 0;
          return (
            <path
              key={i}
              d={`M100 100 L${x0} ${y0} A85 85 0 ${large} 1 ${x1} ${y1} Z`}
              fill={on ? "#F97316" : "#F1F5F9"}
              stroke="#FFFFFF"
              strokeWidth="2"
              onClick={() => {
                setWrong(false);
                setShaded((prev) => prev.map((v, j) => (j === i ? !v : v)));
              }}
              className="cursor-pointer"
            />
          );
        })}
      </svg>
      <p className="text-sm text-muted-foreground">
        You shaded{" "}
        <strong>
          {count}/{target.denom}
        </strong>
        {wrong && (
          <span className="ml-2 inline-flex items-center gap-1 text-red-500">
            <XCircle className="h-4 w-4" /> Keep trying
          </span>
        )}
      </p>
      <button
        type="button"
        onClick={check}
        className="mt-3 rounded-xl bg-gradient-nova px-4 py-2.5 text-sm font-semibold text-nova-foreground"
      >
        Check
      </button>
    </div>
  );
}

const CELL_LABELS = [
  {
    id: "nucleus",
    label: "Nucleus",
    x: 320,
    y: 165,
    fact: "Control room — stores DNA instructions.",
  },
  {
    id: "mito",
    label: "Mitochondria",
    x: 185,
    y: 250,
    fact: "Powerhouse — releases energy from food.",
  },
  {
    id: "membrane",
    label: "Cell membrane",
    x: 140,
    y: 85,
    fact: "Gate — controls what enters and leaves.",
  },
  { id: "cyto", label: "Cytoplasm", x: 470, y: 270, fact: "Working space where jobs happen." },
];

function LabelCellWidget({ done }: { done: () => void }) {
  const bank = useMemo(() => shuffle(CELL_LABELS.map((l) => l.label)), []);
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const check = () => {
    const bad = CELL_LABELS.filter((l) => placed[l.id] !== l.label).map((l) => l.id);
    setWrongIds(bad);
    if (!bad.length) done();
    else toast.error(`${CELL_LABELS.length - bad.length} correct — check the highlighted dots.`);
  };
  return (
    <div>
      <p className="text-sm">
        Pick a label, then tap the numbered dot on the cell where it belongs.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {bank.map((label) => (
          <button
            key={label}
            type="button"
            onClick={() => setSelected(selected === label ? null : label)}
            className={chip(selected === label)}
          >
            {label}
          </button>
        ))}
      </div>
      <svg
        viewBox="0 0 640 360"
        className="mt-4 w-full max-w-xl rounded-xl border border-border bg-[#ECFDF5]"
      >
        <ellipse
          cx="320"
          cy="180"
          rx="250"
          ry="145"
          fill="#FEF9C3"
          stroke="#059669"
          strokeWidth="8"
        />
        <circle cx="320" cy="165" r="54" fill="#7C3AED" />
        <ellipse cx="185" cy="250" rx="50" ry="24" fill="#F97316" transform="rotate(-18 185 250)" />
        <ellipse cx="455" cy="120" rx="44" ry="22" fill="#F97316" transform="rotate(22 455 120)" />
        {CELL_LABELS.map((l, i) => (
          <g
            key={l.id}
            className="cursor-pointer"
            onClick={() => {
              if (!selected) return;
              setPlaced((p) => ({ ...p, [l.id]: selected }));
              setSelected(null);
              setWrongIds((w) => w.filter((x) => x !== l.id));
            }}
          >
            <circle
              cx={l.x}
              cy={l.y}
              r="17"
              fill={wrongIds.includes(l.id) ? "#DC2626" : placed[l.id] ? "#059669" : "#0F172A"}
              stroke="#fff"
              strokeWidth="3"
            />
            <text
              x={l.x}
              y={l.y + 5}
              textAnchor="middle"
              fontSize="15"
              fontWeight="700"
              fill="#fff"
            >
              {placed[l.id] ? "✓" : i + 1}
            </text>
            {placed[l.id] && (
              <text
                x={l.x}
                y={l.y - 24}
                textAnchor="middle"
                fontSize="15"
                fontWeight="700"
                fill="#064E3B"
              >
                {placed[l.id]}
              </text>
            )}
          </g>
        ))}
      </svg>
      <button
        type="button"
        onClick={check}
        className="mt-3 rounded-xl bg-gradient-nova px-4 py-2.5 text-sm font-semibold text-nova-foreground"
      >
        Check labels
      </button>
    </div>
  );
}

const MATCH_PAIRS = [
  ["Oxygen", "O"],
  ["Hydrogen", "H"],
  ["Gold", "Au"],
  ["Iron", "Fe"],
  ["Sodium", "Na"],
] as const;

function MatchWidget({ done }: { done: () => void }) {
  const left = useMemo(() => shuffle(MATCH_PAIRS.map((p) => p[0])), []);
  const right = useMemo(() => shuffle(MATCH_PAIRS.map((p) => p[1])), []);
  const [selLeft, setSelLeft] = useState<string | null>(null);
  const [matched, setMatched] = useState<Record<string, string>>({});
  const [wrongPair, setWrongPair] = useState<string | null>(null);
  const pickRight = (sym: string) => {
    if (!selLeft) return;
    const correct = MATCH_PAIRS.find((p) => p[0] === selLeft)?.[1] === sym;
    if (correct) {
      const next = { ...matched, [selLeft]: sym };
      setMatched(next);
      setWrongPair(null);
      if (Object.keys(next).length === MATCH_PAIRS.length) done();
    } else {
      setWrongPair(`${selLeft}-${sym}`);
      toast.error(`Not ${selLeft} — try another symbol.`);
    }
    setSelLeft(null);
  };
  return (
    <div>
      <p className="text-sm">Tap an element, then tap its symbol. Matched pairs stay green.</p>
      <div className="mt-4 grid max-w-lg grid-cols-2 gap-6">
        <div className="space-y-2">
          {left.map((name) => (
            <button
              key={name}
              type="button"
              disabled={!!matched[name]}
              onClick={() => setSelLeft(name)}
              className={chip(
                selLeft === name || !!matched[name],
                wrongPair?.startsWith(`${name}-`) ?? false,
              )}
            >
              {name} {matched[name] ? `→ ${matched[name]}` : ""}
            </button>
          ))}
        </div>
        <div className="space-y-2">
          {right.map((sym) => {
            const used = Object.values(matched).includes(sym);
            return (
              <button
                key={sym}
                type="button"
                disabled={used}
                onClick={() => pickRight(sym)}
                className={chip(used, wrongPair?.endsWith(`-${sym}`) ?? false)}
              >
                {sym}
              </button>
            );
          })}
        </div>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        Matched {Object.keys(matched).length} of {MATCH_PAIRS.length}
      </p>
    </div>
  );
}

function AlgebraWidget({ done }: { done: () => void }) {
  const [p] = useState(() => {
    const x = 3 + Math.floor(Math.random() * 9);
    const a = 2 + Math.floor(Math.random() * 8);
    return { x, a, b: x + a };
  });
  const [answer, setAnswer] = useState("");
  const [wrong, setWrong] = useState(false);
  const check = () => {
    if (Number(answer) === p.x) done();
    else {
      setWrong(true);
      toast.error("Not balanced yet — subtract the same from both sides.");
    }
  };
  return (
    <div>
      <p className="text-sm">
        Solve{" "}
        <strong className="font-mono text-base">
          x + {p.a} = {p.b}
        </strong>
        . Keep the balance: whatever you remove from one side, remove from the other.
      </p>
      <div className="mt-5 flex items-end gap-8">
        <div className="text-center">
          <div className="flex gap-1">
            <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-violet-600 font-bold text-white">
              x
            </span>
            {Array.from({ length: Math.min(p.a, 5) }, (_, i) => (
              <span
                key={i}
                className="flex h-12 w-8 items-center justify-center rounded-lg bg-orange-500 text-sm font-bold text-white"
              >
                1
              </span>
            ))}
            {p.a > 5 && <span className="self-center text-sm font-semibold">+{p.a - 5} more</span>}
          </div>
          <div className="mt-1 h-2 rounded bg-slate-300" />
          <p className="mt-1 text-xs text-muted-foreground">x + {p.a}</p>
        </div>
        <span className="text-2xl font-bold">=</span>
        <div className="text-center">
          <div className="flex gap-1">
            {Array.from({ length: Math.min(p.b, 9) }, (_, i) => (
              <span
                key={i}
                className="flex h-12 w-8 items-center justify-center rounded-lg bg-sky-600 text-sm font-bold text-white"
              >
                1
              </span>
            ))}
            {p.b > 9 && <span className="self-center text-sm font-semibold">…</span>}
          </div>
          <div className="mt-1 h-2 rounded bg-slate-300" />
          <p className="mt-1 text-xs text-muted-foreground">{p.b}</p>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <label className="text-sm font-medium" htmlFor="algebra-answer">
          x =
        </label>
        <input
          id="algebra-answer"
          value={answer}
          onChange={(e) => {
            setAnswer(e.target.value.replace(/[^0-9-]/g, ""));
            setWrong(false);
          }}
          onKeyDown={(e) => e.key === "Enter" && check()}
          inputMode="numeric"
          className="w-24 rounded-xl border border-border bg-background px-3 py-2 text-center text-sm outline-none focus:border-nova"
          placeholder="?"
        />
        <button
          type="button"
          onClick={check}
          className="rounded-xl bg-gradient-nova px-4 py-2.5 text-sm font-semibold text-nova-foreground"
        >
          Check balance
        </button>
        {wrong && (
          <span className="text-sm text-red-500">Hint: subtract {p.a} from both sides.</span>
        )}
      </div>
    </div>
  );
}

const PLANETS = ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];
const PLANET_STYLE: Record<string, string> = {
  Mercury: "bg-slate-400",
  Venus: "bg-amber-300",
  Earth: "bg-sky-500",
  Mars: "bg-red-500",
  Jupiter: "bg-orange-300",
  Saturn: "bg-yellow-200",
  Uranus: "bg-teal-300",
  Neptune: "bg-blue-600",
};

function OrderWidget({
  items,
  done,
  prompt,
  renderPlaced,
}: {
  items: string[];
  done: () => void;
  prompt: string;
  renderPlaced: (placed: string[]) => React.ReactNode;
}) {
  const bank = useMemo(() => shuffle(items), [items]);
  const [placed, setPlaced] = useState<string[]>([]);
  const [wrong, setWrong] = useState<string | null>(null);
  const pick = (item: string) => {
    const expected = items[placed.length];
    if (item === expected) {
      const next = [...placed, item];
      setPlaced(next);
      setWrong(null);
      if (next.length === items.length) done();
    } else {
      setWrong(item);
      toast.error(`Not yet — "${expected}" comes next.`);
    }
  };
  return (
    <div>
      <p className="text-sm">{prompt}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {bank
          .filter((b) => !placed.includes(b))
          .map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => pick(b)}
              className={chip(false, wrong === b)}
            >
              {b}
            </button>
          ))}
      </div>
      <div className="mt-4">{renderPlaced(placed)}</div>
    </div>
  );
}

function EquationWidget({ done }: { done: () => void }) {
  const [h2, setH2] = useState(1);
  const [o2, setO2] = useState(1);
  const [h2o, setH2o] = useState(1);
  const [feedback, setFeedback] = useState("");
  const counts = { H: h2 * 2, O: o2 * 2, Ow: h2o };
  const balanced = h2 * 2 === h2o * 2 && o2 * 2 === h2o;
  const select = (label: string, value: number, set: (n: number) => void) => (
    <label className="flex flex-col items-center gap-1 text-xs font-medium text-muted-foreground">
      {label}
      <select
        value={value}
        onChange={(e) => set(Number(e.target.value))}
        className="rounded-lg border border-border bg-background px-2 py-1.5 text-base font-bold text-foreground outline-none focus:border-nova"
      >
        {[1, 2, 3].map((n) => (
          <option key={n} value={n}>
            {n || ""}
          </option>
        ))}
      </select>
    </label>
  );
  const check = () => {
    if (balanced) done();
    else {
      setFeedback(
        counts.H !== counts.Ow * 2
          ? `Hydrogen: left has ${counts.H}, right has ${counts.Ow * 2}. They must match.`
          : `Oxygen: left has ${counts.O}, right has ${counts.Ow}. They must match.`,
      );
    }
  };
  return (
    <div>
      <p className="text-sm">
        Choose coefficients so the atoms balance on both sides: __H₂ + __O₂ → __H₂O
      </p>
      <div className="mt-5 flex flex-wrap items-end gap-3 text-2xl font-bold">
        {select("H₂", h2, setH2)}
        <span>H₂ +</span>
        {select("O₂", o2, setO2)}
        <span>O₂ →</span>
        {select("H₂O", h2o, setH2o)}
        <span>H₂O</span>
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        Atoms now — Left: H ×{counts.H}, O ×{counts.O} &nbsp;•&nbsp; Right: H ×{counts.Ow * 2}, O ×
        {counts.Ow}
      </p>
      {feedback && <p className="mt-2 text-sm font-medium text-red-500">{feedback}</p>}
      <button
        type="button"
        onClick={check}
        className="mt-3 rounded-xl bg-gradient-nova px-4 py-2.5 text-sm font-semibold text-nova-foreground"
      >
        Check balance
      </button>
    </div>
  );
}

const TIMELINE = [
  { label: "1857 — Revolt begins in India", year: 1857 },
  { label: "1885 — Indian National Congress founded", year: 1885 },
  { label: "1947 — India gains independence", year: 1947 },
  { label: "1950 — India becomes a Republic", year: 1950 },
  { label: "1969 — First Moon landing", year: 1969 },
  { label: "1991 — Economic reforms in India", year: 1991 },
];

function SentenceWidget({ done }: { done: () => void }) {
  const target = "Photosynthesis makes food for plants";
  const words = useMemo(() => shuffle([...target.split(" "), "quickly", "yesterday"]), []);
  const [built, setBuilt] = useState<string[]>([]);
  const [wrong, setWrong] = useState(false);
  const check = () => {
    if (built.join(" ") === target) done();
    else {
      setWrong(true);
      toast.error("Almost — word order matters! Hint: start with what the plant does.");
    }
  };
  return (
    <div>
      <p className="text-sm">
        Tap words in order to build the correct sentence. Tap a built word to remove it.
      </p>
      <div className="mt-4 min-h-14 rounded-xl border-2 border-dashed border-border bg-background p-3">
        {built.length ? (
          <div className="flex flex-wrap gap-2">
            {built.map((w, i) => (
              <button
                key={`${w}-${i}`}
                type="button"
                onClick={() => setBuilt((b) => b.filter((_, j) => j !== i))}
                className={chip(true, wrong)}
              >
                {w}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Your sentence will appear here…</p>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {words.map((w, i) => {
          const usedCount = built.filter((b) => b === w).length;
          const totalCount = words.filter((x) => x === w).length;
          const used = usedCount >= totalCount;
          return (
            <button
              key={`${w}-${i}`}
              type="button"
              disabled={used}
              onClick={() => {
                setWrong(false);
                setBuilt((b) => [...b, w]);
              }}
              className={chip(false)}
            >
              {w}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={check}
        className="mt-4 rounded-xl bg-gradient-nova px-4 py-2.5 text-sm font-semibold text-nova-foreground"
      >
        Check sentence
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ player */

const HINTS: Record<string, string> = {
  "1": "The numerator tells you how many parts to shade. Count them one by one.",
  "2": "Start with the easy one: the round control room in the middle is the nucleus.",
  "3": "Think of symbols: Au is gold (aurum). Fe is iron (ferrum).",
  "4": `Whatever you take from the left, take from the right too. So x = answer − the added number.`,
  "5": "Mercury is closest to the Sun, then Venus, then our home…",
  "6": "Count atoms on each side after every change. Start with oxygen: you need 2 waters for O₂.",
  "7": "Oldest first! Independence (1947) comes before the Moon landing (1969).",
  "8": "A sentence starts with who/what, then the action: Photosynthesis makes…",
};

export function ActivityPlayer({
  activity,
  onBack,
  onComplete,
}: {
  activity: ActivityDef;
  onBack: () => void;
  onComplete: (xp: number) => void;
}) {
  const [solved, setSolved] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const doneRef = useRef(false);
  const done = () => {
    setSolved(true);
    if (!doneRef.current) {
      doneRef.current = true;
      onComplete(activity.xp);
    }
  };
  const reset = () => {
    doneRef.current = false;
    setSolved(false);
    setResetKey((k) => k + 1);
  };

  let widget: React.ReactNode = null;
  switch (activity.id) {
    case "1":
      widget = <FractionWidget key={resetKey} done={done} />;
      break;
    case "2":
      widget = <LabelCellWidget key={resetKey} done={done} />;
      break;
    case "3":
      widget = <MatchWidget key={resetKey} done={done} />;
      break;
    case "4":
      widget = <AlgebraWidget key={resetKey} done={done} />;
      break;
    case "5":
      widget = (
        <OrderWidget
          key={resetKey}
          items={PLANETS}
          done={done}
          prompt="Tap the planets in order, nearest to farthest from the Sun."
          renderPlaced={(placed) => (
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-400 text-lg"
                title="Sun"
              >
                ☀️
              </span>
              {placed.map((p) => (
                <span key={p} className="flex items-center gap-1.5">
                  <span className={`h-3 w-3 rounded-full ${PLANET_STYLE[p]}`} />
                  <span className="text-sm font-medium">{p}</span>
                  <span className="text-muted-foreground">→</span>
                </span>
              ))}
              {!placed.length && (
                <span className="text-sm text-muted-foreground">
                  Your orbit trail will grow here…
                </span>
              )}
            </div>
          )}
        />
      );
      break;
    case "6":
      widget = <EquationWidget key={resetKey} done={done} />;
      break;
    case "7":
      widget = (
        <OrderWidget
          key={resetKey}
          items={TIMELINE.map((t) => t.label)}
          done={done}
          prompt="Tap the events from oldest to newest."
          renderPlaced={(placed) => (
            <ol className="space-y-1.5">
              {placed.map((label, i) => (
                <li
                  key={label}
                  className="flex items-center gap-3 rounded-xl border border-nova/30 bg-nova/10 px-3 py-2 text-sm"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-nova text-xs font-bold text-nova-foreground">
                    {i + 1}
                  </span>
                  {label}
                </li>
              ))}
              {!placed.length && (
                <li className="text-sm text-muted-foreground">Your timeline will build here…</li>
              )}
            </ol>
          )}
        />
      );
      break;
    case "8":
      widget = <SentenceWidget key={resetKey} done={done} />;
      break;
    default:
      widget = <p className="text-sm text-muted-foreground">Activity coming soon.</p>;
  }

  return (
    <div>
      <button
        type="button"
        onClick={onBack}
        className="mb-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:border-nova"
      >
        <ArrowLeft className="h-4 w-4" /> All activities
      </button>
      <Shell
        activity={activity}
        hint={HINTS[activity.id] ?? "Take it one step at a time."}
        solved={solved}
        onReset={reset}
        resetKey={resetKey}
      >
        {widget}
      </Shell>
    </div>
  );
}

export { PLANETS };
