-- Shop catalogue
CREATE TABLE public.shop_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('theme','avatar','frame','pet','effect')),
  description text,
  emoji text,
  price_coins integer NOT NULL DEFAULT 100,
  min_level integer NOT NULL DEFAULT 1,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.shop_items TO authenticated;
GRANT ALL ON public.shop_items TO service_role;
ALTER TABLE public.shop_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Shop is readable by signed-in users" ON public.shop_items FOR SELECT TO authenticated USING (true);

-- Owned items
CREATE TABLE public.user_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.shop_items(id) ON DELETE CASCADE,
  source text NOT NULL DEFAULT 'shop',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, item_id)
);
GRANT SELECT ON public.user_items TO authenticated;
GRANT ALL ON public.user_items TO service_role;
ALTER TABLE public.user_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own items readable" ON public.user_items FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Equipped loadout
CREATE TABLE public.user_loadout (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  theme text NOT NULL DEFAULT 'navy',
  avatar text,
  frame text,
  pet text,
  effect text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.user_loadout TO authenticated;
GRANT ALL ON public.user_loadout TO service_role;
ALTER TABLE public.user_loadout ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own loadout readable" ON public.user_loadout FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Badges
CREATE TABLE public.badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  emoji text NOT NULL DEFAULT '🏅',
  sort_order integer NOT NULL DEFAULT 0
);
GRANT SELECT ON public.badges TO authenticated;
GRANT ALL ON public.badges TO service_role;
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Badges readable by signed-in users" ON public.badges FOR SELECT TO authenticated USING (true);

CREATE TABLE public.user_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  badge_code text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, badge_code)
);
GRANT SELECT ON public.user_badges TO authenticated;
GRANT ALL ON public.user_badges TO service_role;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own badges readable" ON public.user_badges FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Daily challenges (per user, per day)
CREATE TABLE public.user_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  code text NOT NULL,
  title text NOT NULL,
  metric text NOT NULL,
  target integer NOT NULL DEFAULT 1,
  progress integer NOT NULL DEFAULT 0,
  xp_reward integer NOT NULL DEFAULT 20,
  coin_reward integer NOT NULL DEFAULT 10,
  claimed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, day, code)
);
GRANT SELECT ON public.user_challenges TO authenticated;
GRANT ALL ON public.user_challenges TO service_role;
ALTER TABLE public.user_challenges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own challenges readable" ON public.user_challenges FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Reward event log
CREATE TABLE public.reward_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action text NOT NULL,
  xp integer NOT NULL DEFAULT 0,
  coins integer NOT NULL DEFAULT 0,
  ref text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reward_events_user_created_idx ON public.reward_events (user_id, created_at DESC);
CREATE UNIQUE INDEX reward_events_unique_ref_idx ON public.reward_events (user_id, action, ref) WHERE ref IS NOT NULL;
GRANT SELECT ON public.reward_events TO authenticated;
GRANT ALL ON public.reward_events TO service_role;
ALTER TABLE public.reward_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own reward events readable" ON public.reward_events FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Spin wheel / mystery box claims
CREATE TABLE public.reward_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('spin','mystery')),
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, kind, day)
);
GRANT SELECT ON public.reward_claims TO authenticated;
GRANT ALL ON public.reward_claims TO service_role;
ALTER TABLE public.reward_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own claims readable" ON public.reward_claims FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Catalogue seed
INSERT INTO public.shop_items (code, name, kind, description, emoji, price_coins, min_level, payload, sort_order) VALUES
('theme-navy','Navy Classic','theme','The signature EduNova navy + white.','🌊',0,1,'{"theme":"navy"}',1),
('theme-midnight','Dark Blue','theme','Deep midnight blue study mode.','🌌',150,2,'{"theme":"midnight"}',2),
('theme-neon','Neon','theme','Electric cyan and magenta glow.','⚡',350,4,'{"theme":"neon"}',3),
('theme-purple','Purple Haze','theme','Soft violet focus palette.','🔮',300,3,'{"theme":"purple"}',4),
('theme-green','Forest','theme','Calm green, easy on the eyes.','🌿',250,3,'{"theme":"green"}',5),
('theme-amoled','AMOLED Black','theme','True black for OLED screens.','🖤',500,6,'{"theme":"amoled"}',6),
('avatar-owl','Study Owl','avatar','Wise night-owl learner.','🦉',120,1,'{"emoji":"🦉"}',10),
('avatar-astronaut','Astronaut','avatar','Explore knowledge in orbit.','👩‍🚀',200,2,'{"emoji":"👩‍🚀"}',11),
('avatar-scientist','Scientist','avatar','Lab coat energy.','🧑‍🔬',200,3,'{"emoji":"🧑‍🔬"}',12),
('avatar-ninja','Code Ninja','avatar','Silent, fast, precise.','🥷',400,5,'{"emoji":"🥷"}',13),
('avatar-wizard','Math Wizard','avatar','Equations bend to your will.','🧙',450,5,'{"emoji":"🧙"}',14),
('frame-bronze','Bronze Frame','frame','A humble beginning.','🥉',80,1,'{"ring":"from-amber-700 to-amber-400"}',20),
('frame-silver','Silver Frame','frame','Consistent effort.','🥈',220,3,'{"ring":"from-slate-400 to-slate-200"}',21),
('frame-gold','Gold Frame','frame','Top of the class.','🥇',480,6,'{"ring":"from-yellow-500 to-amber-300"}',22),
('frame-aurora','Aurora Frame','frame','Animated gradient ring.','🌈',700,8,'{"ring":"from-fuchsia-500 via-cyan-400 to-emerald-400"}',23),
('pet-cat','Study Cat','pet','Purrs when you finish a lesson.','🐱',180,2,'{"emoji":"🐱"}',30),
('pet-dragon','Baby Dragon','pet','Breathes streak fire.','🐲',600,7,'{"emoji":"🐲"}',31),
('pet-robot','Tutor Bot','pet','Beeps helpful reminders.','🤖',320,4,'{"emoji":"🤖"}',32),
('pet-panda','Focus Panda','pet','Calm, steady, unbothered.','🐼',260,3,'{"emoji":"🐼"}',33),
('effect-sparkle','Sparkle Trail','effect','Sparkles around your profile.','✨',300,4,'{"effect":"sparkle"}',40),
('effect-glow','Neon Glow','effect','Your card glows softly.','💠',350,5,'{"effect":"glow"}',41),
('effect-flames','Streak Flames','effect','Flames wrap your avatar.','🔥',550,7,'{"effect":"flames"}',42);

INSERT INTO public.badges (code, name, description, emoji, sort_order) VALUES
('first-lesson','First Steps','Completed your first lesson.','👣',1),
('quiz-rookie','Quiz Rookie','Finished your first quiz.','🎯',2),
('homework-hero','Homework Hero','Solved homework with AI.','📄',3),
('note-taker','Note Taker','Wrote your first note.','📝',4),
('mapper','Mind Mapper','Generated a mind map.','🧠',5),
('streak-7','Week Warrior','7-day study streak.','🔥',6),
('streak-30','Unstoppable','30-day study streak.','🔥🔥',7),
('streak-100','Centurion','100-day study streak.','🔥🔥🔥',8),
('level-5','Rising Star','Reached level 5.','⭐',9),
('level-10','Scholar','Reached level 10.','🎓',10),
('shopper','Collector','Bought your first shop item.','🛍️',11),
('challenger','Challenger','Claimed a daily challenge.','🏆',12);