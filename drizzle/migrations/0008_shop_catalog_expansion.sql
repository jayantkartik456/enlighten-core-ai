-- ============================================================
-- 20261226 Shop Catalog Expansion
-- Adds 18 collectibles to the EduNova coin shop:
--   3 themes, 6 avatars, 2 frames, 5 pets, 2 effects
-- Idempotent: safe to re-run (upserts on the unique item code).
-- ============================================================

INSERT INTO public.shop_items (code, name, kind, description, emoji, price_coins, min_level, payload, sort_order) VALUES
  -- Themes
  ('theme-sakura', 'Sakura', 'theme', 'Soft blush palette for calm study sessions.', '🌸', 280, 3, '{"theme":"sakura"}', 7),
  ('theme-ocean', 'Ocean', 'theme', 'Cool deep-sea blue focus palette.', '🐬', 550, 8, '{"theme":"ocean"}', 8),
  ('theme-sunset', 'Sunset', 'theme', 'Warm amber evening palette.', '🌅', 600, 9, '{"theme":"sunset"}', 9),
  -- Avatars
  ('avatar-developer', 'Developer', 'avatar', 'Ships clean code and cleaner notes.', '🧑‍💻', 260, 4, '{"emoji":"🧑‍💻"}', 15),
  ('avatar-artist', 'Artist', 'avatar', 'Sketches big ideas into focus.', '🧑‍🎨', 280, 4, '{"emoji":"🧑‍🎨"}', 16),
  ('avatar-professor', 'Professor', 'avatar', 'Office-hours energy, all day.', '🧑‍🏫', 380, 6, '{"emoji":"🧑‍🏫"}', 17),
  ('avatar-detective', 'Detective', 'avatar', 'Finds the clue everyone missed.', '🕵️', 420, 7, '{"emoji":"🕵️"}', 18),
  ('avatar-hero', 'Hero', 'avatar', 'Shows up for every exam.', '🦸', 600, 8, '{"emoji":"🦸"}', 19),
  ('avatar-graduate', 'Graduate', 'avatar', 'Cap toss well earned.', '🧑‍🎓', 800, 10, '{"emoji":"🧑‍🎓"}', 20),
  -- Frames
  ('frame-rose', 'Rose Gold Frame', 'frame', 'A warm rose-gold halo.', '🌹', 560, 7, '{"ring":"from-rose-400 via-pink-400 to-amber-300"}', 24),
  ('frame-emerald', 'Emerald Frame', 'frame', 'Cool emerald glow.', '💚', 720, 9, '{"ring":"from-emerald-500 via-teal-400 to-green-300"}', 25),
  -- Pets
  ('pet-penguin', 'Penguin Pal', 'pet', 'Waddles in with cool facts.', '🐧', 300, 4, '{"emoji":"🐧"}', 34),
  ('pet-fox', 'Fox Friend', 'pet', 'Clever study buddy.', '🦊', 380, 5, '{"emoji":"🦊"}', 35),
  ('pet-octopus', 'Octo Tutor', 'pet', 'Eight arms for eight subjects.', '🐙', 460, 6, '{"emoji":"🐙"}', 36),
  ('pet-dino', 'Dino Tamer', 'pet', 'Extinction-level focus.', '🦖', 540, 7, '{"emoji":"🦖"}', 37),
  ('pet-unicorn', 'Dream Unicorn', 'pet', 'Mythical streak companion.', '🦄', 800, 10, '{"emoji":"🦄"}', 38),
  -- Effects
  ('effect-thunder', 'Thunder Charge', 'effect', 'Crackling storm aura for your avatar.', '⚡', 620, 8, '{"effect":"thunder"}', 43),
  ('effect-frost', 'Frost Aura', 'effect', 'Glacial shimmer with drifting snowflakes.', '❄️', 760, 9, '{"effect":"frost"}', 44)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  kind = EXCLUDED.kind,
  description = EXCLUDED.description,
  emoji = EXCLUDED.emoji,
  price_coins = EXCLUDED.price_coins,
  min_level = EXCLUDED.min_level,
  payload = EXCLUDED.payload,
  sort_order = EXCLUDED.sort_order;
