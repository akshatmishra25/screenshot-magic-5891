CREATE TABLE IF NOT EXISTS public.user_follows (
  follower_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, following_id),
  CHECK (follower_id <> following_id)
);
CREATE INDEX IF NOT EXISTS user_follows_following_id_idx ON public.user_follows (following_id);

GRANT SELECT ON public.user_follows TO anon;
GRANT SELECT, INSERT, DELETE ON public.user_follows TO authenticated;
GRANT ALL ON public.user_follows TO service_role;
ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_follows public read" ON public.user_follows;
CREATE POLICY "user_follows public read" ON public.user_follows FOR SELECT USING (true);

DROP POLICY IF EXISTS "own user_follow insert" ON public.user_follows;
CREATE POLICY "own user_follow insert" ON public.user_follows
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = follower_id AND follower_id <> following_id);

DROP POLICY IF EXISTS "own user_follow delete" ON public.user_follows;
CREATE POLICY "own user_follow delete" ON public.user_follows
  FOR DELETE TO authenticated
  USING (auth.uid() = follower_id);
