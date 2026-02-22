-- =============================================================================
-- Autopilot Mode: full schema (idempotent – safe to run when objects exist)
-- Run this once in Supabase SQL Editor. Handles existing tables/policies/publications.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tables
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.autopilot_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'ended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_autopilot_sessions_user_id ON public.autopilot_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_autopilot_sessions_created_at ON public.autopilot_sessions(created_at DESC);
COMMENT ON TABLE public.autopilot_sessions IS 'User-owned autopilot sessions';

CREATE TABLE IF NOT EXISTS public.corporate_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.autopilot_sessions(id) ON DELETE CASCADE,
  activity_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_corporate_activities_session_id ON public.corporate_activities(session_id);
CREATE INDEX IF NOT EXISTS idx_corporate_activities_created_at ON public.corporate_activities(session_id, created_at DESC);
COMMENT ON TABLE public.corporate_activities IS 'Activities tied to a session; FK to autopilot_sessions';

CREATE TABLE IF NOT EXISTS public.launched_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.autopilot_sessions(id) ON DELETE CASCADE,
  name text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_launched_projects_session_id ON public.launched_projects(session_id);
COMMENT ON TABLE public.launched_projects IS 'Projects launched per session; FK to autopilot_sessions';

CREATE TABLE IF NOT EXISTS public.events_stream (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid REFERENCES public.autopilot_sessions(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_events_stream_session_id ON public.events_stream(session_id);
CREATE INDEX IF NOT EXISTS idx_events_stream_created_at ON public.events_stream(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_stream_session_created ON public.events_stream(session_id, created_at DESC);
COMMENT ON TABLE public.events_stream IS 'Event log; realtime enabled; service role can insert';

CREATE TABLE IF NOT EXISTS public.approvals_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.autopilot_sessions(id) ON DELETE CASCADE,
  action_type text NOT NULL,
  action_payload jsonb NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_approvals_queue_session_id ON public.approvals_queue(session_id);
CREATE INDEX IF NOT EXISTS idx_approvals_queue_status ON public.approvals_queue(session_id, status);
COMMENT ON TABLE public.approvals_queue IS 'Approval items per session; FK to autopilot_sessions';

CREATE TABLE IF NOT EXISTS public.approvals_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  approval_id uuid NOT NULL REFERENCES public.approvals_queue(id) ON DELETE CASCADE,
  decision text NOT NULL CHECK (decision IN ('approved', 'rejected')),
  decided_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  decided_at timestamptz NOT NULL DEFAULT now(),
  reason text
);
CREATE INDEX IF NOT EXISTS idx_approvals_decisions_approval_id ON public.approvals_decisions(approval_id);
COMMENT ON TABLE public.approvals_decisions IS 'Decisions for items in approvals_queue';

-- Fix old schema: rename columns if they still exist (from earlier migrations)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'approvals_queue' AND column_name = 'item_type') THEN
    ALTER TABLE public.approvals_queue RENAME COLUMN item_type TO action_type;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'approvals_queue' AND column_name = 'item_payload') THEN
    ALTER TABLE public.approvals_queue RENAME COLUMN item_payload TO action_payload;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'approvals_decisions' AND column_name = 'comment') THEN
    ALTER TABLE public.approvals_decisions RENAME COLUMN comment TO reason;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS tr_autopilot_sessions_updated_at ON public.autopilot_sessions;
CREATE TRIGGER tr_autopilot_sessions_updated_at
  BEFORE UPDATE ON public.autopilot_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. RLS + policies
-- -----------------------------------------------------------------------------
ALTER TABLE public.autopilot_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corporate_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launched_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events_stream ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approvals_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approvals_decisions ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.session_belongs_to_user(session_id uuid)
RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.autopilot_sessions s
    WHERE s.id = session_id AND s.user_id = auth.uid()
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.approval_session_belongs_to_user(approval_id uuid)
RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.approvals_queue q
    INNER JOIN public.autopilot_sessions s ON s.id = q.session_id
    WHERE q.id = approval_id AND s.user_id = auth.uid()
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

DROP POLICY IF EXISTS "users_crud_own_sessions" ON public.autopilot_sessions;
CREATE POLICY "users_crud_own_sessions" ON public.autopilot_sessions
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_crud_own_activities" ON public.corporate_activities;
CREATE POLICY "users_crud_own_activities" ON public.corporate_activities
  FOR ALL USING (public.session_belongs_to_user(session_id))
  WITH CHECK (public.session_belongs_to_user(session_id));

DROP POLICY IF EXISTS "users_crud_own_projects" ON public.launched_projects;
CREATE POLICY "users_crud_own_projects" ON public.launched_projects
  FOR ALL USING (public.session_belongs_to_user(session_id))
  WITH CHECK (public.session_belongs_to_user(session_id));

DROP POLICY IF EXISTS "users_crud_own_events" ON public.events_stream;
CREATE POLICY "users_crud_own_events" ON public.events_stream
  FOR ALL
  USING (session_id IS NULL OR public.session_belongs_to_user(session_id))
  WITH CHECK (session_id IS NULL OR public.session_belongs_to_user(session_id));

DROP POLICY IF EXISTS "users_crud_own_approvals_queue" ON public.approvals_queue;
CREATE POLICY "users_crud_own_approvals_queue" ON public.approvals_queue
  FOR ALL USING (public.session_belongs_to_user(session_id))
  WITH CHECK (public.session_belongs_to_user(session_id));

DROP POLICY IF EXISTS "users_crud_own_decisions" ON public.approvals_decisions;
CREATE POLICY "users_crud_own_decisions" ON public.approvals_decisions
  FOR ALL USING (public.approval_session_belongs_to_user(approval_id))
  WITH CHECK (public.approval_session_belongs_to_user(approval_id));

-- -----------------------------------------------------------------------------
-- 3. Realtime (add only if not already in publication)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'events_stream'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.events_stream;
  END IF;
EXCEPTION
  WHEN undefined_object THEN NULL; -- publication may not exist in some envs
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'approvals_queue'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.approvals_queue;
  END IF;
EXCEPTION
  WHEN undefined_object THEN NULL;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'corporate_activities'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.corporate_activities;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'launched_projects'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.launched_projects;
  END IF;
EXCEPTION
  WHEN undefined_object THEN NULL;
END $$;

-- -----------------------------------------------------------------------------
-- 4. message_templates
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.message_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL,
  name text,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_message_templates_category ON public.message_templates(category);
CREATE INDEX IF NOT EXISTS idx_message_templates_category_created ON public.message_templates(category, created_at DESC);
COMMENT ON TABLE public.message_templates IS 'Example messages by category for AI style mimicry';
ALTER TABLE public.message_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_read_message_templates" ON public.message_templates;
CREATE POLICY "allow_read_message_templates" ON public.message_templates
  FOR SELECT USING (true);

-- -----------------------------------------------------------------------------
-- 5. slack_workspace_tokens
-- -----------------------------------------------------------------------------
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

ALTER TABLE public.slack_workspace_tokens ADD COLUMN IF NOT EXISTS display_name text;
COMMENT ON COLUMN public.slack_workspace_tokens.display_name IS 'Optional name shown when the bot posts to Slack (chat.postMessage username override).';

DROP POLICY IF EXISTS "users_crud_own_slack_tokens" ON public.slack_workspace_tokens;
CREATE POLICY "users_crud_own_slack_tokens" ON public.slack_workspace_tokens
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
