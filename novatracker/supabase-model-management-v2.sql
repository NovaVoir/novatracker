-- Run in Supabase SQL editor

CREATE TABLE IF NOT EXISTS model_onboarding (
  id BIGSERIAL PRIMARY KEY,
  model_id BIGINT REFERENCES models(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  checklist_items JSONB DEFAULT '{}',
  completed BOOLEAN DEFAULT FALSE,
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(model_id, platform)
);

CREATE TABLE IF NOT EXISTS model_weekly_tasks (
  id BIGSERIAL PRIMARY KEY,
  model_id BIGINT REFERENCES models(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  week_start DATE NOT NULL,
  sufficient_items JSONB DEFAULT '[]',
  gap_descriptions JSONB DEFAULT '{}',
  generated_content_list TEXT,
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(model_id, platform, week_start)
);

ALTER TABLE model_onboarding DISABLE ROW LEVEL SECURITY;
ALTER TABLE model_weekly_tasks DISABLE ROW LEVEL SECURITY;

GRANT ALL ON model_onboarding TO anon; GRANT ALL ON model_onboarding TO authenticated;
GRANT ALL ON model_weekly_tasks TO anon; GRANT ALL ON model_weekly_tasks TO authenticated;
GRANT ALL ON SEQUENCE model_onboarding_id_seq TO anon; GRANT ALL ON SEQUENCE model_onboarding_id_seq TO authenticated;
GRANT ALL ON SEQUENCE model_weekly_tasks_id_seq TO anon; GRANT ALL ON SEQUENCE model_weekly_tasks_id_seq TO authenticated;
