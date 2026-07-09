-- NovaTracker Supabase Schema
-- Run this in the Supabase SQL editor to create all tables

-- Revenue Daily
CREATE TABLE IF NOT EXISTS revenue_daily (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  date DATE NOT NULL,
  model TEXT,
  of_main DECIMAL(10,2) DEFAULT 0,
  of_creator DECIMAL(10,2) DEFAULT 0,
  fansly DECIMAL(10,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(date, model)
);

-- GG Swaps
CREATE TABLE IF NOT EXISTS swaps (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  partner_name TEXT NOT NULL,
  model TEXT NOT NULL,
  tracking_link TEXT,
  subs_agreed_receive INTEGER DEFAULT 0,
  subs_agreed_deliver INTEGER DEFAULT 0,
  subs_received INTEGER DEFAULT 0,
  subs_delivered INTEGER DEFAULT 0,
  start_date DATE,
  page_size INTEGER,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'paused', 'complete')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Paid GGs
CREATE TABLE IF NOT EXISTS paidgg (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  provider_name TEXT NOT NULL,
  model TEXT NOT NULL,
  tracking_link TEXT,
  amount_spent DECIMAL(10,2) DEFAULT 0,
  subs_promised INTEGER DEFAULT 0,
  subs_received INTEGER DEFAULT 0,
  start_date DATE,
  page_size INTEGER,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'paused', 'complete')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Paid Ads
CREATE TABLE IF NOT EXISTS ads (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  campaign_name TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'Other',
  model TEXT NOT NULL,
  tracking_link TEXT,
  daily_budget DECIMAL(10,2) DEFAULT 0,
  total_spent DECIMAL(10,2) DEFAULT 0,
  subs_received INTEGER DEFAULT 0,
  start_date DATE,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'paused', 'complete')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Daily Logs
CREATE TABLE IF NOT EXISTS daily_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  date DATE NOT NULL,
  model TEXT NOT NULL,
  tracking_link TEXT,
  link_type TEXT NOT NULL DEFAULT 'GG Swap',
  partner_name TEXT,
  subs INTEGER DEFAULT 0,
  revenue DECIMAL(10,2) DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Miscellaneous
CREATE TABLE IF NOT EXISTS miscellaneous (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  tracking_link TEXT NOT NULL,
  model TEXT NOT NULL,
  imported_date DATE,
  partner_or_provider TEXT,
  amount_spent DECIMAL(10,2) DEFAULT 0,
  subs_received INTEGER DEFAULT 0,
  subs_delivered INTEGER DEFAULT 0,
  subs_agreed_receive INTEGER DEFAULT 0,
  subs_agreed_deliver INTEGER DEFAULT 0,
  start_date DATE,
  page_size INTEGER,
  status TEXT DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security (RLS) - disable for now since we use anon key server-side
-- ALTER TABLE revenue_daily ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE swaps ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE paidgg ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE ads ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE daily_logs ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE miscellaneous ENABLE ROW LEVEL SECURITY;

-- Grant all access to anon role (since auth is handled by JWT in Next.js)
GRANT ALL ON revenue_daily TO anon;
GRANT ALL ON swaps TO anon;
GRANT ALL ON paidgg TO anon;
GRANT ALL ON ads TO anon;
GRANT ALL ON daily_logs TO anon;
GRANT ALL ON miscellaneous TO anon;
GRANT ALL ON revenue_daily TO authenticated;
GRANT ALL ON swaps TO authenticated;
GRANT ALL ON paidgg TO authenticated;
GRANT ALL ON ads TO authenticated;
GRANT ALL ON daily_logs TO authenticated;
GRANT ALL ON miscellaneous TO authenticated;

-- Tracking Snapshots (append-only, one row per link per CSV import)
CREATE TABLE IF NOT EXISTS tracking_snapshots (
  id BIGSERIAL PRIMARY KEY,
  tracking_link TEXT NOT NULL,
  model TEXT,
  subs_received INTEGER NOT NULL DEFAULT 0,
  snapped_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tracking_snapshots_link_idx ON tracking_snapshots (tracking_link);
CREATE INDEX IF NOT EXISTS tracking_snapshots_snapped_idx ON tracking_snapshots (snapped_at);

GRANT ALL ON tracking_snapshots TO anon;
GRANT ALL ON tracking_snapshots TO authenticated;
GRANT ALL ON SEQUENCE tracking_snapshots_id_seq TO anon;
GRANT ALL ON SEQUENCE tracking_snapshots_id_seq TO authenticated;

-- ── Swaps table column additions (run these in Supabase SQL editor if missing) ──
ALTER TABLE swaps ADD COLUMN IF NOT EXISTS telegram_handle TEXT;
ALTER TABLE swaps ADD COLUMN IF NOT EXISTS onlyfans_username TEXT;
ALTER TABLE swaps ADD COLUMN IF NOT EXISTS content_url TEXT;
ALTER TABLE swaps ADD COLUMN IF NOT EXISTS content_url_2 TEXT;
ALTER TABLE swaps ADD COLUMN IF NOT EXISTS caption TEXT;
ALTER TABLE swaps ADD COLUMN IF NOT EXISTS agreed_gg INTEGER;
ALTER TABLE swaps ADD COLUMN IF NOT EXISTS end_date DATE;
ALTER TABLE swaps ADD COLUMN IF NOT EXISTS stop_reason TEXT;
ALTER TABLE swaps ADD COLUMN IF NOT EXISTS subs_updated_at TIMESTAMPTZ;

-- Swap Groups (internal swap team assignments)
CREATE TABLE IF NOT EXISTS swap_groups (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  team_number INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS swap_group_members (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID REFERENCES swap_groups(id) ON DELETE CASCADE,
  model_name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(group_id, model_name)
);
GRANT ALL ON swap_groups TO anon;
GRANT ALL ON swap_groups TO authenticated;
GRANT ALL ON swap_group_members TO anon;
GRANT ALL ON swap_group_members TO authenticated;

-- ── Platform split: add platform column to swap tables and seed Fansly models ──
-- Run these in the Supabase SQL editor

-- Add platform to swap_groups and swap_group_members
ALTER TABLE swap_groups ADD COLUMN IF NOT EXISTS platform TEXT NOT NULL DEFAULT 'onlyfans';
ALTER TABLE swap_group_members ADD COLUMN IF NOT EXISTS platform TEXT NOT NULL DEFAULT 'onlyfans';

-- Seed Fansly model entries (models that have both OF and Fansly accounts)
INSERT INTO models (name, platform, pay_structure, salary_amount, split_percentage, onboarding_day, onboarding_complete, exempt_this_week)
SELECT t.name, 'fansly', t.pay_structure, t.salary_amount, t.split_percentage, 1, false, false
FROM (VALUES
  ('Lily',   'split',  NULL::numeric, 50::numeric),
  ('Emily',  'split',  NULL::numeric, 50::numeric),
  ('Julia',  'salary', 700::numeric,  NULL::numeric),
  ('Mia',    'salary', 650::numeric,  NULL::numeric),
  ('Olivia', 'salary', 900::numeric,  NULL::numeric),
  ('Rosa',   'salary', 800::numeric,  NULL::numeric),
  ('Luna',   'salary', 1000::numeric, NULL::numeric)
) AS t(name, pay_structure, salary_amount, split_percentage)
WHERE NOT EXISTS (SELECT 1 FROM models WHERE models.name = t.name AND models.platform = 'fansly');

-- Ensure Madison is platform='fansly'
UPDATE models SET platform = 'fansly' WHERE name = 'Madison' AND platform != 'fansly';
