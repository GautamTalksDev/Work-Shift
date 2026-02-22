-- Enable Supabase Realtime on approvals_queue for live inbox updates

ALTER PUBLICATION supabase_realtime ADD TABLE public.approvals_queue;
