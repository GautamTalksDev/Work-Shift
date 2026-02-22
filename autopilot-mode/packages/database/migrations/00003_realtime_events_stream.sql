-- autopilot-mode: enable Supabase Realtime on events_stream
-- Subscribers receive INSERT/UPDATE/DELETE on public.events_stream.

ALTER PUBLICATION supabase_realtime ADD TABLE public.events_stream;
