-- ============================================================================
-- GIZVERSE 2027 - Vercel Serverless Persistent State Store (Supabase)
-- Run this once in Supabase Dashboard -> SQL Editor.
-- Stores dynamic admin & event state in JSONB so Vercel cold starts and
-- redeploys NEVER lose data.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.gizverse_app_state (
  state_key TEXT PRIMARY KEY,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security with NO public policies.
-- Only server-side APIs using SUPABASE_SERVICE_ROLE_KEY can read/write.
ALTER TABLE public.gizverse_app_state ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.gizverse_app_state IS
  'Server-only key/value JSONB persistence for GIZVERSE 2027 admin & event state (Vercel serverless safe).';
