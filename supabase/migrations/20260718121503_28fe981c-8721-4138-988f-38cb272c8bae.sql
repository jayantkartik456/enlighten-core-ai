
-- PROFILES
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  avatar_url TEXT,
  xp INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 100,
  streak INTEGER NOT NULL DEFAULT 0,
  last_active_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- COURSES
CREATE TABLE public.courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'Beginner',
  emoji TEXT,
  color TEXT,
  duration_hours INTEGER DEFAULT 10,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.courses TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.courses TO authenticated;
GRANT ALL ON public.courses TO service_role;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "courses_public_read" ON public.courses FOR SELECT USING (true);

-- LESSONS
CREATE TABLE public.lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  video_url TEXT,
  duration_minutes INTEGER DEFAULT 10,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX lessons_course_id_idx ON public.lessons(course_id);
GRANT SELECT ON public.lessons TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lessons TO authenticated;
GRANT ALL ON public.lessons TO service_role;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "lessons_public_read" ON public.lessons FOR SELECT USING (true);

-- ENROLLMENTS
CREATE TABLE public.enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  progress_percent INTEGER NOT NULL DEFAULT 0,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, course_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.enrollments TO authenticated;
GRANT ALL ON public.enrollments TO service_role;
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "enrollments_own" ON public.enrollments FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- LESSON PROGRESS
CREATE TABLE public.lesson_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, lesson_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lesson_progress TO authenticated;
GRANT ALL ON public.lesson_progress TO service_role;
ALTER TABLE public.lesson_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "lesson_progress_own" ON public.lesson_progress FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- QUIZZES
CREATE TABLE public.quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX quizzes_course_id_idx ON public.quizzes(course_id);
GRANT SELECT ON public.quizzes TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quizzes TO authenticated;
GRANT ALL ON public.quizzes TO service_role;
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "quizzes_public_read" ON public.quizzes FOR SELECT USING (true);

-- QUIZ QUESTIONS
CREATE TABLE public.quiz_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id UUID NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  options JSONB NOT NULL,
  correct_index INTEGER NOT NULL,
  explanation TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX quiz_questions_quiz_id_idx ON public.quiz_questions(quiz_id);
GRANT SELECT ON public.quiz_questions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_questions TO authenticated;
GRANT ALL ON public.quiz_questions TO service_role;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "quiz_questions_public_read" ON public.quiz_questions FOR SELECT USING (true);

-- QUIZ ATTEMPTS
CREATE TABLE public.quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quiz_id UUID NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  total INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_attempts TO authenticated;
GRANT ALL ON public.quiz_attempts TO service_role;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "quiz_attempts_own" ON public.quiz_attempts FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- SEED COURSES
INSERT INTO public.courses (slug, title, description, category, level, emoji, color, duration_hours, is_featured, sort_order) VALUES
  ('python', 'Python Mastery', 'From zero to production Python — syntax, data structures, OOP, async, and real-world projects.', 'Programming', 'Beginner', '🐍', '#3776AB', 24, true, 1),
  ('javascript', 'Modern JavaScript', 'ES2024, async/await, modules, DOM, and everything you need for web development today.', 'Programming', 'Beginner', '⚡', '#F7DF1E', 20, true, 2),
  ('react', 'React & TanStack', 'Build blazing-fast apps with React 19, hooks, TanStack Router, and Query.', 'Programming', 'Intermediate', '⚛️', '#61DAFB', 22, true, 3),
  ('ai-ml', 'AI & Machine Learning', 'Neural networks, LLMs, transformers, and building your own AI systems from scratch.', 'AI', 'Intermediate', '🧠', '#A855F7', 30, true, 4),
  ('data-science', 'Data Science', 'Pandas, NumPy, visualization, statistics, and turning data into insight.', 'AI', 'Intermediate', '📊', '#06B6D4', 26, false, 5),
  ('cyber-security', 'Cyber Security', 'Ethical hacking, cryptography, network defense, and modern threat modeling.', 'Security', 'Intermediate', '🛡️', '#EF4444', 28, false, 6),
  ('mathematics', 'Mathematics', 'Algebra, geometry, calculus, and the math that powers modern science.', 'Academics', 'Beginner', '➗', '#F59E0B', 40, true, 7),
  ('physics', 'Physics', 'Mechanics, thermodynamics, electromagnetism, and quantum foundations.', 'Academics', 'Intermediate', '🔭', '#0EA5E9', 34, false, 8),
  ('chemistry', 'Chemistry', 'Atomic structure, bonds, reactions, and organic chemistry.', 'Academics', 'Intermediate', '⚗️', '#10B981', 30, false, 9),
  ('biology', 'Biology', 'Cells, genetics, evolution, and the systems of life.', 'Academics', 'Beginner', '🧬', '#22C55E', 28, false, 10),
  ('english', 'English & Writing', 'Grammar, vocabulary, essay craft, and communication that lands.', 'Languages', 'Beginner', '📚', '#EC4899', 20, false, 11),
  ('business', 'Business Fundamentals', 'Strategy, operations, marketing, and building companies that work.', 'Business', 'Beginner', '💼', '#8B5CF6', 18, false, 12);

-- SEED LESSONS + QUIZ for Python (as anchor course)
DO $$
DECLARE
  py_id UUID;
  qz_id UUID;
BEGIN
  SELECT id INTO py_id FROM public.courses WHERE slug = 'python';

  INSERT INTO public.lessons (course_id, title, content, duration_minutes, sort_order) VALUES
    (py_id, 'Welcome to Python', E'# Welcome to Python\n\nPython is a **high-level, general-purpose** language known for its readable syntax and vast ecosystem. In this course you will build real projects while mastering the language.\n\n## Why Python?\n- Clean, English-like syntax\n- Massive community and libraries\n- Used everywhere: web, AI, data, scripting, automation\n\n## Your first program\n```python\nprint("Hello, EduNova!")\n```', 8, 1),
    (py_id, 'Variables & Data Types', E'# Variables & Data Types\n\nA variable is a **named reference to a value**.\n\n```python\nname = "Ada"\nage = 36\nheight = 1.68\nis_engineer = True\n```\n\n## Core types\n- `int` — whole numbers\n- `float` — decimals\n- `str` — text\n- `bool` — True / False\n- `list`, `dict`, `tuple`, `set` — collections\n\nUse `type(x)` to inspect a value.', 12, 2),
    (py_id, 'Control Flow', E'# Control Flow\n\nDecisions and loops let programs branch.\n\n```python\nif score >= 90:\n    grade = "A"\nelif score >= 75:\n    grade = "B"\nelse:\n    grade = "C"\n\nfor i in range(5):\n    print(i)\n```', 15, 3),
    (py_id, 'Functions', E'# Functions\n\nFunctions package logic for reuse.\n\n```python\ndef greet(name: str) -> str:\n    return f"Hello, {name}!"\n\nprint(greet("Ada"))\n```\n\nType hints make code self-documenting.', 14, 4),
    (py_id, 'Working with Lists', E'# Lists\n\nOrdered, mutable sequences.\n\n```python\nnums = [3, 1, 4, 1, 5]\nnums.append(9)\nnums.sort()\nprint(nums[:3])  # first 3\n```', 12, 5);

  INSERT INTO public.quizzes (course_id, title, description, sort_order) VALUES (py_id, 'Python Basics Quiz', 'Test your understanding of variables, types, and control flow.', 1) RETURNING id INTO qz_id;

  INSERT INTO public.quiz_questions (quiz_id, question, options, correct_index, explanation, sort_order) VALUES
    (qz_id, 'Which function prints output to the console in Python?', '["echo()", "print()", "console.log()", "output()"]'::jsonb, 1, '`print()` is Python''s built-in output function.', 1),
    (qz_id, 'What is the type of the value `3.14`?', '["int", "str", "float", "double"]'::jsonb, 2, 'Decimal numbers are `float` in Python.', 2),
    (qz_id, 'How do you start a comment on a single line?', '["// comment", "# comment", "/* comment */", "-- comment"]'::jsonb, 1, 'Python uses `#` for single-line comments.', 3),
    (qz_id, 'Which keyword defines a function?', '["function", "fun", "def", "lambda"]'::jsonb, 2, '`def` starts a function definition.', 4),
    (qz_id, 'What does `len([1,2,3])` return?', '["2", "3", "4", "Error"]'::jsonb, 1, '`len()` returns the number of items — 3.', 5);
END $$;

-- Seed one lesson + quiz for other featured courses
DO $$
DECLARE c RECORD; qz UUID;
BEGIN
  FOR c IN SELECT id, slug, title FROM public.courses WHERE slug <> 'python' LOOP
    INSERT INTO public.lessons (course_id, title, content, duration_minutes, sort_order) VALUES
      (c.id, 'Introduction to ' || c.title, '# Welcome to ' || c.title || E'\n\nThis lesson introduces the fundamentals. Use the AI Tutor if you get stuck!', 10, 1),
      (c.id, 'Core Concepts', E'# Core Concepts\n\nHere we cover the essential building blocks you''ll use in every project.', 15, 2),
      (c.id, 'Hands-on Practice', E'# Hands-on Practice\n\nApply what you''ve learned with guided exercises.', 20, 3);

    INSERT INTO public.quizzes (course_id, title, description, sort_order) VALUES (c.id, c.title || ' Starter Quiz', 'Check what you learned in the intro lessons.', 1) RETURNING id INTO qz;

    INSERT INTO public.quiz_questions (quiz_id, question, options, correct_index, explanation, sort_order) VALUES
      (qz, 'What is the best way to learn ' || c.title || '?', '["Skim once", "Practice consistently", "Only watch videos", "Memorize everything"]'::jsonb, 1, 'Consistent, hands-on practice beats every other approach.', 1),
      (qz, 'When you get stuck in this course, what should you do?', '["Give up", "Ask the AI Tutor", "Wait a week", "Skip the topic forever"]'::jsonb, 1, 'The AI Tutor is available 24/7 to help you unblock.', 2),
      (qz, 'How is progress tracked?', '["Manually only", "It isn''t tracked", "Automatically as you finish lessons", "By your teacher only"]'::jsonb, 2, 'Every completed lesson updates your progress and XP.', 3);
  END LOOP;
END $$;
