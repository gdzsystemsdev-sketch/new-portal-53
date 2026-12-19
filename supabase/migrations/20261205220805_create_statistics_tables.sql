/*
# Create Statistics page tables (single-tenant, no auth)

1. Plain-English explanation
This migration adds the data storage needed by the Statistics page:
- `platform_config` remembers the custom names the admin types for the two
  "Optional" platform slots in each of the three platform categories
  (Streaming Platforms, Off-Platforms, Subscription Pages). Fixed platforms
  (Stripchat, OnlyFans, etc.) live in the app code, not the database.
- `revenue_entries` stores one row per logged entry — either typed in by hand
  or created from an imported CSV — with tokens and dollar amounts per source,
  plus the agency split percentage and an optional CSV file reference.

2. New Tables
- platform_config
  - id (uuid, primary key)
  - category (text: 'streaming' | 'off_platform' | 'subscription')
  - slot (integer: 1 or 2)
  - label (text, custom platform name, empty string = use default "Optional N")
  - updated_at (timestamp, auto-updated)
  - unique on (category, slot)
- revenue_entries
  - id (uuid, primary key)
  - entry_date (date, not null)
  - creator_id (uuid, references creators.id, nullable so imports can resolve later)
  - model_name (text, fallback display name when no creator matched)
  - source (text: 'streaming' | 'off_platform' | 'subscription')
  - platform (text, platform label such as 'Stripchat' or a custom optional name)
  - tokens (numeric, tokens for streaming entries)
  - gross_usd (numeric, gross revenue)
  - agency_pct (numeric, agency split percentage used to compute splits)
  - source_file (text, uploaded CSV file name, for audit download)
  - created_at (timestamp)

3. Security
- Row Level Security enabled on both tables.
- Full CRUD granted to anon + authenticated, matching the creators table,
  because the app has no sign-in and the data is intentionally shared
  within the agency.
- Four separate policies (select/insert/update/delete) per table,
  all scoped to anon + authenticated.

4. Notes
- Splits (agency earnings, model payout) are computed in the app from
  gross_usd and agency_pct, so the ledger can be re-derived if the split
  percentage changes.
*/

CREATE TABLE IF NOT EXISTS platform_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL CHECK (category IN ('streaming', 'off_platform', 'subscription')),
  slot integer NOT NULL CHECK (slot IN (1, 2)),
  label text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category, slot)
);

CREATE TABLE IF NOT EXISTS revenue_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_date date NOT NULL,
  creator_id uuid REFERENCES creators(id) ON DELETE SET NULL,
  model_name text NOT NULL DEFAULT '',
  source text NOT NULL CHECK (source IN ('streaming', 'off_platform', 'subscription')),
  platform text NOT NULL,
  tokens numeric NOT NULL DEFAULT 0,
  gross_usd numeric NOT NULL DEFAULT 0,
  agency_pct numeric NOT NULL DEFAULT 50 CHECK (agency_pct >= 0 AND agency_pct <= 100),
  source_file text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS revenue_entries_date_idx ON revenue_entries (entry_date);
CREATE INDEX IF NOT EXISTS revenue_entries_creator_idx ON revenue_entries (creator_id);

ALTER TABLE platform_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE revenue_entries ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON platform_config TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON revenue_entries TO anon, authenticated;

DROP POLICY IF EXISTS "platform_config_select" ON platform_config;
CREATE POLICY "platform_config_select" ON platform_config FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "platform_config_insert" ON platform_config;
CREATE POLICY "platform_config_insert" ON platform_config FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "platform_config_update" ON platform_config;
CREATE POLICY "platform_config_update" ON platform_config FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "platform_config_delete" ON platform_config;
CREATE POLICY "platform_config_delete" ON platform_config FOR DELETE
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "revenue_entries_select" ON revenue_entries;
CREATE POLICY "revenue_entries_select" ON revenue_entries FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "revenue_entries_insert" ON revenue_entries;
CREATE POLICY "revenue_entries_insert" ON revenue_entries FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "revenue_entries_update" ON revenue_entries;
CREATE POLICY "revenue_entries_update" ON revenue_entries FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "revenue_entries_delete" ON revenue_entries;
CREATE POLICY "revenue_entries_delete" ON revenue_entries FOR DELETE
TO anon, authenticated USING (true);
