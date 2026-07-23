
-- 1. Recreate quiz_questions_safe view with security_invoker so caller RLS applies
DROP VIEW IF EXISTS public.quiz_questions_safe;
CREATE VIEW public.quiz_questions_safe
WITH (security_invoker = true) AS
SELECT
  id,
  quiz_id,
  question,
  question_type,
  options,
  sort_order,
  starter_code,
  language,
  CASE
    WHEN question_type = 'match_pairs' AND pairs IS NOT NULL THEN (
      SELECT jsonb_agg(jsonb_build_object('left', p.value->>'left') ORDER BY p.value->>'left')
      FROM jsonb_array_elements(q.pairs) p
    )
    ELSE NULL::jsonb
  END AS pairs,
  CASE
    WHEN question_type = 'match_pairs' AND pairs IS NOT NULL THEN (
      SELECT jsonb_agg(p.value->>'right' ORDER BY p.value->>'right')
      FROM jsonb_array_elements(q.pairs) p
    )
    ELSE NULL::jsonb
  END AS match_options
FROM public.quiz_questions q;

GRANT SELECT ON public.quiz_questions_safe TO authenticated;
GRANT ALL ON public.quiz_questions_safe TO service_role;

-- 2. Restrict client writes to profile reward columns (xp, coins, streak, last_active_date)
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (display_name, avatar_url) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

-- 3. Restrict quiz_attempts writes — server-only via service role
REVOKE INSERT, UPDATE, DELETE ON public.quiz_attempts FROM authenticated;
GRANT SELECT ON public.quiz_attempts TO authenticated;
GRANT ALL ON public.quiz_attempts TO service_role;

-- 4. Update submit_quiz_attempt to accept _user_id from trusted server caller,
--    and revoke EXECUTE from authenticated (only service_role may call it).
DROP FUNCTION IF EXISTS public.submit_quiz_attempt(uuid, jsonb, integer);

CREATE OR REPLACE FUNCTION public.submit_quiz_attempt(
  _user_id uuid,
  _quiz_id uuid,
  _answers jsonb,
  _time_taken_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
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
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'user_id required';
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
  VALUES (_user_id, _quiz_id, _correct, _total, GREATEST(_time_taken_seconds, 0), _answers)
  RETURNING id INTO _attempt;

  UPDATE public.profiles
  SET xp = xp + _xp, coins = coins + _coins, updated_at = now()
  WHERE id = _user_id;

  RETURN jsonb_build_object(
    'attempt_id', _attempt,
    'score', _correct,
    'total', _total,
    'earned_xp', _xp,
    'earned_coins', _coins,
    'results', _results
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_quiz_attempt(uuid, uuid, jsonb, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_quiz_attempt(uuid, uuid, jsonb, integer) TO service_role;

-- 5. Restrict get_leaderboard to service_role
REVOKE ALL ON FUNCTION public.get_leaderboard(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_leaderboard(uuid, integer) TO service_role;
