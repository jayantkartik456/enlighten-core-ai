ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS notify_assignments boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_grading boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_attendance boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_exams boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_announcements boolean NOT NULL DEFAULT true;

CREATE OR REPLACE FUNCTION public.push_notify(_user_ids uuid[], _title text, _body text, _link text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.notifications (user_id, title, body, link)
  SELECT DISTINCT u, _title, _body, _link
  FROM unnest(_user_ids) AS ids(u)
  JOIN public.profiles p ON p.id = u
  WHERE u IS NOT NULL
    AND CASE
      WHEN lower(_title) LIKE 'new homework:%' THEN p.notify_assignments
      WHEN lower(_title) LIKE 'homework graded:%' THEN p.notify_grading
      WHEN lower(_title) LIKE 'attendance:%' THEN p.notify_attendance
      WHEN lower(_title) LIKE 'exam result:%' THEN p.notify_exams
      ELSE p.notify_announcements
    END;
$$;
REVOKE ALL ON FUNCTION public.push_notify(uuid[], text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.push_notify(uuid[], text, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.delete_my_trashed_course(_course_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.courses
  WHERE id = _course_id
    AND created_by = auth.uid()
    AND deleted_at IS NOT NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trashed course not found';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.delete_my_trashed_course(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_trashed_course(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.purge_expired_courses()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE removed integer;
BEGIN
  DELETE FROM public.courses
  WHERE created_by IS NOT NULL
    AND deleted_at IS NOT NULL
    AND deleted_at < now() - interval '30 days';
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END;
$$;
REVOKE ALL ON FUNCTION public.purge_expired_courses() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_courses() TO service_role;

DO $block$
DECLARE existing_job bigint;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'cron') THEN
    SELECT jobid INTO existing_job FROM cron.job WHERE jobname = 'edunova-purge-expired-courses';
    IF existing_job IS NOT NULL THEN
      PERFORM cron.unschedule(existing_job);
    END IF;
    PERFORM cron.schedule(
      'edunova-purge-expired-courses',
      '0 3 * * *',
      $job$SELECT public.purge_expired_courses();$job$
    );
  END IF;
END
$block$;