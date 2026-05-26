-- Weekly wizard fields for model_weekly_tasks
ALTER TABLE model_weekly_tasks
  ADD COLUMN IF NOT EXISTS step TEXT DEFAULT 'idle',
  ADD COLUMN IF NOT EXISTS lacking_areas JSONB DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS focus_text TEXT,
  ADD COLUMN IF NOT EXISTS ai_message TEXT,
  ADD COLUMN IF NOT EXISTS summary_checklist TEXT,
  ADD COLUMN IF NOT EXISTS start_date DATE,
  ADD COLUMN IF NOT EXISTS opt_out BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS opt_out_reason TEXT;
