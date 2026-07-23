
-- Add ownership to courses/lessons/quizzes/quiz_questions for AI-generated user courses
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS courses_created_by_idx ON public.courses(created_by);

-- Allow authenticated users to create their own courses and manage them
CREATE POLICY "courses_insert_own" ON public.courses FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid());
CREATE POLICY "courses_update_own" ON public.courses FOR UPDATE TO authenticated
  USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());
CREATE POLICY "courses_delete_own" ON public.courses FOR DELETE TO authenticated
  USING (created_by = auth.uid());

-- Lessons: allow write when parent course is owned by user
CREATE POLICY "lessons_write_own_course" ON public.lessons FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_id AND c.created_by = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_id AND c.created_by = auth.uid()));

-- Quizzes: same
CREATE POLICY "quizzes_write_own_course" ON public.quizzes FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_id AND c.created_by = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_id AND c.created_by = auth.uid()));

-- Quiz questions: parent-owned via quiz -> course
CREATE POLICY "quiz_questions_write_own_course" ON public.quiz_questions FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.quizzes q JOIN public.courses c ON c.id = q.course_id WHERE q.id = quiz_id AND c.created_by = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.quizzes q JOIN public.courses c ON c.id = q.course_id WHERE q.id = quiz_id AND c.created_by = auth.uid()));

-- Grants (in case defaults are missing)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.courses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lessons TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quizzes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_questions TO authenticated;
