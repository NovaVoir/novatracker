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
