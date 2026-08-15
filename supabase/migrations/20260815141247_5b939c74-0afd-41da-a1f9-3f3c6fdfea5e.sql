-- Soft delete support for user-created courses
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS courses_deleted_at_idx ON public.courses(deleted_at);

-- Replace the catalogue-wide SELECT policies with owner-scoped visibility.
DO $$
DECLARE p record;
BEGIN
  FOR p IN
    SELECT policyname, tablename FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('courses','lessons','quizzes')
      AND cmd = 'SELECT'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, p.tablename);
  END LOOP;
END $$;

-- Built-in courses (created_by IS NULL) are public; custom courses are private to their author.
CREATE POLICY "courses_select_visible" ON public.courses FOR SELECT
  USING (
    deleted_at IS NULL
    AND (created_by IS NULL OR created_by = auth.uid())
  );

CREATE POLICY "courses_select_own_trashed" ON public.courses FOR SELECT TO authenticated
  USING (created_by = auth.uid());

CREATE POLICY "lessons_select_visible" ON public.lessons FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.courses c
    WHERE c.id = lessons.course_id
      AND (c.created_by IS NULL OR c.created_by = auth.uid())
  ));

CREATE POLICY "quizzes_select_visible" ON public.quizzes FOR SELECT
  USING (
    course_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.courses c
      WHERE c.id = quizzes.course_id
        AND (c.created_by IS NULL OR c.created_by = auth.uid())
    )
  );

GRANT SELECT ON public.courses TO anon, authenticated;
GRANT SELECT ON public.lessons TO anon, authenticated;
GRANT SELECT ON public.quizzes TO anon, authenticated;