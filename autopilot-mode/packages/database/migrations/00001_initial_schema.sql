-- autopilot-mode: initial schema
-- Tables: autopilot_sessions, corporate_activities, launched_projects,
--         events_stream, approvals_queue, approvals_decisions

-- Sessions (owned by user)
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

-- Corporate activities (per session)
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

-- Launched projects (per session)
CREATE TABLE IF NOT EXISTS public.launched_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.autopilot_sessions(id) ON DELETE CASCADE,
  name text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_launched_projects_session_id ON public.launched_projects(session_id);

COMMENT ON TABLE public.launched_projects IS 'Projects launched per session; FK to autopilot_sessions';

-- Events stream (for realtime; session_id nullable for service-role inserts)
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

-- Approvals queue (per session)
CREATE TABLE IF NOT EXISTS public.approvals_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.autopilot_sessions(id) ON DELETE CASCADE,
  item_type text NOT NULL,
  item_payload jsonb NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_approvals_queue_session_id ON public.approvals_queue(session_id);
CREATE INDEX IF NOT EXISTS idx_approvals_queue_status ON public.approvals_queue(session_id, status);

COMMENT ON TABLE public.approvals_queue IS 'Approval items per session; FK to autopilot_sessions';

-- Approvals decisions (per queue item)
CREATE TABLE IF NOT EXISTS public.approvals_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  approval_id uuid NOT NULL REFERENCES public.approvals_queue(id) ON DELETE CASCADE,
  decision text NOT NULL CHECK (decision IN ('approved', 'rejected')),
  decided_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  decided_at timestamptz NOT NULL DEFAULT now(),
  comment text
);

CREATE INDEX IF NOT EXISTS idx_approvals_decisions_approval_id ON public.approvals_decisions(approval_id);

COMMENT ON TABLE public.approvals_decisions IS 'Decisions for items in approvals_queue';

-- Trigger to keep updated_at on sessions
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
