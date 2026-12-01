DROP POLICY IF EXISTS "create notifications" ON public.notifications;
CREATE POLICY "create notifications" ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Signed-in can lookup by join_code" ON public.classrooms;
CREATE OR REPLACE FUNCTION public.lookup_classroom_by_join_code(_join_code text)
RETURNS TABLE (id uuid, school_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
  SELECT c.id, c.school_id
  FROM public.classrooms AS c
  WHERE auth.uid() IS NOT NULL
    AND char_length(btrim(_join_code)) = 6
    AND btrim(_join_code) ~ '^[A-Za-z0-9]{6}$'
    AND c.join_code = upper(btrim(_join_code))
  LIMIT 1
$function$;
REVOKE ALL ON FUNCTION public.lookup_classroom_by_join_code(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_classroom_by_join_code(text) TO authenticated;

DROP POLICY IF EXISTS "Library is public" ON public.library_items;
REVOKE SELECT ON public.library_items FROM anon;
CREATE POLICY "Signed-in users can read library catalog" ON public.library_items
  FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL);