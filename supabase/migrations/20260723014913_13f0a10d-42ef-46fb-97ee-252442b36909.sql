
-- classrooms
CREATE TABLE public.classrooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  subject text,
  description text,
  join_code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.classrooms TO authenticated;
GRANT ALL ON public.classrooms TO service_role;
ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;

-- classroom_members
CREATE TABLE public.classroom_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('teacher','student')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (classroom_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.classroom_members TO authenticated;
GRANT ALL ON public.classroom_members TO service_role;
ALTER TABLE public.classroom_members ENABLE ROW LEVEL SECURITY;

-- helper: is user a member of a classroom (avoid RLS recursion)
CREATE OR REPLACE FUNCTION public.is_classroom_member(_classroom_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.classroom_members
    WHERE classroom_id = _classroom_id AND user_id = _user_id
  );
$$;
REVOKE EXECUTE ON FUNCTION public.is_classroom_member(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_classroom_member(uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_classroom_owner(_classroom_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.classrooms WHERE id = _classroom_id AND owner_id = _user_id);
$$;
REVOKE EXECUTE ON FUNCTION public.is_classroom_owner(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_classroom_owner(uuid, uuid) TO authenticated, service_role;

-- classrooms policies
CREATE POLICY "Owners and members can view classroom" ON public.classrooms
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.is_classroom_member(id, auth.uid()));
CREATE POLICY "Any authed user can create classroom" ON public.classrooms
  FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Owner can update classroom" ON public.classrooms
  FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Owner can delete classroom" ON public.classrooms
  FOR DELETE TO authenticated USING (owner_id = auth.uid());

-- Anyone signed-in can look up a classroom by join_code to join (limited surface via app)
CREATE POLICY "Signed-in can lookup by join_code" ON public.classrooms
  FOR SELECT TO authenticated USING (true);

-- classroom_members policies
CREATE POLICY "Members can view roster" ON public.classroom_members
  FOR SELECT TO authenticated
  USING (public.is_classroom_member(classroom_id, auth.uid()) OR public.is_classroom_owner(classroom_id, auth.uid()));
CREATE POLICY "User can join a classroom as student" ON public.classroom_members
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND role = 'student');
CREATE POLICY "User can leave classroom" ON public.classroom_members
  FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Owner can remove members" ON public.classroom_members
  FOR DELETE TO authenticated USING (public.is_classroom_owner(classroom_id, auth.uid()));

-- classroom_assignments
CREATE TABLE public.classroom_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  course_id uuid REFERENCES public.courses(id) ON DELETE SET NULL,
  quiz_id uuid REFERENCES public.quizzes(id) ON DELETE SET NULL,
  due_at timestamptz,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.classroom_assignments TO authenticated;
GRANT ALL ON public.classroom_assignments TO service_role;
ALTER TABLE public.classroom_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view assignments" ON public.classroom_assignments
  FOR SELECT TO authenticated
  USING (public.is_classroom_member(classroom_id, auth.uid()) OR public.is_classroom_owner(classroom_id, auth.uid()));
CREATE POLICY "Owner can create assignments" ON public.classroom_assignments
  FOR INSERT TO authenticated
  WITH CHECK (public.is_classroom_owner(classroom_id, auth.uid()) AND created_by = auth.uid());
CREATE POLICY "Owner can update assignments" ON public.classroom_assignments
  FOR UPDATE TO authenticated
  USING (public.is_classroom_owner(classroom_id, auth.uid()))
  WITH CHECK (public.is_classroom_owner(classroom_id, auth.uid()));
CREATE POLICY "Owner can delete assignments" ON public.classroom_assignments
  FOR DELETE TO authenticated USING (public.is_classroom_owner(classroom_id, auth.uid()));

-- library_items (public catalog)
CREATE TABLE public.library_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  author text,
  description text,
  category text NOT NULL DEFAULT 'general',
  cover_url text,
  resource_url text NOT NULL,
  resource_type text NOT NULL DEFAULT 'article' CHECK (resource_type IN ('book','pdf','article','video','course')),
  tags text[] DEFAULT '{}',
  featured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.library_items TO anon, authenticated;
GRANT ALL ON public.library_items TO service_role;
ALTER TABLE public.library_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Library is public" ON public.library_items FOR SELECT USING (true);

-- library_saves
CREATE TABLE public.library_saves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.library_items(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, item_id)
);
GRANT SELECT, INSERT, DELETE ON public.library_saves TO authenticated;
GRANT ALL ON public.library_saves TO service_role;
ALTER TABLE public.library_saves ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own saves" ON public.library_saves
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- updated_at triggers
CREATE OR REPLACE FUNCTION public.touch_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER trg_classrooms_touch BEFORE UPDATE ON public.classrooms
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_classroom_assignments_touch BEFORE UPDATE ON public.classroom_assignments
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_library_items_touch BEFORE UPDATE ON public.library_items
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Auto-add owner as teacher member when a classroom is created
CREATE OR REPLACE FUNCTION public.add_owner_as_teacher() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.classroom_members (classroom_id, user_id, role)
  VALUES (NEW.id, NEW.owner_id, 'teacher')
  ON CONFLICT (classroom_id, user_id) DO NOTHING;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_classrooms_owner_member AFTER INSERT ON public.classrooms
  FOR EACH ROW EXECUTE FUNCTION public.add_owner_as_teacher();

-- Seed a few library items (public curated content, permissive/CC/public-domain sources)
INSERT INTO public.library_items (title, author, description, category, cover_url, resource_url, resource_type, tags, featured) VALUES
  ('Eloquent JavaScript, 3rd Edition', 'Marijn Haverbeke', 'A modern, freely available introduction to JavaScript, programming, and the wonders of the digital.', 'programming', 'https://eloquentjavascript.net/img/cover.jpg', 'https://eloquentjavascript.net/', 'book', ARRAY['javascript','beginner','web'], true),
  ('Automate the Boring Stuff with Python', 'Al Sweigart', 'Practical programming for total beginners — free online.', 'programming', 'https://automatetheboringstuff.com/images/atbs2ndcover.png', 'https://automatetheboringstuff.com/', 'book', ARRAY['python','automation','beginner'], true),
  ('The Rust Programming Language', 'Steve Klabnik & Carol Nichols', 'The official Rust book, free and comprehensive.', 'programming', 'https://doc.rust-lang.org/book/img/ferris/does_not_compile.svg', 'https://doc.rust-lang.org/book/', 'book', ARRAY['rust','systems'], true),
  ('MDN Web Docs', 'Mozilla', 'The reference for HTML, CSS, JavaScript, and Web APIs.', 'reference', 'https://developer.mozilla.org/mdn-social-share.cd6c4a5a.png', 'https://developer.mozilla.org/', 'article', ARRAY['web','reference','html','css'], false),
  ('Deep Learning', 'Ian Goodfellow, Yoshua Bengio, Aaron Courville', 'The foundational deep learning textbook — freely readable online.', 'ai', 'https://www.deeplearningbook.org/front_cover.jpg', 'https://www.deeplearningbook.org/', 'book', ARRAY['ai','deep-learning','math'], true),
  ('CS50 — Introduction to Computer Science', 'Harvard University', 'Harvard''s legendary intro to CS — lectures free on YouTube.', 'computer-science', 'https://i.ytimg.com/vi/8mAITcNt710/maxresdefault.jpg', 'https://www.youtube.com/playlist?list=PLhQjrBD2T382_R182iC2gNZI9HzWFMC_8', 'video', ARRAY['cs','harvard','beginner'], true),
  ('3Blue1Brown — Essence of Linear Algebra', 'Grant Sanderson', 'Visual, intuition-first linear algebra series.', 'math', 'https://i.ytimg.com/vi/fNk_zzaMoSs/maxresdefault.jpg', 'https://www.youtube.com/playlist?list=PLZHQObOWTQDPD3MizzM2xVFitgF8hE_ab', 'video', ARRAY['math','linear-algebra'], true),
  ('You Don''t Know JS Yet', 'Kyle Simpson', 'A deep-dive JavaScript series, free on GitHub.', 'programming', 'https://raw.githubusercontent.com/getify/You-Dont-Know-JS/2nd-ed/get-started/images/cover.png', 'https://github.com/getify/You-Dont-Know-JS', 'book', ARRAY['javascript','advanced'], false),
  ('Khan Academy — Algebra 1', 'Khan Academy', 'Complete Algebra 1 course, free.', 'math', 'https://cdn.kastatic.org/images/khan-logo-vertical-transparent.png', 'https://www.khanacademy.org/math/algebra', 'course', ARRAY['math','algebra','school'], false),
  ('The Feynman Lectures on Physics', 'Richard P. Feynman', 'The complete Feynman lectures — free online edition.', 'physics', 'https://www.feynmanlectures.caltech.edu/img/FLP_Cover_Sm.jpg', 'https://www.feynmanlectures.caltech.edu/', 'book', ARRAY['physics','classic'], true),
  ('OpenStax — Biology 2e', 'OpenStax', 'Free peer-reviewed biology textbook.', 'science', 'https://d3bxy9euw4e147.cloudfront.net/oscms-prodcms/media/documents/BiologyForAP_Courses-OP_1.png', 'https://openstax.org/details/books/biology-2e', 'pdf', ARRAY['biology','science','school'], false),
  ('Pro Git', 'Scott Chacon & Ben Straub', 'The complete Pro Git book, free online.', 'programming', 'https://git-scm.com/images/progit2.png', 'https://git-scm.com/book/en/v2', 'book', ARRAY['git','tools'], false);
