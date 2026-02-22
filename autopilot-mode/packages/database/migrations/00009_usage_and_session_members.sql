-- Usage metrics per user (for plan enforcement) and session_members (team shared access)
-- Run after RUN_ALL_IDEMPOTENT.sql or apply manually.

-- usage_metrics: one row per user per month
CREATE TABLE IF NOT EXISTS public.usage_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  month_key text NOT NULL,
  approvals_count int NOT NULL DEFAULT 0,
  founder_generates_count int NOT NULL DEFAULT 0,
  sessions_created_count int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, month_key)
);
CREATE INDEX IF NOT EXISTS idx_usage_metrics_user_month ON public.usage_metrics(user_id, month_key);
COMMENT ON TABLE public.usage_metrics IS 'Monthly usage per user for plan limits';
ALTER TABLE public.usage_metrics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users_crud_own_usage" ON public.usage_metrics;
CREATE POLICY "users_crud_own_usage" ON public.usage_metrics
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- session_members: invite teammates to a session (viewer or approver)
CREATE TABLE IF NOT EXISTS public.session_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.autopilot_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'viewer' CHECK (role IN ('viewer', 'approver')),
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(session_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_session_members_session_id ON public.session_members(session_id);
CREATE INDEX IF NOT EXISTS idx_session_members_user_id ON public.session_members(user_id);
COMMENT ON TABLE public.session_members IS 'Shared access: users invited to a session';
ALTER TABLE public.session_members ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.user_can_access_session(sid uuid)
RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.autopilot_sessions s WHERE s.id = sid AND s.user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.session_members m WHERE m.session_id = sid AND m.user_id = auth.uid()
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

DROP POLICY IF EXISTS "session_members_rls" ON public.session_members;
CREATE POLICY "session_members_rls" ON public.session_members
  FOR ALL USING (
    public.user_can_access_session(session_id)
    OR (SELECT user_id FROM public.autopilot_sessions WHERE id = session_id) = auth.uid()
  )
  WITH CHECK (
    (SELECT user_id FROM public.autopilot_sessions WHERE id = session_id) = auth.uid()
  );

-- Allow session members (approver) to read/update approvals_queue for that session
DROP POLICY IF EXISTS "users_crud_own_approvals_queue" ON public.approvals_queue;
CREATE POLICY "users_crud_own_approvals_queue" ON public.approvals_queue
  FOR ALL USING (public.user_can_access_session(session_id))
  WITH CHECK (public.user_can_access_session(session_id));
