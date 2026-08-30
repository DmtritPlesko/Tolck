ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS daily_xp_goal INTEGER NOT NULL DEFAULT 50;

-- Backfill from users' most recent daily_goals row so existing users
-- keep whatever target they were already using.
UPDATE public.profiles p
SET daily_xp_goal = dg.target_xp
FROM (
  SELECT DISTINCT ON (user_id) user_id, target_xp
  FROM public.daily_goals
  ORDER BY user_id, date DESC
) dg
WHERE dg.user_id = p.id
  AND dg.target_xp IS NOT NULL
  AND p.daily_xp_goal = 50;