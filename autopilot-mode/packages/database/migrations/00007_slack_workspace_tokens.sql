-- Slack workspace tokens per user (test workspace only).
-- Tokens stored encrypted; API encrypts/decrypts with ENCRYPTION_KEY.

CREATE TABLE IF NOT EXISTS public.slack_workspace_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id text NOT NULL DEFAULT 'test',
  encrypted_bot_token text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, workspace_id)
);

CREATE INDEX IF NOT EXISTS idx_slack_workspace_tokens_user_id ON public.slack_workspace_tokens(user_id);

COMMENT ON TABLE public.slack_workspace_tokens IS 'Encrypted Slack bot tokens per user; workspace_id = test only for now';

ALTER TABLE public.slack_workspace_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_crud_own_slack_tokens" ON public.slack_workspace_tokens
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
