-- ============ PUSH TOKENS ============
CREATE TABLE public.push_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  platform text NOT NULL DEFAULT 'web',
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_tokens TO authenticated;
GRANT ALL ON public.push_tokens TO service_role;
ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own push tokens" ON public.push_tokens FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE TRIGGER trg_push_tokens_touch BEFORE UPDATE ON public.push_tokens
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============ HOUSE POINTS LEDGER ============
CREATE TABLE public.house_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  classroom_id uuid REFERENCES public.classrooms(id) ON DELETE SET NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  house text NOT NULL,
  points integer NOT NULL DEFAULT 0,
  reason text NOT NULL,
  ref text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_house_points_school_week ON public.house_points (school_id, created_at);
GRANT SELECT ON public.house_points TO authenticated;
GRANT ALL ON public.house_points TO service_role;
ALTER TABLE public.house_points ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read house points" ON public.house_points FOR SELECT TO authenticated
  USING (public.is_school_member(school_id, auth.uid()) OR public.has_school_role(school_id, auth.uid(), 'admin'));
CREATE POLICY "staff add house points" ON public.house_points FOR INSERT TO authenticated
  WITH CHECK (public.has_school_role(school_id, auth.uid(), 'teacher') OR public.has_school_role(school_id, auth.uid(), 'admin'));

-- ============ HOUSE CHALLENGES ============
CREATE TABLE public.house_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  week_start date NOT NULL,
  code text NOT NULL,
  title text NOT NULL,
  description text,
  metric text NOT NULL,
  target integer NOT NULL DEFAULT 100,
  xp_reward integer NOT NULL DEFAULT 100,
  coin_reward integer NOT NULL DEFAULT 50,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, week_start, code)
);
GRANT SELECT ON public.house_challenges TO authenticated;
GRANT ALL ON public.house_challenges TO service_role;
ALTER TABLE public.house_challenges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read challenges" ON public.house_challenges FOR SELECT TO authenticated
  USING (public.is_school_member(school_id, auth.uid()));

-- ============ ACHIEVEMENT WALL ============
CREATE TABLE public.school_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  classroom_id uuid REFERENCES public.classrooms(id) ON DELETE SET NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  house text,
  kind text NOT NULL,
  title text NOT NULL,
  detail text,
  emoji text NOT NULL DEFAULT '🏅',
  xp integer NOT NULL DEFAULT 0,
  ref text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, kind, ref)
);
CREATE INDEX idx_school_achievements_school ON public.school_achievements (school_id, created_at DESC);
GRANT SELECT ON public.school_achievements TO authenticated;
GRANT ALL ON public.school_achievements TO service_role;
ALTER TABLE public.school_achievements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read achievements" ON public.school_achievements FOR SELECT TO authenticated
  USING (public.is_school_member(school_id, auth.uid()));
CREATE POLICY "staff add achievements" ON public.school_achievements FOR INSERT TO authenticated
  WITH CHECK (public.has_school_role(school_id, auth.uid(), 'teacher') OR public.has_school_role(school_id, auth.uid(), 'admin'));

-- ============ NOTIFICATION HELPERS ============
CREATE OR REPLACE FUNCTION public.push_notify(_user_ids uuid[], _title text, _body text, _link text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.notifications (user_id, title, body, link)
  SELECT DISTINCT u, _title, _body, _link
  FROM unnest(_user_ids) AS u
  WHERE u IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION public.push_notify(uuid[], text, text, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.audience_for_student(_student_id uuid)
RETURNS uuid[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT array_agg(x) FROM (
    SELECT _student_id AS x
    UNION
    SELECT parent_id FROM public.parent_links
     WHERE student_id = _student_id AND status = 'approved'
  ) s;
$$;
REVOKE ALL ON FUNCTION public.audience_for_student(uuid) FROM PUBLIC, anon, authenticated;

-- homework assigned
CREATE OR REPLACE FUNCTION public.notify_homework_assigned()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _ids uuid[]; _cls text;
BEGIN
  SELECT name INTO _cls FROM public.classrooms WHERE id = NEW.classroom_id;
  SELECT array_agg(user_id) INTO _ids FROM public.classroom_members
   WHERE classroom_id = NEW.classroom_id AND role = 'student' AND approved;
  IF _ids IS NOT NULL THEN
    PERFORM public.push_notify(_ids, 'New homework: ' || NEW.title,
      COALESCE(_cls, 'Your class') || ' · due ' || COALESCE(to_char(NEW.due_at, 'DD Mon HH24:MI'), 'no due date'),
      '/class/' || NEW.classroom_id::text);
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_notify_homework_assigned AFTER INSERT ON public.homework
  FOR EACH ROW EXECUTE FUNCTION public.notify_homework_assigned();

-- homework graded (+ house points + achievement)
CREATE OR REPLACE FUNCTION public.notify_homework_graded()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _hw record; _school uuid; _house text; _pct numeric;
BEGIN
  IF NEW.graded_at IS NULL OR (OLD.graded_at IS NOT NULL AND NEW.marks IS NOT DISTINCT FROM OLD.marks) THEN
    RETURN NEW;
  END IF;
  SELECT h.title, h.classroom_id, h.max_marks INTO _hw
    FROM public.homework h WHERE h.id = NEW.homework_id;
  PERFORM public.push_notify(public.audience_for_student(NEW.student_id),
    'Homework graded: ' || COALESCE(_hw.title, 'Assignment'),
    COALESCE(NEW.marks::text, '—') || '/' || COALESCE(_hw.max_marks, 100)::text ||
      CASE WHEN NEW.feedback IS NOT NULL THEN ' · ' || left(NEW.feedback, 120) ELSE '' END,
    '/class/' || _hw.classroom_id::text);

  SELECT c.school_id, cm.house INTO _school, _house
    FROM public.classrooms c
    LEFT JOIN public.classroom_members cm ON cm.classroom_id = c.id AND cm.user_id = NEW.student_id
   WHERE c.id = _hw.classroom_id;
  _house := COALESCE(_house, (SELECT house FROM public.classrooms WHERE id = _hw.classroom_id));

  IF _school IS NOT NULL AND _house IS NOT NULL AND NEW.marks IS NOT NULL AND COALESCE(_hw.max_marks,0) > 0 THEN
    _pct := NEW.marks::numeric / _hw.max_marks * 100;
    INSERT INTO public.house_points (school_id, classroom_id, user_id, house, points, reason, ref)
    VALUES (_school, _hw.classroom_id, NEW.student_id, _house, GREATEST(round(_pct/10)::int, 1),
            'Homework: ' || COALESCE(_hw.title,'Assignment'), 'hw:' || NEW.id::text)
    ON CONFLICT DO NOTHING;

    IF _pct >= 90 THEN
      INSERT INTO public.school_achievements (school_id, classroom_id, user_id, house, kind, title, detail, emoji, xp, ref)
      VALUES (_school, _hw.classroom_id, NEW.student_id, _house, 'homework_ace', 'Homework Ace',
              COALESCE(_hw.title,'Assignment') || ' · ' || round(_pct) || '%', '🎯', 25, 'hw:' || NEW.id::text)
      ON CONFLICT (school_id, kind, ref) DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_notify_homework_graded AFTER UPDATE ON public.homework_submissions
  FOR EACH ROW EXECUTE FUNCTION public.notify_homework_graded();

-- attendance changes
CREATE OR REPLACE FUNCTION public.notify_attendance()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _cls text;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
  SELECT name INTO _cls FROM public.classrooms WHERE id = NEW.classroom_id;
  PERFORM public.push_notify(public.audience_for_student(NEW.student_id),
    'Attendance: ' || initcap(NEW.status),
    COALESCE(_cls,'Class') || ' · ' || to_char(NEW.day, 'DD Mon YYYY') ||
      CASE WHEN NEW.note IS NOT NULL THEN ' · ' || left(NEW.note, 120) ELSE '' END,
    '/class/' || NEW.classroom_id::text);
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_notify_attendance AFTER INSERT OR UPDATE ON public.attendance
  FOR EACH ROW EXECUTE FUNCTION public.notify_attendance();

-- exam results (+ house points + achievement)
CREATE OR REPLACE FUNCTION public.notify_exam_result()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _ex record; _school uuid; _house text; _pct numeric;
BEGIN
  SELECT e.title, e.classroom_id, e.total_marks INTO _ex FROM public.exams e WHERE e.id = NEW.exam_id;
  PERFORM public.push_notify(public.audience_for_student(NEW.student_id),
    'Exam result: ' || COALESCE(_ex.title, 'Exam'),
    NEW.marks::text || '/' || COALESCE(_ex.total_marks, 100)::text ||
      CASE WHEN NEW.grade IS NOT NULL THEN ' · Grade ' || NEW.grade ELSE '' END,
    '/class/' || _ex.classroom_id::text);

  SELECT c.school_id, cm.house INTO _school, _house
    FROM public.classrooms c
    LEFT JOIN public.classroom_members cm ON cm.classroom_id = c.id AND cm.user_id = NEW.student_id
   WHERE c.id = _ex.classroom_id;
  _house := COALESCE(_house, (SELECT house FROM public.classrooms WHERE id = _ex.classroom_id));

  IF _school IS NOT NULL AND _house IS NOT NULL AND COALESCE(_ex.total_marks,0) > 0 THEN
    _pct := NEW.marks::numeric / _ex.total_marks * 100;
    INSERT INTO public.house_points (school_id, classroom_id, user_id, house, points, reason, ref)
    VALUES (_school, _ex.classroom_id, NEW.student_id, _house, GREATEST(round(_pct/5)::int, 1),
            'Exam: ' || COALESCE(_ex.title,'Exam'), 'exam:' || NEW.id::text);
    IF _pct >= 90 THEN
      INSERT INTO public.school_achievements (school_id, classroom_id, user_id, house, kind, title, detail, emoji, xp, ref)
      VALUES (_school, _ex.classroom_id, NEW.student_id, _house, 'exam_topper', 'Exam Topper',
              COALESCE(_ex.title,'Exam') || ' · ' || round(_pct) || '%', '🏆', 50, 'exam:' || NEW.id::text)
      ON CONFLICT (school_id, kind, ref) DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_notify_exam_result AFTER INSERT ON public.exam_results
  FOR EACH ROW EXECUTE FUNCTION public.notify_exam_result();

-- announcements -> notify classroom students
CREATE OR REPLACE FUNCTION public.notify_announcement()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _ids uuid[];
BEGIN
  IF NEW.classroom_id IS NOT NULL THEN
    SELECT array_agg(user_id) INTO _ids FROM public.classroom_members
     WHERE classroom_id = NEW.classroom_id AND user_id <> NEW.author_id AND approved;
    IF _ids IS NOT NULL THEN
      PERFORM public.push_notify(_ids, NEW.title, left(NEW.body, 160), '/class/' || NEW.classroom_id::text);
    END IF;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_notify_announcement AFTER INSERT ON public.announcements
  FOR EACH ROW EXECUTE FUNCTION public.notify_announcement();

-- ============ WEEKLY CHALLENGE GENERATION ============
CREATE OR REPLACE FUNCTION public.ensure_house_challenges(_school_id uuid)
RETURNS SETOF public.house_challenges LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _week date := date_trunc('week', now())::date;
BEGIN
  IF NOT public.is_school_member(_school_id, auth.uid()) THEN
    RAISE EXCEPTION 'Not a member of this school';
  END IF;

  INSERT INTO public.house_challenges (school_id, week_start, code, title, description, metric, target, xp_reward, coin_reward)
  VALUES
    (_school_id, _week, 'house_points_sprint', 'House Points Sprint',
     'Earn house points from graded homework and exams this week.', 'house_points', 150, 150, 75),
    (_school_id, _week, 'homework_hustle', 'Homework Hustle',
     'Submit homework on time — every submission counts for your house.', 'submissions', 25, 100, 50),
    (_school_id, _week, 'exam_excellence', 'Exam Excellence',
     'Push your house exam average above the target.', 'exam_avg', 80, 200, 100)
  ON CONFLICT (school_id, week_start, code) DO NOTHING;

  RETURN QUERY SELECT * FROM public.house_challenges
   WHERE school_id = _school_id AND week_start = _week ORDER BY code;
END; $$;
REVOKE ALL ON FUNCTION public.ensure_house_challenges(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_house_challenges(uuid) TO authenticated;

-- ============ CHALLENGE PROGRESS ============
CREATE OR REPLACE FUNCTION public.house_challenge_progress(_school_id uuid, _week_start date DEFAULT NULL)
RETURNS TABLE(code text, house text, progress numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _week date := COALESCE(_week_start, date_trunc('week', now())::date);
BEGIN
  IF NOT public.is_school_member(_school_id, auth.uid()) THEN
    RAISE EXCEPTION 'Not a member of this school';
  END IF;

  RETURN QUERY
  SELECT 'house_points_sprint'::text, hp.house, SUM(hp.points)::numeric
    FROM public.house_points hp
   WHERE hp.school_id = _school_id AND hp.created_at >= _week AND hp.created_at < _week + 7
   GROUP BY hp.house
  UNION ALL
  SELECT 'homework_hustle'::text, COALESCE(cm.house, c.house), COUNT(*)::numeric
    FROM public.homework_submissions hs
    JOIN public.homework h ON h.id = hs.homework_id
    JOIN public.classrooms c ON c.id = h.classroom_id
    LEFT JOIN public.classroom_members cm ON cm.classroom_id = c.id AND cm.user_id = hs.student_id
   WHERE c.school_id = _school_id AND hs.submitted_at >= _week AND hs.submitted_at < _week + 7
     AND COALESCE(cm.house, c.house) IS NOT NULL
   GROUP BY COALESCE(cm.house, c.house)
  UNION ALL
  SELECT 'exam_excellence'::text, COALESCE(cm.house, c.house),
         ROUND(AVG(er.marks::numeric / NULLIF(e.total_marks,0) * 100), 1)
    FROM public.exam_results er
    JOIN public.exams e ON e.id = er.exam_id
    JOIN public.classrooms c ON c.id = e.classroom_id
    LEFT JOIN public.classroom_members cm ON cm.classroom_id = c.id AND cm.user_id = er.student_id
   WHERE c.school_id = _school_id AND er.created_at >= _week AND er.created_at < _week + 7
     AND COALESCE(cm.house, c.house) IS NOT NULL
   GROUP BY COALESCE(cm.house, c.house);
END; $$;
REVOKE ALL ON FUNCTION public.house_challenge_progress(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.house_challenge_progress(uuid, date) TO authenticated;

-- ============ SCHOOL-WIDE LEADERBOARD ============
CREATE OR REPLACE FUNCTION public.get_school_leaderboard(_school_id uuid, _limit integer DEFAULT 50)
RETURNS TABLE(user_id uuid, display_name text, avatar_url text, house text, class_xp integer,
              total_xp integer, streak integer, classrooms bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_school_member(_school_id, auth.uid()) THEN
    RAISE EXCEPTION 'Not a member of this school';
  END IF;
  RETURN QUERY
  SELECT p.id,
         COALESCE(p.display_name, 'Learner'),
         p.avatar_url,
         (array_agg(COALESCE(cm.house, c.house) ORDER BY cm.class_xp DESC))[1],
         COALESCE(SUM(cm.class_xp), 0)::integer,
         p.xp, p.streak,
         COUNT(DISTINCT c.id)
    FROM public.classroom_members cm
    JOIN public.classrooms c ON c.id = cm.classroom_id
    JOIN public.profiles p ON p.id = cm.user_id
   WHERE c.school_id = _school_id AND cm.role = 'student' AND cm.approved
   GROUP BY p.id, p.display_name, p.avatar_url, p.xp, p.streak
   ORDER BY COALESCE(SUM(cm.class_xp), 0) DESC, p.xp DESC
   LIMIT _limit;
END; $$;
REVOKE ALL ON FUNCTION public.get_school_leaderboard(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_school_leaderboard(uuid, integer) TO authenticated;

-- ============ HOUSE STANDINGS ============
CREATE OR REPLACE FUNCTION public.get_house_standings(_school_id uuid, _week_start date DEFAULT NULL)
RETURNS TABLE(house text, points bigint, members bigint, week_points bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _week date := COALESCE(_week_start, date_trunc('week', now())::date);
BEGIN
  IF NOT public.is_school_member(_school_id, auth.uid()) THEN
    RAISE EXCEPTION 'Not a member of this school';
  END IF;
  RETURN QUERY
  WITH houses AS (
    SELECT DISTINCT h FROM (
      SELECT house AS h FROM public.house_points WHERE school_id = _school_id
      UNION SELECT cm.house FROM public.classroom_members cm
        JOIN public.classrooms c ON c.id = cm.classroom_id WHERE c.school_id = _school_id
      UNION SELECT c.house FROM public.classrooms c WHERE c.school_id = _school_id
    ) s WHERE h IS NOT NULL
  )
  SELECT hs.h,
    COALESCE((SELECT SUM(points) FROM public.house_points hp WHERE hp.school_id = _school_id AND hp.house = hs.h), 0)::bigint,
    COALESCE((SELECT COUNT(*) FROM public.classroom_members cm JOIN public.classrooms c ON c.id = cm.classroom_id
               WHERE c.school_id = _school_id AND COALESCE(cm.house, c.house) = hs.h AND cm.role = 'student'), 0)::bigint,
    COALESCE((SELECT SUM(points) FROM public.house_points hp WHERE hp.school_id = _school_id AND hp.house = hs.h
               AND hp.created_at >= _week AND hp.created_at < _week + 7), 0)::bigint
  FROM houses hs
  ORDER BY 2 DESC;
END; $$;
REVOKE ALL ON FUNCTION public.get_house_standings(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_house_standings(uuid, date) TO authenticated;