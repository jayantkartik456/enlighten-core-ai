import { createFileRoute } from "@tanstack/react-router";
import { jsonChat, requireUser, languageFromRequest, type ChatMsg } from "@/lib/ai.server";

type GenPayload = {
  syllabus: string;
  chapters: Array<{
    title: string;
    summary: string;
    content: string;
    key_points?: string[];
  }>;
  projects?: string[];
  quiz?: {
    title: string;
    questions: Array<{ question: string; options: string[]; correct_index: number; explanation?: string }>;
  };
};

const SYSTEM = `You are a senior curriculum designer for school education.
Return ONLY a JSON object, no prose or markdown fences, matching:
{
  "syllabus": string,                 // 2-4 sentence syllabus overview
  "chapters": [                       // 8-12 chapters, ordered
    { "title": string, "summary": string, "content": string, "key_points": string[] }
  ],
  "projects": string[],               // 3 hands-on project ideas
  "quiz": { "title": string, "questions": [ { "question": string, "options": string[], "correct_index": number, "explanation": string } ] }
}
Rules:
- "content" is 200-400 words of real teaching material in markdown (headings, bullets, examples, formulas where relevant).
- key_points: 4-6 crisp revision bullets per chapter.
- quiz has exactly 8 questions, 4 options each, correct_index 0-3.
- Age-appropriate for the given grade and aligned with the given board.`;

export const Route = createFileRoute("/api/school-subject")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });

        const body = (await request.json()) as {
          subject?: string;
          grade?: number;
          board?: string;
          stream?: string | null;
          notes?: string;
        };
        const subject = (body.subject || "").trim();
        if (!subject) return new Response("Missing subject", { status: 400 });

        const messages: ChatMsg[] = [
          { role: "system", content: SYSTEM },
          {
            role: "user",
            content: `Board: ${body.board || "CBSE"}
Grade: ${body.grade ?? 8}${body.stream ? `\nStream: ${body.stream}` : ""}
Subject: ${subject}
${body.notes ? `Teacher notes: ${body.notes}` : ""}
Generate the full curriculum JSON.`,
          },
        ];

        const result = await jsonChat<GenPayload>(messages, { language: languageFromRequest(request) });
        if (!result.ok) return result.response;
        return Response.json(result.data);
      },
    },
  },
});
