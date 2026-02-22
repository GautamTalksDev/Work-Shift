-- autopilot-mode: RLS and policies
-- Authenticated users: CRUD only rows belonging to their user_id (via session ownership).
-- Service role: bypasses RLS; can insert events and activities without restriction.

ALTER TABLE public.autopilot_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corporate_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launched_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events_stream ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approvals_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approvals_decisions ENABLE ROW LEVEL SECURITY;

-- Helper: true if the given session_id belongs to the current user
CREATE OR REPLACE FUNCTION public.session_belongs_to_user(session_id uuid)
RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.autopilot_sessions s
    WHERE s.id = session_id AND s.user_id = auth.uid()
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Helper: true if the given approval's session belongs to the current user
CREATE OR REPLACE FUNCTION public.approval_session_belongs_to_user(approval_id uuid)
RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.approvals_queue q
    INNER JOIN public.autopilot_sessions s ON s.id = q.session_id
    WHERE q.id = approval_id AND s.user_id = auth.uid()
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- autopilot_sessions: CRUD only own rows
CREATE POLICY "users_crud_own_sessions" ON public.autopilot_sessions
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- corporate_activities: CRUD only when session belongs to user
CREATE POLICY "users_crud_own_activities" ON public.corporate_activities
  FOR ALL USING (public.session_belongs_to_user(session_id))
  WITH CHECK (public.session_belongs_to_user(session_id));

-- launched_projects: CRUD only when session belongs to user
CREATE POLICY "users_crud_own_projects" ON public.launched_projects
  FOR ALL USING (public.session_belongs_to_user(session_id))
  WITH CHECK (public.session_belongs_to_user(session_id));

-- events_stream: SELECT/INSERT/UPDATE/DELETE when session is null (service) or session belongs to user
CREATE POLICY "users_crud_own_events" ON public.events_stream
  FOR ALL
  USING (
    session_id IS NULL OR public.session_belongs_to_user(session_id)
  )
  WITH CHECK (
    session_id IS NULL OR public.session_belongs_to_user(session_id)
  );

-- approvals_queue: CRUD only when session belongs to user
CREATE POLICY "users_crud_own_approvals_queue" ON public.approvals_queue
  FOR ALL USING (public.session_belongs_to_user(session_id))
  WITH CHECK (public.session_belongs_to_user(session_id));

-- approvals_decisions: CRUD only when the approval's session belongs to user
CREATE POLICY "users_crud_own_decisions" ON public.approvals_decisions
  FOR ALL USING (public.approval_session_belongs_to_user(approval_id))
  WITH CHECK (public.approval_session_belongs_to_user(approval_id));
