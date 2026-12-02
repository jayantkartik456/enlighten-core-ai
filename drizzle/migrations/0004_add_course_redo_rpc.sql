CREATE OR REPLACE FUNCTION public.reset_course_progress(_course_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_deleted integer := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.enrollments e
    WHERE e.user_id = v_user_id
      AND e.course_id = _course_id
  ) THEN
    RAISE EXCEPTION 'Course not found or not enrolled';
  END IF;

  DELETE FROM public.lesson_progress lp
  WHERE lp.user_id = v_user_id
    AND EXISTS (
      SELECT 1
      FROM public.lessons l
      WHERE l.id = lp.lesson_id
        AND l.course_id = _course_id
    );
  GET DIAGNOSTICS v_deleted = ROW_COUNT;

  UPDATE public.enrollments
  SET progress_percent = 0
  WHERE user_id = v_user_id
    AND course_id = _course_id;

  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.reset_course_progress(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reset_course_progress(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.reset_course_progress(uuid) TO authenticated;

COMMENT ON FUNCTION public.reset_course_progress(uuid) IS 'Resets lesson completion and enrollment percentage only for the authenticated learner; quiz history and earned XP are unchanged.';