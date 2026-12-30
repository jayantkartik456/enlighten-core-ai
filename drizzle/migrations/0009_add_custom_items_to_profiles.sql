-- ============================================================
-- 20270106 Add custom_items to profiles
-- Stores each user's custom subjects/courses/topics for the Interactive Studio
-- Idempotent: safe to re-run (does nothing if column already exists)
-- ============================================================

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS custom_items JSONB DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.profiles.custom_items IS 'JSONB array of custom item IDs/objects for Interactive Studio personalization';