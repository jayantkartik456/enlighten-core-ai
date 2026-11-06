ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS age integer,
  ADD COLUMN IF NOT EXISTS grade smallint,
  ADD COLUMN IF NOT EXISTS preferred_language text NOT NULL DEFAULT 'English';

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_age_range_check CHECK (age IS NULL OR age BETWEEN 5 AND 120),
  ADD CONSTRAINT profiles_grade_range_check CHECK (grade IS NULL OR grade BETWEEN 1 AND 12);

GRANT UPDATE (age, grade, preferred_language) ON public.profiles TO authenticated;