-- Run in Supabase SQL editor

CREATE TABLE IF NOT EXISTS models (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  photo_url TEXT,
  platform TEXT NOT NULL DEFAULT 'onlyfans',
  pay_structure TEXT NOT NULL DEFAULT 'split',
  salary_amount DECIMAL(10,2),
  split_percentage DECIMAL(5,2),
  start_date DATE,
  onboarding_day INTEGER DEFAULT 1,
  onboarding_complete BOOLEAN DEFAULT FALSE,
  notes TEXT,
  exempt_this_week BOOLEAN DEFAULT FALSE,
  last_checkin DATE,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS model_weekly_content (
  id BIGSERIAL PRIMARY KEY,
  model_id BIGINT REFERENCES models(id) ON DELETE CASCADE,
  week_start DATE NOT NULL,
  status TEXT DEFAULT 'not_started',
  content_items JSONB DEFAULT '[]',
  brief_sent BOOLEAN DEFAULT FALSE,
  brief_sent_at TIMESTAMPTZ,
  due_date DATE,
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(model_id, week_start)
);

CREATE TABLE IF NOT EXISTS model_checkins (
  id BIGSERIAL PRIMARY KEY,
  model_id BIGINT REFERENCES models(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  has_issue BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS model_content_vault (
  id BIGSERIAL PRIMARY KEY,
  model_id BIGINT REFERENCES models(id) ON DELETE CASCADE,
  content_type TEXT NOT NULL,
  item_count INTEGER DEFAULT 0,
  drive_url TEXT,
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(model_id, content_type)
);

GRANT ALL ON models TO anon; GRANT ALL ON models TO authenticated;
GRANT ALL ON model_weekly_content TO anon; GRANT ALL ON model_weekly_content TO authenticated;
GRANT ALL ON model_checkins TO anon; GRANT ALL ON model_checkins TO authenticated;
GRANT ALL ON model_content_vault TO anon; GRANT ALL ON model_content_vault TO authenticated;
GRANT ALL ON SEQUENCE models_id_seq TO anon; GRANT ALL ON SEQUENCE models_id_seq TO authenticated;
GRANT ALL ON SEQUENCE model_weekly_content_id_seq TO anon; GRANT ALL ON SEQUENCE model_weekly_content_id_seq TO authenticated;
GRANT ALL ON SEQUENCE model_checkins_id_seq TO anon; GRANT ALL ON SEQUENCE model_checkins_id_seq TO authenticated;
GRANT ALL ON SEQUENCE model_content_vault_id_seq TO anon; GRANT ALL ON SEQUENCE model_content_vault_id_seq TO authenticated;
