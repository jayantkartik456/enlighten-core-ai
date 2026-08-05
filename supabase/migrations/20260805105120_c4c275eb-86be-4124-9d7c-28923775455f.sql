
-- ============ SCHOOLS ============
CREATE TABLE public.schools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  country text,
  state text,
  city text,
  board text NOT NULL DEFAULT 'CBSE',
  academic_year text NOT NULL DEFAULT '2026-27',
  logo_url text,
  motto text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.schools TO authenticated;
GRANT ALL ON public.schools TO service_role;
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.school_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'student',
  approved boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_members TO authenticated;
GRANT ALL ON public.school_members TO service_role;
ALTER TABLE public.school_members ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_school_member(_school_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.school_members WHERE school_id = _school_id AND user_id = _user_id);
$$;
REVOKE EXECUTE ON FUNCTION public.is_school_member(uuid, uuid) FROM anon;

CREATE OR REPLACE FUNCTION public.has_school_role(_school_id uuid, _user_id uuid, _role text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.school_members
    WHERE school_id = _school_id AND user_id = _user_id AND role = _role
  ) OR EXISTS (SELECT 1 FROM public.schools WHERE id = _school_id AND owner_id = _user_id);
$$;
REVOKE EXECUTE ON FUNCTION public.has_school_role(uuid, uuid, text) FROM anon;

CREATE POLICY "members read school" ON public.schools FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.is_school_member(id, auth.uid()));
CREATE POLICY "create own school" ON public.schools FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());
CREATE POLICY "admins update school" ON public.schools FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() OR public.has_school_role(id, auth.uid(), 'admin'));
CREATE POLICY "owner deletes school" ON public.schools FOR DELETE TO authenticated
  USING (owner_id = auth.uid());

CREATE POLICY "read school members" ON public.school_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_school_member(school_id, auth.uid()));
CREATE POLICY "join or add members" ON public.school_members FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.has_school_role(school_id, auth.uid(), 'teacher') OR public.has_school_role(school_id, auth.uid(), 'admin'));
CREATE POLICY "admins update members" ON public.school_members FOR UPDATE TO authenticated
  USING (public.has_school_role(school_id, auth.uid(), 'admin') OR public.has_school_role(school_id, auth.uid(), 'teacher'));
CREATE POLICY "leave or remove members" ON public.school_members FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.has_school_role(school_id, auth.uid(), 'admin'));

CREATE TRIGGER trg_schools_touch BEFORE UPDATE ON public.schools
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE OR REPLACE FUNCTION public.add_school_owner_member()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.school_members (school_id, user_id, role)
  VALUES (NEW.id, NEW.owner_id, 'admin')
  ON CONFLICT (school_id, user_id) DO NOTHING;
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.add_school_owner_member() FROM anon, authenticated;
CREATE TRIGGER trg_schools_owner_member AFTER INSERT ON public.schools
FOR EACH ROW EXECUTE FUNCTION public.add_school_owner_member();

-- ============ GRADES / SUBJECTS / CHAPTERS ============
CREATE TABLE public.school_grades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  grade_level int NOT NULL,
  stream text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, grade_level, stream)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_grades TO authenticated;
GRANT ALL ON public.school_grades TO service_role;
ALTER TABLE public.school_grades ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read grades" ON public.school_grades FOR SELECT TO authenticated
  USING (public.is_school_member(school_id, auth.uid()));
CREATE POLICY "staff manage grades" ON public.school_grades FOR ALL TO authenticated
  USING (public.has_school_role(school_id, auth.uid(), 'teacher') OR public.has_school_role(school_id, auth.uid(), 'admin'))
  WITH CHECK (public.has_school_role(school_id, auth.uid(), 'teacher') OR public.has_school_role(school_id, auth.uid(), 'admin'));

CREATE TABLE public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  grade_id uuid NOT NULL REFERENCES public.school_grades(id) ON DELETE CASCADE,
  name text NOT NULL,
  emoji text,
  is_enabled boolean NOT NULL DEFAULT true,
  is_custom boolean NOT NULL DEFAULT false,
  book_title text,
  book_url text,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subjects TO authenticated;
GRANT ALL ON public.subjects TO service_role;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read subjects" ON public.subjects FOR SELECT TO authenticated
  USING (public.is_school_member(school_id, auth.uid()));
CREATE POLICY "staff manage subjects" ON public.subjects FOR ALL TO authenticated
  USING (public.has_school_role(school_id, auth.uid(), 'teacher') OR public.has_school_role(school_id, auth.uid(), 'admin'))
  WITH CHECK (public.has_school_role(school_id, auth.uid(), 'teacher') OR public.has_school_role(school_id, auth.uid(), 'admin'));
CREATE TRIGGER trg_subjects_touch BEFORE UPDATE ON public.subjects
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.chapters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  chapter_number int NOT NULL DEFAULT 1,
  title text NOT NULL,
  summary text,
  content text,
  video_url text,
  book_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chapters TO authenticated;
GRANT ALL ON public.chapters TO service_role;
ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read chapters" ON public.chapters FOR SELECT TO authenticated
  USING (public.is_school_member(school_id, auth.uid()));
CREATE POLICY "staff manage chapters" ON public.chapters FOR ALL TO authenticated
  USING (public.has_school_role(school_id, auth.uid(), 'teacher') OR public.has_school_role(school_id, auth.uid(), 'admin'))
  WITH CHECK (public.has_school_role(school_id, auth.uid(), 'teacher') OR public.has_school_role(school_id, auth.uid(), 'admin'));
CREATE TRIGGER trg_chapters_touch BEFORE UPDATE ON public.chapters
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.chapter_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id uuid NOT NULL REFERENCES public.chapters(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  completed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (chapter_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chapter_progress TO authenticated;
GRANT ALL ON public.chapter_progress TO service_role;
ALTER TABLE public.chapter_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own chapter progress" ON public.chapter_progress FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ============ CLASSROOM EXTENSIONS ============
ALTER TABLE public.classrooms
  ADD COLUMN IF NOT EXISTS school_id uuid REFERENCES public.schools(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS grade_id uuid REFERENCES public.school_grades(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS section text,
  ADD COLUMN IF NOT EXISTS house text;

ALTER TABLE public.classroom_members
  ADD COLUMN IF NOT EXISTS approved boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS house text,
  ADD COLUMN IF NOT EXISTS class_xp int NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.is_classroom_teacher(_classroom_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.classroom_members
    WHERE classroom_id = _classroom_id AND user_id = _user_id AND role = 'teacher'
  ) OR EXISTS (SELECT 1 FROM public.classrooms WHERE id = _classroom_id AND owner_id = _user_id);
$$;
REVOKE EXECUTE ON FUNCTION public.is_classroom_teacher(uuid, uuid) FROM anon;

-- ============ PARENT LINKS ============
CREATE TABLE public.parent_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'approved',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (parent_id, student_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.parent_links TO authenticated;
GRANT ALL ON public.parent_links TO service_role;
ALTER TABLE public.parent_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read own links" ON public.parent_links FOR SELECT TO authenticated
  USING (parent_id = auth.uid() OR student_id = auth.uid());
CREATE POLICY "parent creates link" ON public.parent_links FOR INSERT TO authenticated
  WITH CHECK (parent_id = auth.uid());
CREATE POLICY "student approves link" ON public.parent_links FOR UPDATE TO authenticated
  USING (student_id = auth.uid());
CREATE POLICY "either removes link" ON public.parent_links FOR DELETE TO authenticated
  USING (parent_id = auth.uid() OR student_id = auth.uid());

CREATE OR REPLACE FUNCTION public.is_parent_of(_parent_id uuid, _student_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.parent_links
    WHERE parent_id = _parent_id AND student_id = _student_id AND status = 'approved'
  );
$$;
REVOKE EXECUTE ON FUNCTION public.is_parent_of(uuid, uuid) FROM anon;

-- ============ ATTENDANCE ============
CREATE TABLE public.attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'present',
  note text,
  marked_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (classroom_id, student_id, day)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance TO authenticated;
GRANT ALL ON public.attendance TO service_role;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read attendance" ON public.attendance FOR SELECT TO authenticated
  USING (student_id = auth.uid() OR public.is_classroom_teacher(classroom_id, auth.uid()) OR public.is_parent_of(auth.uid(), student_id));
CREATE POLICY "teachers mark attendance" ON public.attendance FOR INSERT TO authenticated
  WITH CHECK (public.is_classroom_teacher(classroom_id, auth.uid()));
CREATE POLICY "teachers update attendance" ON public.attendance FOR UPDATE TO authenticated
  USING (public.is_classroom_teacher(classroom_id, auth.uid()));
CREATE POLICY "teachers delete attendance" ON public.attendance FOR DELETE TO authenticated
  USING (public.is_classroom_teacher(classroom_id, auth.uid()));

-- ============ HOMEWORK ============
CREATE TABLE public.homework (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  chapter_id uuid REFERENCES public.chapters(id) ON DELETE SET NULL,
  title text NOT NULL,
  instructions text,
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  due_at timestamptz,
  max_marks int NOT NULL DEFAULT 10,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.homework TO authenticated;
GRANT ALL ON public.homework TO service_role;
ALTER TABLE public.homework ENABLE ROW LEVEL SECURITY;
CREATE POLICY "class reads homework" ON public.homework FOR SELECT TO authenticated
  USING (public.is_classroom_member(classroom_id, auth.uid()) OR public.is_classroom_teacher(classroom_id, auth.uid()));
CREATE POLICY "teachers manage homework" ON public.homework FOR ALL TO authenticated
  USING (public.is_classroom_teacher(classroom_id, auth.uid()))
  WITH CHECK (public.is_classroom_teacher(classroom_id, auth.uid()));
CREATE TRIGGER trg_homework_touch BEFORE UPDATE ON public.homework
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.homework_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  homework_id uuid NOT NULL REFERENCES public.homework(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content text,
  file_path text,
  marks numeric,
  feedback text,
  ai_feedback text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  graded_at timestamptz,
  UNIQUE (homework_id, student_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.homework_submissions TO authenticated;
GRANT ALL ON public.homework_submissions TO service_role;
ALTER TABLE public.homework_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read submissions" ON public.homework_submissions FOR SELECT TO authenticated
  USING (
    student_id = auth.uid()
    OR public.is_parent_of(auth.uid(), student_id)
    OR EXISTS (SELECT 1 FROM public.homework h WHERE h.id = homework_id AND public.is_classroom_teacher(h.classroom_id, auth.uid()))
  );
CREATE POLICY "students submit" ON public.homework_submissions FOR INSERT TO authenticated
  WITH CHECK (student_id = auth.uid());
CREATE POLICY "student or teacher updates submission" ON public.homework_submissions FOR UPDATE TO authenticated
  USING (
    student_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.homework h WHERE h.id = homework_id AND public.is_classroom_teacher(h.classroom_id, auth.uid()))
  );
CREATE POLICY "student deletes own submission" ON public.homework_submissions FOR DELETE TO authenticated
  USING (student_id = auth.uid());

-- ============ EXAMS ============
CREATE TABLE public.exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  quiz_id uuid REFERENCES public.quizzes(id) ON DELETE SET NULL,
  exam_type text NOT NULL DEFAULT 'unit_test',
  title text NOT NULL,
  description text,
  total_marks int NOT NULL DEFAULT 100,
  negative_marking numeric NOT NULL DEFAULT 0,
  duration_minutes int NOT NULL DEFAULT 60,
  scheduled_at timestamptz,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exams TO authenticated;
GRANT ALL ON public.exams TO service_role;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "class reads exams" ON public.exams FOR SELECT TO authenticated
  USING (public.is_classroom_member(classroom_id, auth.uid()) OR public.is_classroom_teacher(classroom_id, auth.uid()));
CREATE POLICY "teachers manage exams" ON public.exams FOR ALL TO authenticated
  USING (public.is_classroom_teacher(classroom_id, auth.uid()))
  WITH CHECK (public.is_classroom_teacher(classroom_id, auth.uid()));
CREATE TRIGGER trg_exams_touch BEFORE UPDATE ON public.exams
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.exam_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  marks numeric NOT NULL DEFAULT 0,
  grade text,
  remarks text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (exam_id, student_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exam_results TO authenticated;
GRANT ALL ON public.exam_results TO service_role;
ALTER TABLE public.exam_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read exam results" ON public.exam_results FOR SELECT TO authenticated
  USING (
    student_id = auth.uid()
    OR public.is_parent_of(auth.uid(), student_id)
    OR EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND public.is_classroom_teacher(e.classroom_id, auth.uid()))
  );
CREATE POLICY "teachers manage exam results" ON public.exam_results FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND public.is_classroom_teacher(e.classroom_id, auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND public.is_classroom_teacher(e.classroom_id, auth.uid())));

-- ============ ANNOUNCEMENTS / RESOURCES / DISCUSSION / CALENDAR ============
CREATE TABLE public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid REFERENCES public.classrooms(id) ON DELETE CASCADE,
  school_id uuid REFERENCES public.schools(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.announcements TO authenticated;
GRANT ALL ON public.announcements TO service_role;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read announcements" ON public.announcements FOR SELECT TO authenticated
  USING (
    (classroom_id IS NOT NULL AND (public.is_classroom_member(classroom_id, auth.uid()) OR public.is_classroom_teacher(classroom_id, auth.uid())))
    OR (school_id IS NOT NULL AND public.is_school_member(school_id, auth.uid()))
  );
CREATE POLICY "staff create announcements" ON public.announcements FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid() AND (
      (classroom_id IS NOT NULL AND public.is_classroom_teacher(classroom_id, auth.uid()))
      OR (school_id IS NOT NULL AND (public.has_school_role(school_id, auth.uid(), 'teacher') OR public.has_school_role(school_id, auth.uid(), 'admin')))
    )
  );
CREATE POLICY "author updates announcement" ON public.announcements FOR UPDATE TO authenticated USING (author_id = auth.uid());
CREATE POLICY "author deletes announcement" ON public.announcements FOR DELETE TO authenticated USING (author_id = auth.uid());

CREATE TABLE public.classroom_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  chapter_id uuid REFERENCES public.chapters(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  resource_type text NOT NULL DEFAULT 'file',
  url text,
  file_path text,
  uploaded_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.classroom_resources TO authenticated;
GRANT ALL ON public.classroom_resources TO service_role;
ALTER TABLE public.classroom_resources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "class reads resources" ON public.classroom_resources FOR SELECT TO authenticated
  USING (public.is_classroom_member(classroom_id, auth.uid()) OR public.is_classroom_teacher(classroom_id, auth.uid()));
CREATE POLICY "teachers manage resources" ON public.classroom_resources FOR ALL TO authenticated
  USING (public.is_classroom_teacher(classroom_id, auth.uid()))
  WITH CHECK (public.is_classroom_teacher(classroom_id, auth.uid()));

CREATE TABLE public.discussion_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.discussion_posts(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.discussion_posts TO authenticated;
GRANT ALL ON public.discussion_posts TO service_role;
ALTER TABLE public.discussion_posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "class reads discussion" ON public.discussion_posts FOR SELECT TO authenticated
  USING (public.is_classroom_member(classroom_id, auth.uid()) OR public.is_classroom_teacher(classroom_id, auth.uid()));
CREATE POLICY "class posts discussion" ON public.discussion_posts FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid() AND (public.is_classroom_member(classroom_id, auth.uid()) OR public.is_classroom_teacher(classroom_id, auth.uid())));
CREATE POLICY "author edits post" ON public.discussion_posts FOR UPDATE TO authenticated USING (author_id = auth.uid());
CREATE POLICY "author or teacher deletes post" ON public.discussion_posts FOR DELETE TO authenticated
  USING (author_id = auth.uid() OR public.is_classroom_teacher(classroom_id, auth.uid()));

CREATE TABLE public.calendar_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  kind text NOT NULL DEFAULT 'class',
  meeting_url text,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.calendar_events TO authenticated;
GRANT ALL ON public.calendar_events TO service_role;
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "class reads calendar" ON public.calendar_events FOR SELECT TO authenticated
  USING (public.is_classroom_member(classroom_id, auth.uid()) OR public.is_classroom_teacher(classroom_id, auth.uid()));
CREATE POLICY "teachers manage calendar" ON public.calendar_events FOR ALL TO authenticated
  USING (public.is_classroom_teacher(classroom_id, auth.uid()))
  WITH CHECK (public.is_classroom_teacher(classroom_id, auth.uid()));

-- ============ NOTIFICATIONS / CERTIFICATES ============
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read own notifications" ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "create notifications" ON public.notifications FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "update own notifications" ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "delete own notifications" ON public.notifications FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  classroom_id uuid REFERENCES public.classrooms(id) ON DELETE SET NULL,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  title text NOT NULL,
  detail text,
  score numeric,
  issued_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.certificates TO authenticated;
GRANT ALL ON public.certificates TO service_role;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read certificates" ON public.certificates FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_parent_of(auth.uid(), user_id) OR (classroom_id IS NOT NULL AND public.is_classroom_teacher(classroom_id, auth.uid())));
CREATE POLICY "issue certificates" ON public.certificates FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR (classroom_id IS NOT NULL AND public.is_classroom_teacher(classroom_id, auth.uid())));
CREATE POLICY "teacher deletes certificate" ON public.certificates FOR DELETE TO authenticated
  USING (classroom_id IS NOT NULL AND public.is_classroom_teacher(classroom_id, auth.uid()));
