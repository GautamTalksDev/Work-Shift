-- Align approvals_queue and approvals_decisions with workflow schema

ALTER TABLE public.approvals_queue
  RENAME COLUMN item_type TO action_type;

ALTER TABLE public.approvals_queue
  RENAME COLUMN item_payload TO action_payload;

ALTER TABLE public.approvals_decisions
  RENAME COLUMN comment TO reason;
