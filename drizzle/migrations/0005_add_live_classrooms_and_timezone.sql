ALTER TABLE public.profiles ADD COLUMN time_zone text NOT NULL DEFAULT 'UTC';

CREATE TABLE public.live_class_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  created_by uuid NOT NULL,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'live' CHECK (status IN ('live', 'ended')),
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz
);
GRANT SELECT, INSERT, UPDATE ON public.live_class_sessions TO authenticated;
GRANT ALL ON public.live_class_sessions TO service_role;
ALTER TABLE public.live_class_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Class members can read live sessions"
  ON public.live_class_sessions FOR SELECT TO authenticated
  USING (public.is_classroom_member(classroom_id, auth.uid()) OR public.is_classroom_teacher(classroom_id, auth.uid()));
CREATE POLICY "Teachers can start live sessions"
  ON public.live_class_sessions FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() AND public.is_classroom_teacher(classroom_id, auth.uid()));
CREATE POLICY "Teachers can end live sessions"
  ON public.live_class_sessions FOR UPDATE TO authenticated
  USING (public.is_classroom_teacher(classroom_id, auth.uid()))
  WITH CHECK (public.is_classroom_teacher(classroom_id, auth.uid()));

CREATE TABLE public.live_class_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.live_class_sessions(id) ON DELETE CASCADE,
  author_id uuid NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.live_class_messages TO authenticated;
GRANT ALL ON public.live_class_messages TO service_role;
ALTER TABLE public.live_class_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Class members can read live messages"
  ON public.live_class_messages FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.live_class_sessions s
    WHERE s.id = session_id
      AND (public.is_classroom_member(s.classroom_id, auth.uid()) OR public.is_classroom_teacher(s.classroom_id, auth.uid()))
  ));
CREATE POLICY "Class members can write live messages"
  ON public.live_class_messages FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND length(btrim(body)) BETWEEN 1 AND 4000
    AND EXISTS (
      SELECT 1 FROM public.live_class_sessions s
      WHERE s.id = session_id
        AND s.status = 'live'
        AND (public.is_classroom_member(s.classroom_id, auth.uid()) OR public.is_classroom_teacher(s.classroom_id, auth.uid()))
    )
  );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'live_class_sessions'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.live_class_sessions';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'live_class_messages'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.live_class_messages';
  END IF;
END $$;