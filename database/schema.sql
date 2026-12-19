-- ============================================================================
-- Mucusless & Mental Science Healing App - PostgreSQL schema
-- Requires PostgreSQL 14+ (uses built-in gen_random_uuid()).
-- Apply with:  npm run db:init   (from backend/, recommended)
--      or:     psql "$DATABASE_URL" -f ../database/schema.sql
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- USERS & AUTH
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                TEXT NOT NULL,
  email               TEXT NOT NULL UNIQUE,
  password_hash       TEXT NOT NULL,
  phone               TEXT,
  age                 INTEGER CHECK (age IS NULL OR (age BETWEEN 13 AND 120)),
  height_cm           NUMERIC(5, 2),
  starting_weight_kg  NUMERIC(6, 2),
  current_weight_kg   NUMERIC(6, 2),
  access_tier         TEXT NOT NULL DEFAULT 'free'
                      CHECK (access_tier IN ('free', 'herb_buyer', 'premium')),
  tier_expiry_date    TIMESTAMPTZ,
  protocol_level      INTEGER CHECK (protocol_level IS NULL OR protocol_level BETWEEN 1 AND 3),
  is_gentle_mode      BOOLEAN NOT NULL DEFAULT FALSE,
  role                TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'healer', 'admin')),
  token_version       INTEGER NOT NULL DEFAULT 0,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_health_flags (
  user_id                 UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  is_pregnant             BOOLEAN NOT NULL DEFAULT FALSE,
  is_breastfeeding        BOOLEAN NOT NULL DEFAULT FALSE,
  has_bp_issue            BOOLEAN NOT NULL DEFAULT FALSE,
  has_diabetes            BOOLEAN NOT NULL DEFAULT FALSE,
  has_kidney_liver_issue  BOOLEAN NOT NULL DEFAULT FALSE,
  on_medication           BOOLEAN NOT NULL DEFAULT FALSE,
  eating_disorder_history BOOLEAN NOT NULL DEFAULT FALSE,
  medical_notice_ack      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- HERBAL DISPENSARY
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS herbs (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lookup_code            TEXT NOT NULL UNIQUE,
  common_name            TEXT NOT NULL,
  botanical_name         TEXT NOT NULL,
  category               TEXT NOT NULL CHECK (category IN
                         ('morning_tea', 'evening_herb', 'salad_green', 'nutritional', 'purgative', 'general')),
  description            TEXT NOT NULL DEFAULT '',
  benefits               TEXT NOT NULL DEFAULT '',
  prep_instructions      TEXT NOT NULL DEFAULT '',
  dosage                 TEXT NOT NULL DEFAULT '',
  contraindication_tags  TEXT[] NOT NULL DEFAULT '{}'
                         CHECK (contraindication_tags <@ ARRAY[
                           'avoid_if_pregnant', 'avoid_if_hypertension', 'avoid_if_diabetes',
                           'avoid_if_kidney_liver', 'avoid_if_medicated']::text[]),
  is_purgative           BOOLEAN NOT NULL DEFAULT FALSE,
  required_tier          TEXT NOT NULL DEFAULT 'herb_buyer'
                         CHECK (required_tier IN ('free', 'herb_buyer', 'premium')),
  is_active              BOOLEAN NOT NULL DEFAULT TRUE,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS qr_vouchers (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code                TEXT NOT NULL UNIQUE,
  herb_id             UUID REFERENCES herbs(id) ON DELETE SET NULL,
  unlock_days         INTEGER NOT NULL DEFAULT 30 CHECK (unlock_days BETWEEN 1 AND 3650),
  batch_label         TEXT NOT NULL DEFAULT 'general',
  is_redeemed         BOOLEAN NOT NULL DEFAULT FALSE,
  redeemed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  redeemed_at         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vouchers_batch   ON qr_vouchers(batch_label);
CREATE INDEX IF NOT EXISTS idx_vouchers_herb    ON qr_vouchers(herb_id);

-- ----------------------------------------------------------------------------
-- VITALITY ENGINE (V = P - O)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vitality_logs (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date                 DATE NOT NULL,
  weight_kg            NUMERIC(6, 2),
  bmi                  NUMERIC(6, 2),
  bloating_score       SMALLINT CHECK (bloating_score BETWEEN 0 AND 10),
  fog_score            SMALLINT CHECK (fog_score BETWEEN 0 AND 10),
  mucus_score          SMALLINT CHECK (mucus_score BETWEEN 0 AND 10),
  bmi_obstruction      NUMERIC(5, 2),
  daily_obstruction    SMALLINT CHECK (daily_obstruction BETWEEN 0 AND 30),
  calculated_vitality  NUMERIC(5, 2),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, date)
);

CREATE TABLE IF NOT EXISTS milestone_unlocks (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  milestone_key TEXT NOT NULL CHECK (milestone_key IN
                ('loosening', 'sweeping', 'lightening', 'aligned_vitality')),
  vitality_at   NUMERIC(5, 2) NOT NULL,
  unlocked_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, milestone_key)
);

-- ----------------------------------------------------------------------------
-- DAILY RHYTHM
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hydration_logs (
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date       DATE NOT NULL,
  cups       SMALLINT NOT NULL DEFAULT 0 CHECK (cups BETWEEN 0 AND 40),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, date)
);

CREATE TABLE IF NOT EXISTS rhythm_action_logs (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action     TEXT NOT NULL CHECK (action IN
             ('morning_tea', 'midday_fruit', 'evening_salad', 'evening_stillness')),
  local_date DATE NOT NULL,
  logged_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, local_date, action)
);

CREATE INDEX IF NOT EXISTS idx_rhythm_user_date ON rhythm_action_logs(user_id, local_date);

-- ----------------------------------------------------------------------------
-- CONTENT: AUDIO, LESSONS, QUOTES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audio_lessons (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title         TEXT NOT NULL,
  category      TEXT NOT NULL CHECK (category IN
                ('morning_alignment', 'emotional_clearing', 'evening_sleep', 'mental_science')),
  duration_sec  INTEGER NOT NULL CHECK (duration_sec > 0),
  audio_url     TEXT NOT NULL,
  cover_url     TEXT,
  transcript    TEXT NOT NULL DEFAULT '',
  required_tier TEXT NOT NULL DEFAULT 'premium' CHECK (required_tier IN ('free', 'herb_buyer', 'premium')),
  sort_order    INTEGER NOT NULL DEFAULT 0,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS written_lessons (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title         TEXT NOT NULL,
  slug          TEXT NOT NULL UNIQUE,
  summary       TEXT NOT NULL DEFAULT '',
  body          TEXT NOT NULL,
  required_tier TEXT NOT NULL DEFAULT 'free' CHECK (required_tier IN ('free', 'herb_buyer', 'premium')),
  sort_order    INTEGER NOT NULL DEFAULT 0,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS daily_quotes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_text      TEXT NOT NULL,
  author_or_theme TEXT NOT NULL DEFAULT 'Mucusless Path',
  display_date    DATE UNIQUE
);

-- ----------------------------------------------------------------------------
-- HEALER Q&A
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS healer_messages (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question   TEXT NOT NULL,
  reply      TEXT,
  status     TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'answered')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  replied_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_messages_status ON healer_messages(status, created_at DESC);

-- ----------------------------------------------------------------------------
-- SUBSCRIPTIONS & PAYMENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS subscriptions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan              TEXT NOT NULL CHECK (plan IN ('monthly', 'annual')),
  provider          TEXT NOT NULL CHECK (provider IN ('stripe', 'paynow', 'google_play', 'apple')),
  provider_reference TEXT,
  status            TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'active', 'cancelled', 'failed')),
  amount            NUMERIC(10, 2) NOT NULL,
  currency          TEXT NOT NULL DEFAULT 'USD',
  starts_at         TIMESTAMPTZ,
  expires_at        TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subs_user    ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subs_status  ON subscriptions(status, created_at DESC);

CREATE TABLE IF NOT EXISTS payment_events (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider   TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload    JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- APP SETTINGS (key/value JSON, e.g. pricing, hydration goal)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS app_settings (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMIT;
