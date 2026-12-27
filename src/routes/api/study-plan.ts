import { createFileRoute } from "@tanstack/react-router";
import { requireUser, jsonChat, languageFromRequest } from "@/lib/ai.server";

const SYSTEM = `You are an expert study coach. Build a realistic day-by-day study schedule.
Return ONLY a JSON object:
{
  "title": string,
  "tasks": [
    { "date": "YYYY-MM-DD", "title": string, "topic": string, "detail": string, "minutes": number }
  ]
}
Rules:
- Only use dates from the provided allowed dates list, in order, never invent others.
- Total minutes on any single date must not exceed the daily budget.
- 1-3 tasks per study day. Titles under 60 chars, detail one actionable sentence.
- Progress logically: foundations first, then harder topics, with revision days before the exam.
- If an exam date is given, the final 20% of days are revision + mock practice only.`;

export interface PlanTask {
  date: string;
  title: string;
  topic?: string;
  detail?: string;
  minutes?: number;
}

export const Route = createFileRoute("/api/study-plan")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });

        const body = (await request.json()) as {
          subject?: string;
          goal?: string;
          examDate?: string | null;
          dailyMinutes?: number;
          dates?: string[];
        };
        const subject = (body.subject ?? "").trim().slice(0, 200);
        const dates = (body.dates ?? []).slice(0, 90);
        if (!subject || dates.length === 0)
          return new Response("Missing subject or dates", { status: 400 });

        const result = await jsonChat<{ title: string; tasks: PlanTask[] }>([
          { role: "system", content: SYSTEM },
          {
            role: "user",
            content: `Subject: ${subject}
Goal: ${body.goal || "Master the subject"}
Exam date: ${body.examDate || "none"}
Daily budget: ${Math.max(15, Math.min(600, body.dailyMinutes ?? 60))} minutes
Allowed dates (${dates.length}): ${dates.join(", ")}`,
          },
        ], { language: languageFromRequest(request) });

        if (!result.ok) return result.response;
        return Response.json(result.data);
      },
    },
  },
});
