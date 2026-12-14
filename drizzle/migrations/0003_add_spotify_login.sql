ALTER TABLE public.spotify_oauth_states
  ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE public.spotify_oauth_states
  ADD COLUMN IF NOT EXISTS flow_type text NOT NULL DEFAULT 'link'
  CHECK (flow_type IN ('link', 'login'));

CREATE TABLE IF NOT EXISTS public.spotify_login_tickets (
  ticket_hash text PRIMARY KEY,
  encrypted_token_hash text NOT NULL,
  expires_at timestamp with time zone NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
GRANT ALL ON public.spotify_login_tickets TO service_role;
ALTER TABLE public.spotify_login_tickets ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS spotify_login_tickets_expires_at_idx ON public.spotify_login_tickets (expires_at);

CREATE INDEX IF NOT EXISTS spotify_connections_spotify_user_id_idx ON public.spotify_connections (spotify_user_id);
