/*
# Create competitions tables

1. New Tables
- `competitions`
  - `id` (uuid, primary key) — unique challenge id
  - `title` (text, not null) — challenge name
  - `metric_type` (text, not null) — one of: Total Tokens | Gross Revenue (USD) | Streaming Hours | Consistent Shifts
  - `target_value` (numeric, not null) — milestone target the metric must reach
  - `start_date` (date, not null) — challenge start day
  - `end_date` (date, not null) — challenge end day
  - `reward_tier` (text, not null) — Luxury Interactive Device | Sponsored Spa Day | Luxury Weekend Hotel Getaway | custom text
  - `eligible_creators` (uuid array, not null, default empty) — creator ids from the roster
  - `status` (text, not null, default 'Active') — admin-controlled lifecycle: Active | Upcoming | Completed
  - `created_at` / `updated_at` (timestamptz)
- `competition_progress`
  - `id` (uuid, primary key)
  - `competition_id` (uuid, not null, foreign key to `competitions` ON DELETE CASCADE)
  - `creator_id` (uuid, not null) — references roster creator (no hard FK; roster is dynamic)
  - `progress_value` (numeric, not null, default 0) — manually updated progress toward the target
  - `reward_claimed` (boolean, not null, default false) — admin marks reward Claimed / Fulfilled
  - `updated_at` (timestamptz)
  - Unique constraint on (competition_id, creator_id) so each creator has one progress row per challenge.

2. Security
- Enable RLS on both tables.
- Grant SELECT / INSERT / UPDATE / DELETE to anon + authenticated (single-tenant admin app, no sign-in).
- Policies allow anon + authenticated CRUD because this portal is intentionally shared internal data.

3. Notes
- Tables start empty; all leaderboards and KPIs derive from real entries only.
- Deleting a competition cascades to its progress rows.
*/

CREATE TABLE IF NOT EXISTS competitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  metric_type text NOT NULL,
  target_value numeric NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  reward_tier text NOT NULL,
  eligible_creators uuid[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'Active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS competition_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  competition_id uuid NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  creator_id uuid NOT NULL,
  progress_value numeric NOT NULL DEFAULT 0,
  reward_claimed boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (competition_id, creator_id)
);

CREATE INDEX IF NOT EXISTS idx_competition_progress_competition ON competition_progress(competition_id);

ALTER TABLE competitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE competition_progress ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON competitions TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON competition_progress TO anon, authenticated;

DROP POLICY IF EXISTS "competitions_select" ON competitions;
CREATE POLICY "competitions_select" ON competitions FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "competitions_insert" ON competitions;
CREATE POLICY "competitions_insert" ON competitions FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "competitions_update" ON competitions;
CREATE POLICY "competitions_update" ON competitions FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "competitions_delete" ON competitions;
CREATE POLICY "competitions_delete" ON competitions FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "competition_progress_select" ON competition_progress;
CREATE POLICY "competition_progress_select" ON competition_progress FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "competition_progress_insert" ON competition_progress;
CREATE POLICY "competition_progress_insert" ON competition_progress FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "competition_progress_update" ON competition_progress;
CREATE POLICY "competition_progress_update" ON competition_progress FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "competition_progress_delete" ON competition_progress;
CREATE POLICY "competition_progress_delete" ON competition_progress FOR DELETE TO anon, authenticated USING (true);
