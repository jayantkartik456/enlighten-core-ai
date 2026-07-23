import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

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
      "title": string,                   // 3-8 words
      "content": string,                 // rich Markdown lesson content: intro, sections with ##, examples, code blocks with language, key takeaways bullet list. 400-900 words.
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
        "correct_index"?: number,        // for mcq/true_false
        "correct_answers"?: string[],    // for fill_blank: acceptable answers (lowercase)
        "explanation": string
      }
    ]
  }
}
Rules:
- Lesson content is real teaching material — no "Lorem" or placeholders.
- Use fenced code blocks with language tags for code.
- Keep JSON valid; escape newlines in strings as \\n.`;

async function requireUser(request: Request): Promise<string | null> {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return null;
  const token = auth.slice(7);
  if (token.split(".").length !== 3) return null;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  const supa = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supa.auth.getClaims(token);
  if (error || !data?.claims?.sub) return null;
  return data.claims.sub as string;
}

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

function tryParse(raw: string): GeneratedCourse | null {
  const cleaned = raw.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end < 0) return null;
  try {
    const obj = JSON.parse(cleaned.slice(start, end + 1)) as GeneratedCourse;
    if (!obj?.title || !Array.isArray(obj.lessons) || !obj.lessons.length) return null;
    return obj;
  } catch {
    return null;
  }
}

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

        const key = process.env.LOVABLE_API_KEY;
        const supaUrl = process.env.SUPABASE_URL;
        const supaKey = process.env.SUPABASE_PUBLISHABLE_KEY;
        if (!key || !supaUrl || !supaKey)
          return new Response("Server not configured", { status: 500 });

        const body = (await request.json()) as {
          topic?: string;
          level?: string;
          num_lessons?: number;
          audience?: string;
        };
        const topic = (body.topic || "").trim();
        if (!topic) return new Response("Missing topic", { status: 400 });
        const level = body.level || "Beginner";
        const num = Math.min(12, Math.max(6, Number(body.num_lessons) || 8));
        const audience = (body.audience || "self-learners").trim();

        const userPrompt = `Design a ${level} level course on: ${topic}.
Audience: ${audience}.
Include ${num} lessons and a 6-question mixed quiz. Return JSON only.`;

        const upstream = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash",
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: SYSTEM },
              { role: "user", content: userPrompt },
            ],
          }),
        });

        if (!upstream.ok) {
          const text = await upstream.text().catch(() => "");
          if (upstream.status === 429)
            return new Response("Rate limit — try again shortly.", { status: 429 });
          if (upstream.status === 402)
            return new Response("AI credits exhausted for this workspace.", { status: 402 });
          return new Response(text || "AI upstream failed", { status: upstream.status });
        }

        const json = (await upstream.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const raw = json.choices?.[0]?.message?.content ?? "";
        const parsed = tryParse(raw);
        if (!parsed) return new Response("AI returned unparseable course", { status: 502 });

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
                base.correct_answer = { answers: (q.correct_answers ?? []).map((a) => a.toLowerCase()) };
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

        return new Response(JSON.stringify({ slug: course.slug, id: course.id }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
