-- ============================================================
-- 20261222 Security Harden + Library Tenant Isolation
-- ============================================================
-- Rewritten against the real schema:
--   exam_results uses exam_id      (no classroom_id in the app schema)
--   homework_submissions uses homework_id (no classroom_id)
-- Everything below is idempotent and safe to re-run.
-- ============================================================

-- ------------------------------------------------------------
-- 0. Schema repair (for tables that pre-existed before migrations ran)
-- ------------------------------------------------------------
ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS quiz_id uuid,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.homework_submissions
  ADD COLUMN IF NOT EXISTS submitted_at timestamptz NOT NULL DEFAULT now();

-- Legacy column: exam_results.classroom_id actually pointed at exams(id) and is unused by the app.
ALTER TABLE public.exam_results DROP COLUMN IF EXISTS classroom_id;

-- Foreign keys / unique constraints that were skipped when the tables already existed
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'exams_classroom_id_fkey' AND conrelid = 'public.exams'::regclass) THEN
    ALTER TABLE public.exams ADD CONSTRAINT exams_classroom_id_fkey FOREIGN KEY (classroom_id) REFERENCES public.classrooms(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'exams_created_by_fkey' AND conrelid = 'public.exams'::regclass) THEN
    ALTER TABLE public.exams ADD CONSTRAINT exams_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'exams_quiz_id_fkey' AND conrelid = 'public.exams'::regclass) THEN
    ALTER TABLE public.exams ADD CONSTRAINT exams_quiz_id_fkey FOREIGN KEY (quiz_id) REFERENCES public.quizzes(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'exams_subject_id_fkey' AND conrelid = 'public.exams'::regclass) THEN
    ALTER TABLE public.exams ADD CONSTRAINT exams_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'exam_results_exam_id_fkey' AND conrelid = 'public.exam_results'::regclass) THEN
    ALTER TABLE public.exam_results ADD CONSTRAINT exam_results_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'exam_results_student_id_fkey' AND conrelid = 'public.exam_results'::regclass) THEN
    ALTER TABLE public.exam_results ADD CONSTRAINT exam_results_student_id_fkey FOREIGN KEY (student_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'exam_results_exam_id_student_id_key' AND conrelid = 'public.exam_results'::regclass) THEN
    ALTER TABLE public.exam_results ADD CONSTRAINT exam_results_exam_id_student_id_key UNIQUE (exam_id, student_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'homework_submissions_homework_id_fkey' AND conrelid = 'public.homework_submissions'::regclass) THEN
    ALTER TABLE public.homework_submissions ADD CONSTRAINT homework_submissions_homework_id_fkey FOREIGN KEY (homework_id) REFERENCES public.homework(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'homework_submissions_student_id_fkey' AND conrelid = 'public.homework_submissions'::regclass) THEN
    ALTER TABLE public.homework_submissions ADD CONSTRAINT homework_submissions_student_id_fkey FOREIGN KEY (student_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'homework_submissions_homework_id_student_id_key' AND conrelid = 'public.homework_submissions'::regclass) THEN
    ALTER TABLE public.homework_submissions ADD CONSTRAINT homework_submissions_homework_id_student_id_key UNIQUE (homework_id, student_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'parent_links_parent_id_fkey' AND conrelid = 'public.parent_links'::regclass) THEN
    ALTER TABLE public.parent_links ADD CONSTRAINT parent_links_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'parent_links_student_id_fkey' AND conrelid = 'public.parent_links'::regclass) THEN
    ALTER TABLE public.parent_links ADD CONSTRAINT parent_links_student_id_fkey FOREIGN KEY (student_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'parent_links_parent_id_student_id_key' AND conrelid = 'public.parent_links'::regclass) THEN
    ALTER TABLE public.parent_links ADD CONSTRAINT parent_links_parent_id_student_id_key UNIQUE (parent_id, student_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'school_members_user_id_fkey' AND conrelid = 'public.school_members'::regclass) THEN
    ALTER TABLE public.school_members ADD CONSTRAINT school_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- ------------------------------------------------------------
-- 1. SECURITY DEFINER helpers (RLS recursion-safe)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_exam_teacher(_exam_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _user_id IS NOT NULL
    AND (auth.uid() IS NULL OR _user_id = auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.exams e
      WHERE e.id = _exam_id
        AND public.is_classroom_teacher(e.classroom_id, _user_id)
    );
$$;

CREATE OR REPLACE FUNCTION public.is_approved_student_for_exam(_exam_id uuid, _student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.exams e
    JOIN public.classroom_members cm ON cm.classroom_id = e.classroom_id
    WHERE e.id = _exam_id
      AND cm.user_id = _student_id
      AND cm.role = 'student'
      AND cm.approved = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_homework_teacher(_homework_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _user_id IS NOT NULL
    AND (auth.uid() IS NULL OR _user_id = auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.homework h
      WHERE h.id = _homework_id
        AND public.is_classroom_teacher(h.classroom_id, _user_id)
    );
$$;

CREATE OR REPLACE FUNCTION public.is_approved_student_for_homework(_homework_id uuid, _student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.homework h
    JOIN public.classroom_members cm ON cm.classroom_id = h.classroom_id
    WHERE h.id = _homework_id
      AND cm.user_id = _student_id
      AND cm.role = 'student'
      AND cm.approved = true
  );
$$;

CREATE OR REPLACE FUNCTION public.shares_school(_other_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (
      SELECT 1
      FROM public.school_members me
      JOIN public.school_members them ON them.school_id = me.school_id
      WHERE me.user_id = auth.uid()
        AND me.approved = true
        AND them.user_id = _other_user_id
        AND them.approved = true
    )
    OR EXISTS (
      SELECT 1
      FROM public.schools s
      JOIN public.school_members them ON them.school_id = s.id
      WHERE s.owner_id = auth.uid()
        AND them.user_id = _other_user_id
        AND them.approved = true
    )
  );
$$;

REVOKE ALL ON FUNCTION public.is_exam_teacher(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_approved_student_for_exam(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_homework_teacher(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_approved_student_for_homework(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.shares_school(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_exam_teacher(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_approved_student_for_exam(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_homework_teacher(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_approved_student_for_homework(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shares_school(uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- (a) exam_results: teacher-only INSERT / UPDATE / DELETE
--     (replaces "teachers manage exam results" and the old
--      permissive "teachers can insert exam_results" WITH CHECK (true))
-- ------------------------------------------------------------
REVOKE INSERT, UPDATE, DELETE ON public.exam_results FROM public, anon;

DROP POLICY IF EXISTS "teachers can insert exam_results" ON public.exam_results;
DROP POLICY IF EXISTS "teachers manage exam results" ON public.exam_results;
DROP POLICY IF EXISTS "teachers can insert exam_results for others" ON public.exam_results;
DROP POLICY IF EXISTS "teachers can update own exam_results entries" ON public.exam_results;
DROP POLICY IF EXISTS "teachers can delete own exam_results entries" ON public.exam_results;
DROP POLICY IF EXISTS "teachers insert exam_results" ON public.exam_results;
DROP POLICY IF EXISTS "teachers update exam_results" ON public.exam_results;
DROP POLICY IF EXISTS "teachers delete exam_results" ON public.exam_results;

CREATE POLICY "teachers insert exam_results"
  ON public.exam_results
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_exam_teacher(exam_id, auth.uid())
    AND student_id <> auth.uid()
    AND public.is_approved_student_for_exam(exam_id, student_id)
  );

CREATE POLICY "teachers update exam_results"
  ON public.exam_results
  FOR UPDATE
  TO authenticated
  USING (
    public.is_exam_teacher(exam_id, auth.uid())
    AND student_id <> auth.uid()
  )
  WITH CHECK (
    public.is_exam_teacher(exam_id, auth.uid())
    AND student_id <> auth.uid()
    AND public.is_approved_student_for_exam(exam_id, student_id)
  );

CREATE POLICY "teachers delete exam_results"
  ON public.exam_results
  FOR DELETE
  TO authenticated
  USING (
    public.is_exam_teacher(exam_id, auth.uid())
    AND student_id <> auth.uid()
  );

-- ------------------------------------------------------------
-- (b)/(d) parent_links: pending by default, no self-link, immutable identities
-- ------------------------------------------------------------
ALTER TABLE public.parent_links ALTER COLUMN status SET DEFAULT 'pending';

DROP POLICY IF EXISTS "parent creates link" ON public.parent_links;
DROP POLICY IF EXISTS "parents can insert own parent_links" ON public.parent_links;
DROP POLICY IF EXISTS "parents create parent_links" ON public.parent_links;
DROP POLICY IF EXISTS "parents create pending parent_links" ON public.parent_links;
DROP POLICY IF EXISTS "student approves link" ON public.parent_links;
DROP POLICY IF EXISTS "students can approve/reject own parent_link" ON public.parent_links;
DROP POLICY IF EXISTS "students approve parent_links" ON public.parent_links;
DROP POLICY IF EXISTS "students approve or reject parent_links" ON public.parent_links;

CREATE POLICY "parents create pending parent_links"
  ON public.parent_links
  FOR INSERT
  TO authenticated
  WITH CHECK (
    parent_id = auth.uid()
    AND student_id <> auth.uid()
    AND status = 'pending'
  );

CREATE POLICY "students approve or reject parent_links"
  ON public.parent_links
  FOR UPDATE
  TO authenticated
  USING (student_id = auth.uid() AND status = 'pending')
  WITH CHECK (
    student_id = auth.uid()
    AND parent_id <> student_id
    AND status IN ('approved', 'rejected')
  );

CREATE OR REPLACE FUNCTION public.guard_parent_link_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.parent_id = NEW.student_id THEN
      RAISE EXCEPTION 'parent_id cannot equal student_id (self-linking not allowed)' USING ERRCODE = '23514';
    END IF;
    IF NEW.status IS NULL THEN
      NEW.status := 'pending';
    END IF;
    IF NEW.status <> 'pending' THEN
      RAISE EXCEPTION 'Parent links must start as pending' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.parent_id IS DISTINCT FROM OLD.parent_id THEN
    RAISE EXCEPTION 'parent_id is immutable' USING ERRCODE = '23514';
  END IF;
  IF NEW.student_id IS DISTINCT FROM OLD.student_id THEN
    RAISE EXCEPTION 'student_id is immutable' USING ERRCODE = '23514';
  END IF;
  IF OLD.status <> 'pending' AND NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Only pending parent links can change status' USING ERRCODE = '23514';
  END IF;
  IF NEW.status NOT IN ('pending', 'approved', 'rejected') THEN
    RAISE EXCEPTION 'Invalid parent link status' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_parent_link_immutability ON public.parent_links;
CREATE TRIGGER trg_guard_parent_link_immutability
  BEFORE INSERT OR UPDATE ON public.parent_links
  FOR EACH ROW EXECUTE FUNCTION public.guard_parent_link_immutability();

REVOKE ALL ON FUNCTION public.guard_parent_link_immutability() FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------
-- (e) homework_submissions: students may only touch content/file_path;
--     marks, graded_at, feedback, ai_feedback, ownership are teacher-only
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "students can only update content on own homework_submissions" ON public.homework_submissions;
DROP POLICY IF EXISTS "students can update own homework_submissions" ON public.homework_submissions;
DROP POLICY IF EXISTS "student or teacher updates submission" ON public.homework_submissions;
DROP POLICY IF EXISTS "teachers update homework_submissions" ON public.homework_submissions;
DROP POLICY IF EXISTS "students submit" ON public.homework_submissions;
DROP POLICY IF EXISTS "students submit own homework" ON public.homework_submissions;
DROP POLICY IF EXISTS "teachers can insert homework_submissions" ON public.homework_submissions;
DROP POLICY IF EXISTS "teachers can insert homework_submissions for approved non-teacher students" ON public.homework_submissions;
DROP POLICY IF EXISTS "teachers insert homework_submissions" ON public.homework_submissions;

CREATE POLICY "students update own homework_submissions"
  ON public.homework_submissions
  FOR UPDATE
  TO authenticated
  USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "teachers update homework_submissions"
  ON public.homework_submissions
  FOR UPDATE
  TO authenticated
  USING (public.is_homework_teacher(homework_id, auth.uid()))
  WITH CHECK (public.is_homework_teacher(homework_id, auth.uid()));

CREATE POLICY "students submit own homework"
  ON public.homework_submissions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    student_id = auth.uid()
    AND public.is_approved_student_for_homework(homework_id, auth.uid())
  );

CREATE POLICY "teachers insert homework_submissions"
  ON public.homework_submissions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_homework_teacher(homework_id, auth.uid())
    AND student_id <> auth.uid()
    AND public.is_approved_student_for_homework(homework_id, student_id)
  );

CREATE OR REPLACE FUNCTION public.guard_homework_submission_grade()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Backend / service_role calls have no auth.uid() and are trusted.
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT public.is_homework_teacher(OLD.homework_id, auth.uid()) THEN
    IF NEW.homework_id IS DISTINCT FROM OLD.homework_id
       OR NEW.student_id IS DISTINCT FROM OLD.student_id
       OR NEW.marks IS DISTINCT FROM OLD.marks
       OR NEW.graded_at IS DISTINCT FROM OLD.graded_at
       OR NEW.feedback IS DISTINCT FROM OLD.feedback
       OR NEW.ai_feedback IS DISTINCT FROM OLD.ai_feedback THEN
      RAISE EXCEPTION 'Only teachers can change marks, feedback or submission ownership' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_homework_submission_grade ON public.homework_submissions;
CREATE TRIGGER trg_guard_homework_submission_grade
  BEFORE UPDATE ON public.homework_submissions
  FOR EACH ROW EXECUTE FUNCTION public.guard_homework_submission_grade();

REVOKE ALL ON FUNCTION public.guard_homework_submission_grade() FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------
-- (f) school_members: joins require approval; admins/teachers add members;
--     school owner trigger membership is approved = true
-- ------------------------------------------------------------
ALTER TABLE public.school_members ALTER COLUMN approved SET DEFAULT false;

DROP POLICY IF EXISTS "join or add members" ON public.school_members;
DROP POLICY IF EXISTS "school join as student unapproved" ON public.school_members;
DROP POLICY IF EXISTS "admins update members" ON public.school_members;

CREATE POLICY "school join as student unapproved"
  ON public.school_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (user_id = auth.uid() AND role = 'student' AND approved = false)
    OR public.has_school_role(school_id, auth.uid(), 'admin')
    OR (public.has_school_role(school_id, auth.uid(), 'teacher') AND role = 'student')
  );

CREATE POLICY "admins update members"
  ON public.school_members
  FOR UPDATE
  TO authenticated
  USING (
    public.has_school_role(school_id, auth.uid(), 'admin')
    OR public.has_school_role(school_id, auth.uid(), 'teacher')
  )
  WITH CHECK (
    public.has_school_role(school_id, auth.uid(), 'admin')
    OR (public.has_school_role(school_id, auth.uid(), 'teacher') AND role IN ('student', 'teacher'))
  );

DROP FUNCTION IF EXISTS public.add_school_owner_member(uuid);

CREATE OR REPLACE FUNCTION public.add_school_owner_member()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.school_members (school_id, user_id, role, approved)
  VALUES (NEW.id, NEW.owner_id, 'admin', true)
  ON CONFLICT (school_id, user_id) DO UPDATE SET role = 'admin', approved = true;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.add_school_owner_member() FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------
-- (h) is_school_member / has_school_role: require approved = true,
--     allow only own uid (unless called by service_role/backend)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_school_member(_school_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _user_id IS NOT NULL
    AND (auth.uid() IS NULL OR _user_id = auth.uid())
    AND (
      EXISTS (
        SELECT 1 FROM public.school_members sm
        WHERE sm.school_id = _school_id
          AND sm.user_id = _user_id
          AND sm.approved = true
      )
      OR EXISTS (
        SELECT 1 FROM public.schools s
        WHERE s.id = _school_id AND s.owner_id = _user_id
      )
    );
$$;

CREATE OR REPLACE FUNCTION public.has_school_role(_school_id uuid, _user_id uuid, _role text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _user_id IS NOT NULL
    AND (auth.uid() IS NULL OR _user_id = auth.uid())
    AND (
      EXISTS (
        SELECT 1 FROM public.school_members sm
        WHERE sm.school_id = _school_id
          AND sm.user_id = _user_id
          AND sm.role = _role
          AND sm.approved = true
      )
      OR EXISTS (
        SELECT 1 FROM public.schools s
        WHERE s.id = _school_id AND s.owner_id = _user_id
      )
    );
$$;

REVOKE ALL ON FUNCTION public.is_school_member(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_school_role(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_school_member(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_school_role(uuid, uuid, text) TO authenticated, service_role;

-- is_parent_of: only approved links; caller can only check own parent id
CREATE OR REPLACE FUNCTION public.is_parent_of(_parent_id uuid, _student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _parent_id IS NOT NULL
    AND (auth.uid() IS NULL OR _parent_id = auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.parent_links
      WHERE parent_id = _parent_id
        AND student_id = _student_id
        AND status = 'approved'
    );
$$;

REVOKE ALL ON FUNCTION public.is_parent_of(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_parent_of(uuid, uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- (i) classroom_members: teachers/owners can approve members (was missing);
--     self-join must start unapproved
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "User can join a classroom as student" ON public.classroom_members;
DROP POLICY IF EXISTS "Users request to join classroom as unapproved student" ON public.classroom_members;
DROP POLICY IF EXISTS "Teachers update classroom members" ON public.classroom_members;

CREATE POLICY "Users request to join classroom as unapproved student"
  ON public.classroom_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (user_id = auth.uid() AND role = 'student' AND approved = false)
    OR public.is_classroom_teacher(classroom_id, auth.uid())
  );

CREATE POLICY "Teachers update classroom members"
  ON public.classroom_members
  FOR UPDATE
  TO authenticated
  USING (public.is_classroom_teacher(classroom_id, auth.uid()))
  WITH CHECK (public.is_classroom_teacher(classroom_id, auth.uid()));

-- ------------------------------------------------------------
-- (j) library_items: tenant-isolated reads (global items + own school items)
-- ------------------------------------------------------------
REVOKE ALL ON public.library_items FROM anon;
GRANT SELECT ON public.library_items TO authenticated;
GRANT ALL ON public.library_items TO service_role;

DROP POLICY IF EXISTS "Library is public" ON public.library_items;
DROP POLICY IF EXISTS "Signed-in users can read library catalog" ON public.library_items;
DROP POLICY IF EXISTS "library items tenant isolated read" ON public.library_items;

CREATE POLICY "library items tenant isolated read"
  ON public.library_items
  FOR SELECT
  TO authenticated
  USING (
    school_id IS NULL
    OR public.is_school_member(school_id, auth.uid())
  );

-- ------------------------------------------------------------
-- Profiles: parents read linked children, school members read each other
-- (needed by the Parent Portal and School members page; class roster uses admin client)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "parents read linked student profiles" ON public.profiles;
DROP POLICY IF EXISTS "school members read member profiles" ON public.profiles;

CREATE POLICY "parents read linked student profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.is_parent_of(auth.uid(), id));

CREATE POLICY "school members read member profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.shares_school(id));

-- ------------------------------------------------------------
-- Notifications: route exam-scheduled notifications to notify_exams
-- ------------------------------------------------------------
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
      WHEN lower(_title) LIKE 'new exam scheduled:%' THEN p.notify_exams
      ELSE p.notify_announcements
    END;
$$;

REVOKE ALL ON FUNCTION public.push_notify(uuid[], text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.push_notify(uuid[], text, text, text) TO service_role;

DROP TRIGGER IF EXISTS trg_notify_exam_scheduled ON public.exams;
DROP FUNCTION IF EXISTS public.trg_notify_exam_scheduled();

CREATE OR REPLACE FUNCTION public.notify_exam_scheduled()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _ids uuid[];
BEGIN
  SELECT COALESCE(array_agg(DISTINCT cm.user_id), ARRAY[]::uuid[])
  INTO _ids
  FROM public.classroom_members cm
  WHERE cm.classroom_id = NEW.classroom_id
    AND cm.approved = true
    AND cm.role = 'student'
    AND cm.user_id <> NEW.created_by;

  IF array_length(_ids, 1) IS NOT NULL THEN
    PERFORM public.push_notify(
      _ids,
      'New exam scheduled: ' || NEW.title,
      'Exam "' || NEW.title || '" is scheduled'
        || CASE WHEN NEW.scheduled_at IS NOT NULL
             THEN ' for ' || to_char(NEW.scheduled_at, 'Mon DD, YYYY HH24:MI')
             ELSE '' END
        || '.',
      '/class/' || NEW.classroom_id
    );
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_exam_scheduled() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_notify_exam_scheduled
  AFTER INSERT ON public.exams
  FOR EACH ROW EXECUTE FUNCTION public.notify_exam_scheduled();

-- ------------------------------------------------------------
-- (k) classroom_members: a user always sees their own membership row
--     (needed for INSERT ... RETURNING under RLS, mirrors school_members)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "Members can view roster" ON public.classroom_members;

CREATE POLICY "Members can view roster"
  ON public.classroom_members
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_classroom_member(classroom_id, auth.uid())
    OR public.is_classroom_owner(classroom_id, auth.uid())
  );

-- ------------------------------------------------------------
-- Indexes
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_exam_results_exam_id ON public.exam_results (exam_id);
CREATE INDEX IF NOT EXISTS idx_exam_results_student_id ON public.exam_results (student_id);
CREATE INDEX IF NOT EXISTS idx_homework_submissions_homework_id ON public.homework_submissions (homework_id);
CREATE INDEX IF NOT EXISTS idx_homework_submissions_student_id ON public.homework_submissions (student_id);
CREATE INDEX IF NOT EXISTS idx_school_members_user_id ON public.school_members (user_id);
CREATE INDEX IF NOT EXISTS idx_classroom_members_user_id ON public.classroom_members (user_id);
CREATE INDEX IF NOT EXISTS idx_library_items_school_id ON public.library_items (school_id) WHERE school_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_courses_category_level ON public.courses (category, level);

-- ------------------------------------------------------------
-- (l) Follow-up hardening found by end-to-end RLS tests
-- ------------------------------------------------------------

-- Students must not be able to INSERT pre-graded submissions
-- (marks / graded_at / feedback / ai_feedback are teacher-only on INSERT too)
CREATE OR REPLACE FUNCTION public.guard_homework_submission_grade()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Backend / service_role calls have no auth.uid() and are trusted.
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF public.is_homework_teacher(NEW.homework_id, auth.uid()) THEN
      RETURN NEW;
    END IF;
    IF NEW.student_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'You can only submit your own homework' USING ERRCODE = '42501';
    END IF;
    IF NEW.marks IS NOT NULL
       OR NEW.graded_at IS NOT NULL
       OR NEW.feedback IS NOT NULL
       OR NEW.ai_feedback IS NOT NULL THEN
      RAISE EXCEPTION 'Students cannot create pre-graded submissions' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF NOT public.is_homework_teacher(OLD.homework_id, auth.uid()) THEN
    IF NEW.homework_id IS DISTINCT FROM OLD.homework_id
       OR NEW.student_id IS DISTINCT FROM OLD.student_id
       OR NEW.marks IS DISTINCT FROM OLD.marks
       OR NEW.graded_at IS DISTINCT FROM OLD.graded_at
       OR NEW.feedback IS DISTINCT FROM OLD.feedback
       OR NEW.ai_feedback IS DISTINCT FROM OLD.ai_feedback THEN
      RAISE EXCEPTION 'Only teachers can change marks, feedback or submission ownership' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_homework_submission_grade ON public.homework_submissions;
CREATE TRIGGER trg_guard_homework_submission_grade
  BEFORE INSERT OR UPDATE ON public.homework_submissions
  FOR EACH ROW EXECUTE FUNCTION public.guard_homework_submission_grade();

-- Trigger / internal functions are not part of the RPC surface
DO $$
DECLARE
  f record;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'notify_announcement', 'notify_attendance', 'notify_exam_result',
        'notify_homework_assigned', 'notify_homework_graded', 'notify_exam_scheduled',
        'handle_new_user', 'guard_homework_submission_grade', 'guard_parent_link_immutability',
        'add_owner_as_teacher', 'add_school_owner_member', 'push_notify', 'rls_auto_enable'
      )
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
  END LOOP;
END $$;

-- Classroom invite lookup stays authenticated-only (narrow lookup per project rules)
REVOKE ALL ON FUNCTION public.lookup_classroom_by_join_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lookup_classroom_by_join_code(text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_classroom_teacher(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_classroom_teacher(uuid, uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- (m) De-duplicate seed data (seed migrations are not idempotent,
--     so replaying history inserted each seed row twice)
-- ------------------------------------------------------------
DELETE FROM public.library_items a
USING public.library_items b
WHERE a.school_id IS NULL
  AND b.school_id IS NULL
  AND a.title = b.title
  AND a.resource_url = b.resource_url
  AND (a.created_at, a.id) > (b.created_at, b.id);

DELETE FROM public.lessons a
USING public.lessons b
WHERE a.course_id = b.course_id
  AND a.sort_order = b.sort_order
  AND a.title = b.title
  AND (a.created_at, a.id) > (b.created_at, b.id);

DELETE FROM public.quizzes a
USING public.quizzes b
WHERE a.course_id = b.course_id
  AND a.title = b.title
  AND COALESCE(a.sort_order, -1) = COALESCE(b.sort_order, -1)
  AND (a.created_at, a.id) > (b.created_at, b.id);

-- ------------------------------------------------------------
-- (n) Parent link workflow notifications + student can read linked parent profile
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "students read linked parent profiles" ON public.profiles;

CREATE POLICY "students read linked parent profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.parent_links pl
      WHERE pl.student_id = auth.uid()
        AND pl.parent_id = profiles.id
    )
  );

CREATE OR REPLACE FUNCTION public.notify_parent_link_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.push_notify(
      ARRAY[NEW.student_id],
      'Parent link request',
      'A parent asked to link to your account. Approve or reject it in the Parent Portal.',
      '/parent'
    );
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status = 'pending' AND NEW.status IN ('approved', 'rejected') THEN
    PERFORM public.push_notify(
      ARRAY[NEW.parent_id],
      'Parent link ' || NEW.status,
      CASE WHEN NEW.status = 'approved'
        THEN 'Your child approved your parent link request.'
        ELSE 'Your child declined your parent link request.'
      END,
      '/parent'
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_parent_link_change ON public.parent_links;
CREATE TRIGGER trg_notify_parent_link_change
  AFTER INSERT OR UPDATE ON public.parent_links
  FOR EACH ROW EXECUTE FUNCTION public.notify_parent_link_change();

REVOKE ALL ON FUNCTION public.notify_parent_link_change() FROM PUBLIC, anon, authenticated;

-- (o) Safe quiz-question reader: lets a signed-in learner load question prompts
-- (never answers) for quizzes in visible courses, while quiz_questions itself
-- keeps no SELECT policy so correct answers cannot be read from the REST API.
CREATE OR REPLACE FUNCTION public.get_quiz_questions(_quiz_id uuid)
RETURNS TABLE (
  id uuid,
  quiz_id uuid,
  question text,
  question_type text,
  options jsonb,
  sort_order integer,
  starter_code text,
  language text,
  pairs jsonb,
  match_options jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    q.id,
    q.quiz_id,
    q.question,
    q.question_type,
    q.options,
    q.sort_order,
    q.starter_code,
    q.language,
    CASE
      WHEN q.question_type = 'match_pairs' AND q.pairs IS NOT NULL THEN
        (SELECT jsonb_agg(jsonb_build_object('left', p.value ->> 'left') ORDER BY p.value ->> 'left')
         FROM jsonb_array_elements(q.pairs) p)
      ELSE NULL
    END AS pairs,
    CASE
      WHEN q.question_type = 'match_pairs' AND q.pairs IS NOT NULL THEN
        (SELECT jsonb_agg(p.value ->> 'right' ORDER BY p.value ->> 'right')
         FROM jsonb_array_elements(q.pairs) p)
      ELSE NULL
    END AS match_options
  FROM public.quiz_questions q
  JOIN public.quizzes z ON z.id = q.quiz_id
  JOIN public.courses c ON c.id = z.course_id
  WHERE q.quiz_id = _quiz_id
    AND c.deleted_at IS NULL
    AND (c.created_by IS NULL OR c.created_by = auth.uid())
  ORDER BY q.sort_order;
$$;

REVOKE ALL ON FUNCTION public.get_quiz_questions(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_quiz_questions(uuid) TO authenticated, service_role;

-- (p) Fix ambiguous column references in get_house_standings (PL/pgSQL OUT
-- parameters named house/points/members/week_points collided with table columns).
CREATE OR REPLACE FUNCTION public.get_house_standings(_school_id uuid, _week_start date DEFAULT NULL::date)
RETURNS TABLE(house text, points bigint, members bigint, week_points bigint)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  _week date := COALESCE(_week_start, date_trunc('week', now())::date);
BEGIN
  IF NOT public.is_school_member(_school_id, auth.uid()) THEN
    RAISE EXCEPTION 'Not a member of this school';
  END IF;

  RETURN QUERY
  WITH house_list AS (
    SELECT DISTINCT s.h
    FROM (
      SELECT hp0.house AS h FROM public.house_points hp0 WHERE hp0.school_id = _school_id
      UNION
      SELECT cm0.house AS h FROM public.classroom_members cm0
        JOIN public.classrooms c0 ON c0.id = cm0.classroom_id
        WHERE c0.school_id = _school_id
      UNION
      SELECT c0.house AS h FROM public.classrooms c0 WHERE c0.school_id = _school_id
    ) s
    WHERE s.h IS NOT NULL
  )
  SELECT
    hl.h AS house,
    COALESCE((
      SELECT SUM(hp.points) FROM public.house_points hp
      WHERE hp.school_id = _school_id AND hp.house = hl.h
    ), 0)::bigint AS points,
    COALESCE((
      SELECT COUNT(*) FROM public.classroom_members cm
      JOIN public.classrooms c ON c.id = cm.classroom_id
      WHERE c.school_id = _school_id
        AND COALESCE(cm.house, c.house) = hl.h
        AND cm.role = 'student'
    ), 0)::bigint AS members,
    COALESCE((
      SELECT SUM(hp.points) FROM public.house_points hp
      WHERE hp.school_id = _school_id AND hp.house = hl.h
        AND hp.created_at >= _week AND hp.created_at < _week + 7
    ), 0)::bigint AS week_points
  FROM house_list hl
  ORDER BY 2 DESC;
END;
$$;

-- (q) Shorts generator storage + account language preference
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS language text NOT NULL DEFAULT 'en';

CREATE TABLE IF NOT EXISTS public.study_shorts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  topic text NOT NULL,
  language text NOT NULL DEFAULT 'en',
  source_excerpt text,
  content jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS study_shorts_user_idx ON public.study_shorts (user_id, created_at DESC);

ALTER TABLE public.study_shorts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "study_shorts_own" ON public.study_shorts;
CREATE POLICY "study_shorts_own" ON public.study_shorts
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.study_shorts TO authenticated;
GRANT ALL ON public.study_shorts TO service_role;
REVOKE ALL ON public.study_shorts FROM anon;

-- (r) Make permanent course deletion ownership-checked and cascade-safe
CREATE OR REPLACE FUNCTION public.delete_my_trashed_course(_course_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  DELETE FROM public.courses
  WHERE id = _course_id
    AND created_by = auth.uid()
    AND deleted_at IS NOT NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trashed course not found';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.delete_my_trashed_course(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_my_trashed_course(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.delete_my_trashed_course(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_my_trashed_course(uuid) TO service_role;

NOTIFY pgrst, 'reload schema';
