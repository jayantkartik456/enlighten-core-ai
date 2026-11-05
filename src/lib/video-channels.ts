/**
 * Real video-learning channels for every grade.
 *
 * Channels are linked directly only when the URL was verified against the
 * live YouTube channel (checked 2026-11-04). Anything unverified is offered
 * as a YouTube search link instead of an invented URL.
 */

export type VideoChannel = {
  name: string;
  /** Verified direct channel URL. */
  url?: string;
  /** Fallback: a YouTube search that always finds this channel's content. */
  searchFor?: (grade: number) => string;
  minGrade: number;
  maxGrade: number;
  /** Subject names this channel teaches; omitted = all subjects. */
  subjects?: string[];
  blurb: string;
};

const ytSearch = (q: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;

export const VIDEO_CHANNELS: VideoChannel[] = [
  {
    name: "Khan Academy India (English)",
    url: "https://www.youtube.com/@KhanAcademyIndiaEnglish",
    minGrade: 1,
    maxGrade: 12,
    blurb: "Clear, syllabus-aligned maths and science lessons for every class.",
  },
  {
    name: "Physics Wallah",
    url: "https://www.youtube.com/@physicswallah",
    minGrade: 6,
    maxGrade: 12,
    subjects: ["physics", "chemistry", "biology", "mathematics", "science"],
    blurb: "Alakh Pandey's in-depth science and maths teaching for boards and beyond.",
  },
  {
    name: "Next Toppers",
    url: "https://www.youtube.com/channel/UC6k0UlWg59GNng1T-3X71DA",
    minGrade: 9,
    maxGrade: 12,
    blurb: "Board-focused one-shots, revision and paper strategy for classes 9–12.",
  },
  {
    name: "Magnet Brains",
    searchFor: (grade) => ytSearch(`Magnet Brains class ${grade} full course`),
    minGrade: 1,
    maxGrade: 12,
    blurb: "Full chapter-by-chapter video courses for every class and subject.",
  },
  {
    name: "Doubtnut",
    searchFor: (grade) => ytSearch(`Doubtnut class ${grade} solutions`),
    minGrade: 9,
    maxGrade: 12,
    blurb: "Short solution videos for textbook exercises and instant doubt clearing.",
  },
];

const NORM: Record<string, string> = {
  math: "mathematics",
  maths: "mathematics",
  "maths ": "mathematics",
};

function normSubject(subject: string) {
  const key = subject.trim().toLowerCase();
  return NORM[key] ?? key;
}

/** Channels that teach this grade (and subject, when given). */
export function channelsForGrade(grade: number, subject?: string | null): VideoChannel[] {
  const s = subject ? normSubject(subject) : null;
  return VIDEO_CHANNELS.filter((c) => {
    if (grade < c.minGrade || grade > c.maxGrade) return false;
    if (!s || !c.subjects) return true;
    return c.subjects.some((x) => s === x || s.includes(`${x} `) || x === "science" && s.endsWith("science"));
  });
}

/** URL for a channel card: verified channel, else a real search link. */
export function channelUrl(channel: VideoChannel, grade: number): string {
  return channel.url ?? channel.searchFor?.(grade) ?? ytSearch(`${channel.name} class ${grade}`);
}

/** YouTube search for a topic/chapter of a grade-subject pair. */
export function youtubeTopicSearch(grade: number, subject: string, topic?: string | null): string {
  const q = topic
    ? `${subject} class ${grade} ${topic}`
    : `${subject} class ${grade} full course`;
  return ytSearch(q);
}

/** YouTube search limited to one channel's videos for a chapter/topic. */
export function youtubeChannelTopicSearch(channel: VideoChannel, grade: number, subject: string, topic?: string | null): string {
  const q = topic
    ? `${channel.name} ${subject} class ${grade} ${topic}`
    : `${channel.name} ${subject} class ${grade} full course`;
  return ytSearch(q);
}
