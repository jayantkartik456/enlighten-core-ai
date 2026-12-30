/**
 * EduNova AI Lesson Notes Generator
 * 
 * Generates structured, educational notes from AI tutor responses.
 * Connects to the AI tutor streaming system to capture narration and
 * produce organized notes with definitions, formulas, key points, and
 * diagram references.
 */

import { ChatMsg, ChatContent } from "./ai.server";

/**
 * Normalize message content to a single string.
 */
function normalizeContent(msg: ChatMsg): string {
  if (typeof msg.content === "string") return msg.content;
  if (Array.isArray(msg.content)) {
    return msg.content
      .filter((c) => c.type === "text")
      .map((c) => c.text)
      .join(" ");
  }
  return String(msg.content);
}

/**
 * Extract the core teaching content from a message,
 * stripping conversational filler and formatting for notes.
 */
function extractTeachingContent(content: string): string {
  // Remove common conversational prefixes
  const cleaned = content
    .replace(/^Explanation:/i, "")
    .replace(/^Note:/i, "")
    .replace(/^Definition:/i, "")
    .replace(/^Important:/i, "")
    .trim();

  // Split into sentences and filter meaningful ones
  const sentences = cleaned
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(
      (s) =>
        s.length > 5 &&
        !/^(ok|yes|no|sure|okay|got it|aha|hmm|wow|right)$/i.test(s)
    );

  return sentences.slice(0, 12).join(". ") + ".";
}

/**
 * Identify key definitions and formulas from tutor content.
 */
function extractDefinitionsAndFormulas(content: string): {
  definitions: string[];
  formulas: string[];
} {
  const definitions: string[] = [];
  const formulas: string[] = [];

  // Look for definition patterns
  const defRegex = /(?:is|are|refers to|means)\s+([A-Z][a-zA-Z\s]{3,30})(?:[.!]|$)/gi;
  let match: RegExpExecArray | null;
  while ((match = defRegex.exec(content)) !== null) {
    definitions.push(match[1].trim());
    if (definitions.length >= 5) break;
  }

  // Look for formula patterns (common mathematical/scientific)
  const formulaPatterns = [
    /E\s*=\s*m\s*c\s*2/i,
    /F\s*=\s*m\s*a/i,
    /a\s*=\s*v\s*²\s*−\s*u\s*²/i,
    /E\s*=\s*k\s*½\s*i\s*v\s*²/i,
    /F\s*=\s*k\s*x/i,
    /V\s*=\s*i\²/,
  ];

  for (const pattern of formulaPatterns) {
    const matches = content.match(pattern);
    if (matches && !formulas.includes(matches[0])) {
      formulas.push(matches[0]);
    }
  }

  return { definitions, formulas };
}

/**
 * Identify key diagrams and visual elements from content.
 */
function extractDiagramReferences(content: string): string[] {
  const references: string[] = [];

  const diagramKeywords = [
    "diagram",
    "illustration",
    "chart",
    "graph",
    "figure",
    "schematic",
  ];

  const lower = content.toLowerCase();
  for (const kw of diagramKeywords) {
    if (lower.includes(kw)) {
      // Find the sentence containing this keyword
      const sentences = content.split(/[.!?]+/);
      const kwSentence = sentences.find((s) => s.toLowerCase().includes(kw));
      if (kwSentence && !references.includes(kwSentence.trim())) {
        references.push(kwSentence.trim());
      }
    }
  }

  return references.slice(0, 4);
}

/**
 * Generate structured lesson notes from a sequence of chat messages.
 * The notes include: topic, definitions, formulas, key points, diagram references, and summary.
 */
export function generateLessonNotes(
  messages: ChatMsg[],
  options: { language?: string; maxPoints?: number } = {}
) {
  const { language, maxPoints = 10 } = options;

  // Find the last user message that triggered the tutor response
  const lastUserMsg = messages
    .filter((m) => m.role === "user")
    .pop();

  if (!lastUserMsg || !lastUserMsg.content) {
    return {
      topic: "Lesson",
      definitions: [],
      formulas: [],
      keyPoints: [],
      diagramReferences: [],
      summary: "No content available for notes generation.",
    };
  }

  // Normalize content to string
  const lastContent = normalizeContent(lastUserMsg);
  const topic = lastContent.trim().slice(0, 80);
  const fullText = messages
    .filter((m) => m.role === "assistant")
    .map((m) => normalizeContent(m))
    .join(" ");

  const { definitions, formulas } = extractDefinitionsAndFormulas(fullText);
  const diagramReferences = extractDiagramReferences(fullText);

  // Generate key points from the teaching content
  const keyPoints = extractTeachingContent(fullText)
    .split(". ")
    .filter((s) => s.length > 0)
    .slice(0, maxPoints);

  // Generate summary (last few key points + synthesis)
  const summaryPoints = keyPoints.slice(-3);
  const summary =
    summaryPoints.length > 0
      ? summaryPoints.join(". ") + "."
      : extractTeachingContent(fullText).slice(0, 200) + "...";

  return {
    topic,
    definitions,
    formulas,
    keyPoints,
    diagramReferences,
    summary,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Generate revision notes optimized for quick review.
 * Strips to the most essential information.
 */
export function generateRevisionNotes(
  notes: ReturnType<typeof generateLessonNotes>
) {
  return {
    topic: notes.topic,
    keyDefinitions: notes.definitions.slice(0, 5),
    keyFormulas: notes.formulas.slice(0, 5),
    essentialPoints: notes.keyPoints.slice(0, 7),
    quickSummary: notes.summary,
    diagramOverviews: notes.diagramReferences.map((d) => d.slice(0, 100)),
    lastReviewed: new Date().toISOString(),
  };
}

/**
 * Format notes for display in the lesson interface.
 * Returns HTML-ready structure or plain text depending on context.
 */
export function formatNotesForDisplay(
  notes: ReturnType<typeof generateLessonNotes>
) {
  return {
    topicHeading: `<h3>${notes.topic}</h3>`,
    definitionsList:
      notes.definitions.length > 0
        ? `<ul>${notes.definitions.map((d) => `<li><strong>${d}</strong></li>`).join("")}</ul>`
        : `<p><em>No specific definitions identified.</em></p>`,
    formulasList:
      notes.formulas.length > 0
        ? `<ul>${notes.formulas.map((f) => `<li><code>${f}</code></li>`).join("")}</ul>`
        : `<p><em>No specific formulas identified.</em></p>`,
    keyPointsList:
      notes.keyPoints.length > 0
        ? `<ol>${notes.keyPoints.map((k) => `<li>${k}</li>`).join("")}</ol>`
        : `<p><em>No key points extracted.</em></p>`,
    diagramReferences:
      notes.diagramReferences.length > 0
        ? `<p><em>Diagrams referenced:</em> ${notes.diagramReferences.join(
            ", "
          )}</p>`
        : `<p><em>No specific diagram references.</em></p>`,
    summarySection: `<p>${notes.summary}</p>`,
  };
}