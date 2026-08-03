CREATE TABLE public.ai_twins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT 'Nova Twin',
  persona text NOT NULL DEFAULT 'technical-mentor',
  stage integer NOT NULL DEFAULT 1,
  energy integer NOT NULL DEFAULT 70,
  bio text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_twins TO authenticated;
GRANT ALL ON public.ai_twins TO service_role;
ALTER TABLE public.ai_twins ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own twin" ON public.ai_twins FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER ai_twins_touch BEFORE UPDATE ON public.ai_twins
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.twin_insights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  headline text NOT NULL,
  summary text NOT NULL,
  focus integer NOT NULL DEFAULT 50,
  memory integer NOT NULL DEFAULT 50,
  speed integer NOT NULL DEFAULT 50,
  confidence integer NOT NULL DEFAULT 50,
  strengths jsonb NOT NULL DEFAULT '[]'::jsonb,
  weaknesses jsonb NOT NULL DEFAULT '[]'::jsonb,
  forgetting_risks jsonb NOT NULL DEFAULT '[]'::jsonb,
  next_actions jsonb NOT NULL DEFAULT '[]'::jsonb,
  project_ideas jsonb NOT NULL DEFAULT '[]'::jsonb,
  signals jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.twin_insights TO authenticated;
GRANT ALL ON public.twin_insights TO service_role;
ALTER TABLE public.twin_insights ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own insights" ON public.twin_insights FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.twin_memories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'observation',
  topic text,
  content text NOT NULL,
  weight integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.twin_memories TO authenticated;
GRANT ALL ON public.twin_memories TO service_role;
ALTER TABLE public.twin_memories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own memories" ON public.twin_memories FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX twin_memories_user_created_idx ON public.twin_memories(user_id, created_at DESC);
CREATE INDEX twin_insights_user_created_idx ON public.twin_insights(user_id, created_at DESC);