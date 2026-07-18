
ALTER TABLE public.quizzes
  ADD COLUMN IF NOT EXISTS time_limit_seconds integer NOT NULL DEFAULT 300,
  ADD COLUMN IF NOT EXISTS xp_reward integer NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS coin_reward integer NOT NULL DEFAULT 10;

ALTER TABLE public.quiz_questions
  ADD COLUMN IF NOT EXISTS question_type text NOT NULL DEFAULT 'mcq',
  ADD COLUMN IF NOT EXISTS correct_answer jsonb,
  ADD COLUMN IF NOT EXISTS pairs jsonb,
  ADD COLUMN IF NOT EXISTS blanks jsonb,
  ADD COLUMN IF NOT EXISTS starter_code text,
  ADD COLUMN IF NOT EXISTS language text;

ALTER TABLE public.quiz_questions ALTER COLUMN correct_index DROP NOT NULL;

ALTER TABLE public.quiz_questions
  ADD CONSTRAINT quiz_questions_type_check
  CHECK (question_type IN ('mcq','true_false','fill_blank','match_pairs','code'));

-- Time-taken tracking on attempts
ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS time_taken_seconds integer,
  ADD COLUMN IF NOT EXISTS answers jsonb;

CREATE OR REPLACE FUNCTION public.get_leaderboard(_quiz_id uuid DEFAULT NULL, _limit int DEFAULT 25)
RETURNS TABLE (
  user_id uuid,
  display_name text,
  avatar_url text,
  best_score_pct numeric,
  attempts_count bigint,
  total_xp integer,
  streak integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id AS user_id,
    COALESCE(p.display_name, 'Learner') AS display_name,
    p.avatar_url,
    COALESCE(
      (SELECT MAX(qa.score::numeric / NULLIF(qa.total,0) * 100)
       FROM public.quiz_attempts qa
       WHERE qa.user_id = p.id
         AND (_quiz_id IS NULL OR qa.quiz_id = _quiz_id)),
      0
    )::numeric(6,2) AS best_score_pct,
    (SELECT COUNT(*)
       FROM public.quiz_attempts qa2
       WHERE qa2.user_id = p.id
         AND (_quiz_id IS NULL OR qa2.quiz_id = _quiz_id)) AS attempts_count,
    p.xp AS total_xp,
    p.streak
  FROM public.profiles p
  ORDER BY p.xp DESC, best_score_pct DESC NULLS LAST
  LIMIT _limit;
$$;

GRANT EXECUTE ON FUNCTION public.get_leaderboard(uuid, int) TO authenticated, anon;
