/**
 * Curiosity Facts Bank — curated, sourced facts with a no-repeat shuffled bag.
 *
 * - 14 facts across 5 categories, every source is an HTTPS link
 * - A shuffled bag shows every fact once before any repeats
 * - The remaining bag is persisted so reloads keep the rotation going
 * - No database calls: works offline and never logs 404s when the
 *   optional `curiosity_facts` table is not provisioned
 */

export const CURIOSITY_FACTS = [
  {
    category: "Space",
    title: "A Venus day outlasts its year",
    fact: "Venus takes about 243 Earth days to rotate once, but only about 225 Earth days to orbit the Sun.",
    source: "NASA · Venus facts",
    url: "https://science.nasa.gov/venus/venus-facts/",
  },
  {
    category: "Space",
    title: "The Moon is slowly moving away",
    fact: "Laser measurements show the Moon is receding from Earth by roughly 3.8 centimetres each year.",
    source: "NASA · Moon facts",
    url: "https://science.nasa.gov/moon/facts/",
  },
  {
    category: "Space",
    title: "Saturn is less dense than water",
    fact: "Saturn's average density is lower than water's; the comparison is theoretical because no ocean could hold a planet-sized Saturn.",
    source: "NASA · Saturn facts",
    url: "https://science.nasa.gov/saturn/facts/",
  },
  {
    category: "Space",
    title: "Mars has a colossal volcano",
    fact: "Olympus Mons rises about 22 kilometres above the surrounding plains, making it the tallest volcano known in the Solar System.",
    source: "NASA · Mars facts",
    url: "https://science.nasa.gov/mars/facts/",
  },
  {
    category: "Space",
    title: "Neptune's winds can exceed 2,000 km/h",
    fact: "Some winds on Neptune reach around 2,000 kilometres per hour—faster than the speed of sound in Earth's atmosphere.",
    source: "NASA · Neptune facts",
    url: "https://science.nasa.gov/neptune/facts/",
  },
  {
    category: "Earth",
    title: "Earth's English name has different roots",
    fact: "Unlike the other planets, Earth's English name does not come from Greek or Roman mythology; it comes from Old English and Germanic words for ground.",
    source: "NASA · Earth facts",
    url: "https://science.nasa.gov/earth/facts/",
  },
  {
    category: "Animals",
    title: "An octopus has three hearts",
    fact: "Octopuses have three hearts and blue blood—two traits that help make their biology so unusual.",
    source: "Smithsonian Magazine · Octopus facts",
    url: "https://www.smithsonianmag.com/science-nature/ten-wild-facts-about-octopuses-they-have-three-hearts-big-brains-and-blue-blood-7625828/",
  },
  {
    category: "Ocean",
    title: "Seal whiskers can sense moving prey",
    fact: "Researchers think seals can use their whiskers to feel vibrations left by swimming prey; blind seals have also been observed hunting successfully.",
    source: "NOAA Fisheries · Sea life facts",
    url: "https://www.fisheries.noaa.gov/national/outreach-and-education/fun-facts-about-sea-life",
  },
  {
    category: "Ocean",
    title: "Fish keep a record of their age",
    fact: "Scientists can estimate a fish's age by counting growth rings on its scales or ear bones.",
    source: "NOAA Fisheries · Sea life facts",
    url: "https://www.fisheries.noaa.gov/national/outreach-and-education/fun-facts-about-sea-life",
  },
  {
    category: "Ocean",
    title: "A deep-sea sponge can be minivan-sized",
    fact: "The largest known sponge described by NOAA is about the size of a minivan and was found 2,130 metres below the surface.",
    source: "NOAA Ocean Exploration · Ocean facts",
    url: "https://oceanexplorer.noaa.gov/ocean-facts/",
  },
  {
    category: "Ocean",
    title: "Some deep-sea corals live for millennia",
    fact: "Some deep-sea coral colonies can survive for thousands of years, making them among the oldest known colonial organisms.",
    source: "NOAA Ocean Exploration · Ocean facts",
    url: "https://oceanexplorer.noaa.gov/ocean-facts/",
  },
  {
    category: "Earth science",
    title: "Chile recorded the largest earthquake",
    fact: "The largest earthquake recorded worldwide was magnitude 9.5 in Chile on May 22, 1960.",
    source: "USGS · Earthquake facts",
    url: "https://www.usgs.gov/programs/earthquake-hazards/cool-earthquake-facts",
  },
  {
    category: "Earth science",
    title: "The fastest earthquake wave arrives first",
    fact: "P waves are the fastest seismic waves, so they are the first earthquake waves to reach a location.",
    source: "USGS · Earthquake facts",
    url: "https://www.usgs.gov/programs/earthquake-hazards/cool-earthquake-facts",
  },
  {
    category: "Earth science",
    title: "The San Andreas Fault moves about as fast as nails grow",
    fact: "USGS estimates average motion across the San Andreas Fault Zone at about 56 millimetres per year over the past three million years—roughly the pace of fingernail growth.",
    source: "USGS · Earthquake facts",
    url: "https://www.usgs.gov/programs/earthquake-hazards/cool-earthquake-facts",
  },
] as const;

/** Fact record shape used by the UI. */
export type Fact = {
  id: string;
  category: string;
  title: string;
  content: string;
  source_url: string;
  times_shown: number;
  times_asked: number;
};

const clampSample = (value: number) => Math.min(0.9999999999999999, Math.max(0, value));

/** Pick a random index other than the current one when alternatives exist. */
export function nextCuriosityIndex(
  currentIndex: number,
  total: number,
  random: () => number = Math.random,
): number {
  if (total <= 1) return 0;
  const current = ((Math.trunc(currentIndex) % total) + total) % total;
  const sample = clampSample(random());
  const alternate = Math.floor(sample * (total - 1));
  return alternate >= current ? alternate + 1 : alternate;
}

/**
 * Draw the next index from a shuffled bag.
 *
 * - Invalid or duplicate queue entries (e.g. from corrupted storage) are dropped.
 * - When the queue runs out it is refilled with a fresh permutation of every
 *   index, never leading with the index that was just shown.
 * - Returns the picked index plus the remaining queue to persist.
 */
export function nextInBag(
  queue: readonly number[],
  last: number,
  total: number,
  random: () => number = Math.random,
): { index: number; queue: number[] } {
  if (!Number.isFinite(total) || total <= 0) return { index: 0, queue: [] };
  const count = Math.trunc(total);
  const isValid = (value: unknown): value is number =>
    typeof value === "number" && Number.isInteger(value) && value >= 0 && value < count;

  const cleaned: number[] = [];
  const seen = new Set<number>();
  for (const entry of Array.isArray(queue) ? queue : []) {
    if (isValid(entry) && !seen.has(entry)) {
      seen.add(entry);
      cleaned.push(entry);
    }
  }

  if (cleaned.length > 0) {
    const [index, ...rest] = cleaned;
    return { index, queue: rest };
  }

  const bag = Array.from({ length: count }, (_, i) => i);
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(clampSample(random()) * (i + 1)));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }

  if (count > 1 && bag[0] === last) {
    const swapWith = 1 + Math.floor(clampSample(random()) * (count - 1));
    [bag[0], bag[swapWith]] = [bag[swapWith], bag[0]];
  }

  const [index, ...rest] = bag;
  return { index, queue: rest };
}

const STORAGE_KEY = "edunova:curiosity-bag:v1";

/** Manages the local fact set, the shuffled bag and lightweight session stats. */
export class FactBank {
  private facts: Fact[] = CURIOSITY_FACTS.map((fact, index) => ({
    id: `fact-${index + 1}`,
    category: fact.category,
    title: fact.title,
    content: fact.fact,
    source_url: fact.url,
    times_shown: 0,
    times_asked: 0,
  }));
  private shownThisSession: Set<string> = new Set();
  private queue: number[] = [];
  private lastIndex = -1;
  private bagLoaded = false;

  /** Kept for API compatibility; facts are bundled locally so there is no DB user to load. */
  async initUser(): Promise<void> {
    // Intentionally empty.
  }

  private loadBag(): void {
    if (this.bagLoaded) return;
    this.bagLoaded = true;
    try {
      if (typeof window === "undefined") return;
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { queue?: unknown; last?: unknown };
      if (Array.isArray(parsed.queue)) {
        this.queue = parsed.queue.filter(
          (n): n is number => typeof n === "number" && Number.isInteger(n),
        );
      }
      if (typeof parsed.last === "number" && Number.isInteger(parsed.last)) {
        this.lastIndex = parsed.last;
      }
    } catch {
      this.queue = [];
      this.lastIndex = -1;
    }
  }

  private saveBag(): void {
    try {
      if (typeof window === "undefined") return;
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ queue: this.queue, last: this.lastIndex }),
      );
    } catch {
      // Storage may be unavailable (private mode / quota); the in-memory bag still works.
    }
  }

  /** Get the next fact, never repeating until every fact has been shown. */
  async getRandomFact(): Promise<Fact | null> {
    if (!this.facts.length) return null;
    this.loadBag();
    const draw = nextInBag(this.queue, this.lastIndex, this.facts.length);
    this.queue = draw.queue;
    this.lastIndex = draw.index;
    this.saveBag();

    const selected = this.facts[draw.index] ?? this.facts[0];
    this.shownThisSession.add(selected.id);
    selected.times_asked += 1;
    selected.times_shown += 1;
    return { ...selected };
  }

  /** Record that a fact was displayed. Local counters only — no network calls. */
  async markShown(factId: string): Promise<void> {
    const fact = this.facts.find((f) => f.id === factId);
    if (fact) {
      this.shownThisSession.add(factId);
      this.saveBag();
    }
  }

  /** Reset the shuffled bag and session stats. */
  async resetSession(): Promise<void> {
    this.shownThisSession.clear();
    this.queue = [];
    this.lastIndex = -1;
    this.saveBag();
  }

  /** Stats for dashboards/tests. */
  getStats(): {
    total: number;
    shownThisSession: number;
    categories: Map<string, number>;
    avgTimesShown: number;
  } {
    const categories = new Map<string, number>();
    for (const fact of this.facts) {
      categories.set(fact.category, (categories.get(fact.category) ?? 0) + 1);
    }
    const avgTimesShown =
      this.facts.length > 0
        ? this.facts.reduce((sum, fact) => sum + fact.times_shown, 0) / this.facts.length
        : 0;
    return {
      total: this.facts.length,
      shownThisSession: this.shownThisSession.size,
      categories,
      avgTimesShown,
    };
  }
}

export const curiosityBank = new FactBank();

/** Reset all shown facts for a new session (e.g., a new day). */
export async function resetSessionFacts(): Promise<void> {
  await curiosityBank.resetSession();
}
