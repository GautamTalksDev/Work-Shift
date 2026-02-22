-- Optional display name when posting to Slack (so the other person sees your name, not the bot name).

ALTER TABLE public.slack_workspace_tokens
  ADD COLUMN IF NOT EXISTS display_name text;

COMMENT ON COLUMN public.slack_workspace_tokens.display_name IS 'Optional name shown when the bot posts to Slack (chat.postMessage username override).';
