
-- 1) Restrict SECURITY DEFINER functions
REVOKE EXECUTE ON FUNCTION public.get_leaderboard(uuid, int) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_leaderboard(uuid, int) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_leaderboard(uuid, int) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM authenticated;

-- 2) Lock quiz_questions from public API; expose a safe view instead
DROP POLICY IF EXISTS quiz_questions_public_read ON public.quiz_questions;
REVOKE SELECT ON public.quiz_questions FROM anon;
REVOKE SELECT ON public.quiz_questions FROM authenticated;

CREATE OR REPLACE VIEW public.quiz_questions_safe
WITH (security_invoker = false, security_barrier = true) AS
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
    WHEN q.question_type = 'match_pairs' AND q.pairs IS NOT NULL
    THEN (
      SELECT jsonb_agg(jsonb_build_object('left', p->>'left') ORDER BY p->>'left')
      FROM jsonb_array_elements(q.pairs) p
    )
    ELSE NULL
  END AS pairs,
  CASE
    WHEN q.question_type = 'match_pairs' AND q.pairs IS NOT NULL
    THEN (
      SELECT jsonb_agg(p->>'right' ORDER BY p->>'right')
      FROM jsonb_array_elements(q.pairs) p
    )
    ELSE NULL
  END AS match_options
FROM public.quiz_questions q;

GRANT SELECT ON public.quiz_questions_safe TO anon, authenticated;

-- 3) Server-side quiz grading + rewards
CREATE OR REPLACE FUNCTION public.submit_quiz_attempt(
  _quiz_id uuid,
  _answers jsonb,
  _time_taken_seconds int
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _q record;
  _a jsonb;
  _correct int := 0;
  _total int := 0;
  _quiz record;
  _xp int;
  _coins int;
  _attempt uuid;
  _is_correct boolean;
  _results jsonb := '[]'::jsonb;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO _quiz FROM public.quizzes WHERE id = _quiz_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quiz not found';
  END IF;

  FOR _q IN
    SELECT * FROM public.quiz_questions
    WHERE quiz_id = _quiz_id
    ORDER BY sort_order
  LOOP
    _total := _total + 1;
    _a := _answers -> _q.id::text;
    _is_correct := false;

    IF _a IS NOT NULL THEN
      IF _q.question_type IN ('mcq','true_false') THEN
        _is_correct := (_a->>'index')::int IS NOT DISTINCT FROM _q.correct_index;
      ELSIF _q.question_type = 'fill_blank' THEN
        _is_correct := EXISTS (
          SELECT 1 FROM jsonb_array_elements_text(COALESCE(_q.correct_answer->'answers','[]'::jsonb)) x
          WHERE lower(trim(x)) = lower(trim(COALESCE(_a->>'text','')))
        );
      ELSIF _q.question_type = 'match_pairs' AND _q.pairs IS NOT NULL THEN
        _is_correct := COALESCE((
          SELECT bool_and((_a->'mapping'->>(p->>'left')) = (p->>'right'))
          FROM jsonb_array_elements(_q.pairs) p
        ), false);
      ELSIF _q.question_type = 'code' THEN
        _is_correct := length(COALESCE(_q.correct_answer->>'expected_output','')) > 0
          AND position((_q.correct_answer->>'expected_output') IN COALESCE(_a->>'code','')) > 0;
      END IF;
    END IF;

    IF _is_correct THEN _correct := _correct + 1; END IF;

    _results := _results || jsonb_build_array(jsonb_build_object(
      'question_id', _q.id,
      'is_correct', _is_correct,
      'correct_index', _q.correct_index,
      'correct_answer', _q.correct_answer,
      'pairs', _q.pairs,
      'explanation', _q.explanation
    ));
  END LOOP;

  _xp := CASE WHEN _total > 0 THEN round(_quiz.xp_reward * _correct::numeric / _total) ELSE 0 END;
  _coins := CASE WHEN _total > 0 THEN round(_quiz.coin_reward * _correct::numeric / _total) ELSE 0 END;

  INSERT INTO public.quiz_attempts(user_id, quiz_id, score, total, time_taken_seconds, answers)
  VALUES (_uid, _quiz_id, _correct, _total, GREATEST(_time_taken_seconds, 0), _answers)
  RETURNING id INTO _attempt;

  UPDATE public.profiles
  SET xp = xp + _xp, coins = coins + _coins, updated_at = now()
  WHERE id = _uid;

  RETURN jsonb_build_object(
    'attempt_id', _attempt,
    'score', _correct,
    'total', _total,
    'earned_xp', _xp,
    'earned_coins', _coins,
    'results', _results
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.submit_quiz_attempt(uuid, jsonb, int) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.submit_quiz_attempt(uuid, jsonb, int) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_quiz_attempt(uuid, jsonb, int) TO authenticated;
