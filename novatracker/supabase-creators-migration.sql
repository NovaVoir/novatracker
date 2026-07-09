-- ── NovaTracker: creators + accounts migration ────────────────────────────
-- Run this in the Supabase SQL editor.
-- Safe to re-run — all INSERTs are ON CONFLICT DO NOTHING.

-- ── 1. New tables ──────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS creators (
  id                   uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name                 text        NOT NULL UNIQUE,
  status               text        NOT NULL DEFAULT 'active',   -- active | inactive | churned
  type                 text        NOT NULL DEFAULT 'salary',    -- salary | revenue_share
  salary_amount        numeric,
  salary_frequency     text,                                     -- weekly | monthly (null for revenue_share)
  salary_day           integer,                                  -- day of month for monthly payments
  infloww_name         text,
  photo_url            text,
  color                text        NOT NULL DEFAULT '#888888',
  notes                text,
  start_date           date,
  onboarding_triggered boolean     NOT NULL DEFAULT false,
  created_at           timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS accounts (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id       uuid        NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  platform         text        NOT NULL,   -- onlyfans_1st | onlyfans_2nd | onlyfans_3rd | fansly_1st | fansly_2nd | fansly_3rd
  persona_name     text,                   -- display name for this slot, e.g. "Rina"
  split_percentage numeric,                -- revenue share % (null for salary creators)
  username         text,
  email            text,
  password         text,
  fansly_token     text,
  active           boolean     NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE(creator_id, platform)
);

GRANT ALL ON creators TO anon;
GRANT ALL ON creators TO authenticated;
GRANT ALL ON accounts  TO anon;
GRANT ALL ON accounts  TO authenticated;

-- ── 2. Seed creators ───────────────────────────────────────────────────────

INSERT INTO creators (name, status, type, salary_amount, salary_frequency, salary_day, color, onboarding_triggered) VALUES
  ('Lily',    'active', 'revenue_share', null, null,     null, '#A855F7', true),
  ('Emily',   'active', 'revenue_share', null, null,     null, '#3B82F6', true),
  ('Sabrina', 'active', 'salary',        1100, 'monthly', 15,  '#FF6B00', true),
  ('Julia',   'active', 'salary',        700,  'monthly', 11,  '#22C55E', true),
  ('Yasmin',  'active', 'salary',        375,  'weekly',  null,'#84CC16', true),
  ('Mia',     'active', 'salary',        650,  'monthly', 8,   '#EF4444', true),
  ('Olivia',  'active', 'salary',        1100, 'monthly', 5,   '#06B6D4', true),
  ('Rosa',    'active', 'salary',        200,  'weekly',  null,'#EC4899', true),
  ('Luna',    'active', 'salary',        250,  'weekly',  null,'#F59E0B', true),
  ('Madison', 'active', 'revenue_share', null, null,     null, '#0EA5E9', true)
ON CONFLICT (name) DO NOTHING;

-- ── 3. Seed accounts from models.config.ts ─────────────────────────────────

-- Lily: OF1 (50%), FL1 (60%)
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'onlyfans_1st', 'Lily', 0.50 FROM creators WHERE name = 'Lily'
  ON CONFLICT (creator_id, platform) DO NOTHING;
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'fansly_1st', 'Lily', 0.60 FROM creators WHERE name = 'Lily'
  ON CONFLICT (creator_id, platform) DO NOTHING;

-- Emily: OF1 (50%), FL1 (50%)
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'onlyfans_1st', 'Emily', 0.50 FROM creators WHERE name = 'Emily'
  ON CONFLICT (creator_id, platform) DO NOTHING;
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'fansly_1st', 'Emily', 0.50 FROM creators WHERE name = 'Emily'
  ON CONFLICT (creator_id, platform) DO NOTHING;

-- Sabrina: OF1, OF2 (Rina – 40% split), FL1
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'onlyfans_1st', 'Sabrina', null FROM creators WHERE name = 'Sabrina'
  ON CONFLICT (creator_id, platform) DO NOTHING;
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'onlyfans_2nd', 'Rina', 0.40 FROM creators WHERE name = 'Sabrina'
  ON CONFLICT (creator_id, platform) DO NOTHING;
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'fansly_1st', 'Sabrina', null FROM creators WHERE name = 'Sabrina'
  ON CONFLICT (creator_id, platform) DO NOTHING;

-- Julia: OF1, FL1
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'onlyfans_1st', 'Julia', null FROM creators WHERE name = 'Julia'
  ON CONFLICT (creator_id, platform) DO NOTHING;
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'fansly_1st', 'Julia', null FROM creators WHERE name = 'Julia'
  ON CONFLICT (creator_id, platform) DO NOTHING;

-- Yasmin: OF1, OF2 (Yasmin Shami)
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'onlyfans_1st', 'Yasmin', null FROM creators WHERE name = 'Yasmin'
  ON CONFLICT (creator_id, platform) DO NOTHING;
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'onlyfans_2nd', 'Yasmin Shami', null FROM creators WHERE name = 'Yasmin'
  ON CONFLICT (creator_id, platform) DO NOTHING;

-- Mia: OF1, OF2 (Amira), OF3 (Ami), FL1
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'onlyfans_1st', 'Mia', null FROM creators WHERE name = 'Mia'
  ON CONFLICT (creator_id, platform) DO NOTHING;
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'onlyfans_2nd', 'Amira', null FROM creators WHERE name = 'Mia'
  ON CONFLICT (creator_id, platform) DO NOTHING;
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'onlyfans_3rd', 'Ami', null FROM creators WHERE name = 'Mia'
  ON CONFLICT (creator_id, platform) DO NOTHING;
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'fansly_1st', 'Mia', null FROM creators WHERE name = 'Mia'
  ON CONFLICT (creator_id, platform) DO NOTHING;

-- Olivia: OF1, FL1
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'onlyfans_1st', 'Olivia', null FROM creators WHERE name = 'Olivia'
  ON CONFLICT (creator_id, platform) DO NOTHING;
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'fansly_1st', 'Olivia', null FROM creators WHERE name = 'Olivia'
  ON CONFLICT (creator_id, platform) DO NOTHING;

-- Rosa: OF1, OF2 (Rosie), OF3 (Rose), FL1
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'onlyfans_1st', 'Rosa', null FROM creators WHERE name = 'Rosa'
  ON CONFLICT (creator_id, platform) DO NOTHING;
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'onlyfans_2nd', 'Rosie', null FROM creators WHERE name = 'Rosa'
  ON CONFLICT (creator_id, platform) DO NOTHING;
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'onlyfans_3rd', 'Rose', null FROM creators WHERE name = 'Rosa'
  ON CONFLICT (creator_id, platform) DO NOTHING;
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'fansly_1st', 'Rosa', null FROM creators WHERE name = 'Rosa'
  ON CONFLICT (creator_id, platform) DO NOTHING;

-- Luna: OF1, FL1
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'onlyfans_1st', 'Luna', null FROM creators WHERE name = 'Luna'
  ON CONFLICT (creator_id, platform) DO NOTHING;
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'fansly_1st', 'Luna', null FROM creators WHERE name = 'Luna'
  ON CONFLICT (creator_id, platform) DO NOTHING;

-- Madison: FL1 only (80% split)
INSERT INTO accounts (creator_id, platform, persona_name, split_percentage)
  SELECT id, 'fansly_1st', 'Madison', 0.80 FROM creators WHERE name = 'Madison'
  ON CONFLICT (creator_id, platform) DO NOTHING;

-- ── 4. Copy credentials from model_credentials → accounts ─────────────────
-- Copies email, password, fansly_token where there is a matching creator + platform

UPDATE accounts a
SET
  email        = mc.email,
  password     = mc.password,
  fansly_token = COALESCE(mc.fansly_token, a.fansly_token)
FROM model_credentials mc
JOIN creators c ON LOWER(c.name) = LOWER(mc.model_name)
WHERE a.creator_id = c.id
  AND a.platform   = mc.platform
  AND mc.active    = true;
