-- Enable Supabase Realtime on corporate_activities and launched_projects
-- so the dashboard can show live updates without polling.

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
END $$;
