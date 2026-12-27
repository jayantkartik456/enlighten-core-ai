import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { requireUser, jsonChat, languageFromRequest } from "@/lib/ai.server";

const SYSTEM = `You design complete, high-quality micro-courses for learners.
Return ONLY a JSON object matching this schema — no prose, no markdown fences:
{
  "title": string,                       // 3-8 words
  "description": string,                 // 1-2 sentences, engaging
  "category": string,                    // e.g. "Programming", "AI", "Math", "Science", "Design", "Business"
  "level": "Beginner" | "Intermediate" | "Advanced",
  "emoji": string,                       // one emoji character
  "color": string,                       // hex color like "#6366f1"
  "duration_hours": number,              // integer, sum of lessons
  "lessons": [                           // 6-12 lessons
    {
      "title": string,                   // 3-8 words — a clear, specific chapter title
      "content": string,                 // deep Markdown lesson: "## Learning objectives" (3 bullets), "## Core idea" explanation, concept sections with ##, a worked example, "## Common mistakes", "## Practice" (2-3 questions with answers), "## Key takeaways" (3-4 bullets), and "## Research & explore" (what to look up with the AI Tutor). 320-520 words (use 250-380 words when there are more than 8 lessons). Include fenced code blocks with language tags for code/math where useful.
      "duration_minutes": number         // 8-25
    }
  ],
  "quiz": {
    "title": string,
    "description": string,
    "questions": [                       // exactly 6 questions, mix of types
      {
        "type": "mcq" | "true_false" | "fill_blank",
        "question": string,
        "options"?: string[],            // for mcq: 4 options
        "correct_index"?: number,        // for mcq/true_false (0 = True, 1 = False)
        "correct_answers"?: string[],    // for fill_blank: acceptable answers (lowercase)
        "explanation": string
      }
    ]
  }
}
Rules:
- Lesson content is real, teachable material — no "Lorem", placeholders, or one-line introductions. Every lesson must actually teach its topic with explanation, an example, practice, and takeaways.
- Lessons build on each other in a logical sequence from fundamentals to applied mastery.
- Use fenced code blocks with language tags for code.
- Keep JSON valid; escape newlines in strings as \\n.
- Titles, descriptions and explanations must follow the requested output language.`;

type GeneratedCourse = {
  title: string;
  description: string;
  category: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  emoji: string;
  color: string;
  duration_hours: number;
  lessons: Array<{ title: string; content: string; duration_minutes: number }>;
  quiz: {
    title: string;
    description: string;
    questions: Array<{
      type: "mcq" | "true_false" | "fill_blank";
      question: string;
      options?: string[];
      correct_index?: number;
      correct_answers?: string[];
      explanation: string;
    }>;
  };
};

const NOTES_SYSTEM = `You write a complete, exam-ready Notes Book for a course.
Return ONLY a JSON object with this exact shape:
{
  "title": string,               // e.g. "Notes Book — <course title>"
  "summary": string,             // 3-5 sentence course overview
  "key_points": [ { "point": string, "why": string } ],  // 8-12 most important ideas
  "formulas": [ { "name": string, "expression": string, "when": string } ], // [] if none apply
  "exam_notes": string           // Markdown Notes Book: "## Lesson-by-lesson recap" with a heading per lesson (key idea, worked example/formula, one practice question with answer), then "## Exam traps", "## 60-second recap"
}
Rules: precise, dense, grounded in the supplied lesson material, zero filler. No LaTeX delimiters in expressions. Follow the requested output language.`;

type GeneratedNotes = {
  title: string;
  summary: string;
  key_points: Array<{ point: string; why?: string }>;
  formulas: Array<{ name: string; expression: string; when?: string }>;
  exam_notes: string;
};

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export const Route = createFileRoute("/api/course-creator")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });

        const supaUrl = process.env.SUPABASE_URL;
        const supaKey = process.env.SUPABASE_PUBLISHABLE_KEY;
        if (!supaUrl || !supaKey) return new Response("Server not configured", { status: 500 });

        const body = (await request.json()) as {
          topic?: string;
          level?: string;
          num_lessons?: number;
          audience?: string;
        };
        const topic = (body.topic || "").trim().slice(0, 500);
        if (!topic) return new Response("Missing topic", { status: 400 });
        const level = body.level === "Intermediate" || body.level === "Advanced" ? body.level : "Beginner";
        const num = Math.min(12, Math.max(6, Math.floor(Number(body.num_lessons) || 8)));
        const audience = (body.audience || "self-learners").trim().slice(0, 120);

        const userPrompt = `Design a ${level} level course on: ${topic}.
Audience: ${audience}.
Include ${num} lessons and a 6-question mixed quiz. Return JSON only.`;

        const result = await jsonChat<GeneratedCourse>(
          [
            { role: "system", content: SYSTEM },
            { role: "user", content: userPrompt },
          ],
          { language: languageFromRequest(request) },
        );
        if (!result.ok) return result.response;
        const parsed = result.data;
        if (!parsed?.title || !Array.isArray(parsed.lessons) || !parsed.lessons.length) {
          return new Response("AI returned unparseable course", { status: 502 });
        }

        // Persist using the caller's Supabase session (RLS applies)
        const supa = createClient(supaUrl, supaKey, {
          auth: { persistSession: false, autoRefreshToken: false },
          global: { headers: { Authorization: request.headers.get("authorization") || "" } },
        });

        const baseSlug = slugify(parsed.title) || `course-${Date.now()}`;
        const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 7)}`;

        const { data: course, error: courseErr } = await supa
          .from("courses")
          .insert({
            slug,
            title: parsed.title,
            description: parsed.description,
            category: parsed.category || "Custom",
            level: parsed.level || level,
            emoji: parsed.emoji || "✨",
            color: parsed.color || "#6366f1",
            duration_hours: parsed.duration_hours || Math.ceil(num * 0.3),
            is_featured: false,
            sort_order: 9999,
            created_by: userId,
          })
          .select("id, slug")
          .single();

        if (courseErr || !course)
          return new Response(`Failed to save course: ${courseErr?.message ?? ""}`, { status: 500 });

        const lessonRows = parsed.lessons.map((l, i) => ({
          course_id: course.id,
          title: l.title,
          content: l.content,
          duration_minutes: l.duration_minutes || 12,
          sort_order: i,
        }));
        const { error: lessonsErr } = await supa.from("lessons").insert(lessonRows);
        if (lessonsErr)
          return new Response(`Failed to save lessons: ${lessonsErr.message}`, { status: 500 });

        if (parsed.quiz && parsed.quiz.questions?.length) {
          const { data: quiz, error: quizErr } = await supa
            .from("quizzes")
            .insert({
              course_id: course.id,
              title: parsed.quiz.title || `${parsed.title} — Final Quiz`,
              description: parsed.quiz.description || null,
              sort_order: 0,
              time_limit_seconds: 600,
              xp_reward: 100,
              coin_reward: 50,
            })
            .select("id")
            .single();
          if (!quizErr && quiz) {
            const qRows = parsed.quiz.questions.map((q, i) => {
              const type = q.type === "true_false" ? "true_false" : q.type === "fill_blank" ? "fill_blank" : "mcq";
              const base = {
                quiz_id: quiz.id,
                question: q.question,
                explanation: q.explanation || null,
                sort_order: i,
                question_type: type,
              } as Record<string, unknown>;
              if (type === "mcq") {
                base.options = q.options ?? [];
                base.correct_index = typeof q.correct_index === "number" ? q.correct_index : 0;
              } else if (type === "true_false") {
                base.options = ["True", "False"];
                base.correct_index = typeof q.correct_index === "number" ? q.correct_index : 0;
              } else {
                base.correct_answer = { answers: (q.correct_answers ?? []).map((a) => String(a).toLowerCase()) };
              }
              return base;
            });
            await supa.from("quiz_questions").insert(qRows);
          }
        }

        // Auto-enroll the creator
        await supa
          .from("enrollments")
          .insert({ user_id: userId, course_id: course.id, progress_percent: 0 });

        // Generate the course Notes Book up front ("a notes book for every
        // course the user wants"). Best-effort: never fail the course if the
        // notes pass has an issue — the Notes tab can regenerate it later.
        let notesBookId: string | null = null;
        try {
          const material = parsed.lessons
            .map((l, i) => `## Lesson ${i + 1}: ${l.title}\n${String(l.content || "").slice(0, 4000)}`)
            .join("\n\n")
            .slice(0, 28000);
          const notesTopic = `Notes Book — ${parsed.title}`;
          const notesRes = await jsonChat<GeneratedNotes>(
            [
              { role: "system", content: NOTES_SYSTEM },
              {
                role: "user",
                content: `Topic: ${notesTopic}
Course: ${parsed.title} (${parsed.level || level})
Description: ${parsed.description || ""}

Lesson material:
${material}`,
              },
            ],
            { language: languageFromRequest(request) },
          );
          if (notesRes.ok && notesRes.data) {
            const nb = notesRes.data;
            const { data: noteRow } = await supa
              .from("revision_notes")
              .insert({
                user_id: userId,
                course_id: course.id,
                title: (nb.title || notesTopic).slice(0, 200),
                summary: nb.summary || parsed.description || "",
                key_points: (Array.isArray(nb.key_points) ? nb.key_points : []) as never,
                formulas: (Array.isArray(nb.formulas) ? nb.formulas : []) as never,
                exam_notes: nb.exam_notes || "",
              })
              .select("id")
              .single();
            if (noteRow) notesBookId = noteRow.id;
          }
        } catch {
          /* notes book can be generated from the course Notes tab */
        }

        return new Response(JSON.stringify({ slug: course.slug, id: course.id, notesBookId }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
