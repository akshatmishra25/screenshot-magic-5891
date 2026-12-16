CREATE TABLE IF NOT EXISTS public.review_likes (
  review_id uuid NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (review_id, user_id)
);
GRANT SELECT ON public.review_likes TO anon;
GRANT SELECT, INSERT, DELETE ON public.review_likes TO authenticated;
GRANT ALL ON public.review_likes TO service_role;
ALTER TABLE public.review_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "review_likes public read" ON public.review_likes;
CREATE POLICY "review_likes public read" ON public.review_likes FOR SELECT USING (true);

DROP POLICY IF EXISTS "own review_like insert" ON public.review_likes;
CREATE POLICY "own review_like insert" ON public.review_likes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "own review_like delete" ON public.review_likes;
CREATE POLICY "own review_like delete" ON public.review_likes FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.review_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  parent_id uuid,
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, review_id),
  FOREIGN KEY (parent_id, review_id) REFERENCES public.review_comments(id, review_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS review_comments_review_id_created_at_idx ON public.review_comments (review_id, created_at);
CREATE INDEX IF NOT EXISTS review_comments_parent_id_idx ON public.review_comments (parent_id);

GRANT SELECT ON public.review_comments TO anon;
GRANT SELECT, INSERT, DELETE ON public.review_comments TO authenticated;
GRANT ALL ON public.review_comments TO service_role;
ALTER TABLE public.review_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "review_comments public read" ON public.review_comments;
CREATE POLICY "review_comments public read" ON public.review_comments FOR SELECT USING (true);

DROP POLICY IF EXISTS "own review_comment insert" ON public.review_comments;
CREATE POLICY "own review_comment insert" ON public.review_comments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "own review_comment delete" ON public.review_comments;
CREATE POLICY "own review_comment delete" ON public.review_comments FOR DELETE TO authenticated USING (auth.uid() = user_id);
