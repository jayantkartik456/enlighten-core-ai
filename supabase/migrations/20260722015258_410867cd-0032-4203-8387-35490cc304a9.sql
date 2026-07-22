
CREATE TABLE public.notebook_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'Untitled',
  content text NOT NULL DEFAULT '',
  tags text[] NOT NULL DEFAULT '{}',
  color text NOT NULL DEFAULT 'default',
  is_pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notebook_notes TO authenticated;
GRANT ALL ON public.notebook_notes TO service_role;
ALTER TABLE public.notebook_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own notes" ON public.notebook_notes FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.whiteboards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'Untitled Board',
  data jsonb NOT NULL DEFAULT '{"shapes":[]}'::jsonb,
  thumbnail text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.whiteboards TO authenticated;
GRANT ALL ON public.whiteboards TO service_role;
ALTER TABLE public.whiteboards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own boards" ON public.whiteboards FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.touch_notebook_notes_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER trg_touch_notebook_notes BEFORE UPDATE ON public.notebook_notes
FOR EACH ROW EXECUTE FUNCTION public.touch_notebook_notes_updated_at();

CREATE OR REPLACE FUNCTION public.touch_whiteboards_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER trg_touch_whiteboards BEFORE UPDATE ON public.whiteboards
FOR EACH ROW EXECUTE FUNCTION public.touch_whiteboards_updated_at();

CREATE INDEX ON public.notebook_notes(user_id, updated_at DESC);
CREATE INDEX ON public.whiteboards(user_id, updated_at DESC);
