-- message_templates: used by AI to mimic style (e.g. slack_casual)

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

-- Allow service role and authenticated read (for AI and dashboard)
CREATE POLICY "allow_read_message_templates" ON public.message_templates
  FOR SELECT USING (true);
