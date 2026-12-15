ALTER TABLE public.players ADD COLUMN IF NOT EXISTS buildings jsonb NOT NULL DEFAULT '[]'::jsonb;
