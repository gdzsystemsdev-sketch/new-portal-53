/*
# Create creators table (single-tenant, no auth)

1. Plain-English explanation
This migration adds a "creators" table that stores every creator on the agency roster.
There is no sign-in system in this app yet, so the data is intentionally shared
across the whole agency portal (single-tenant). All portal users see and manage the same roster.

2. New Tables
- creators
  - id (uuid, primary key, auto-generated)
  - display_name (text, not null) - creator's display name
  - handle (text, not null) - creator's @handle
  - email (text, not null) - creator's email
  - onboarding_progress (integer, 0-100) - percentage complete
  - stage (text, one of: Pre-Onboarding, Trial, Active, Paused)
  - created_at (timestamp)

3. Security
- Row Level Security is enabled on creators.
- Full CRUD granted to anon + authenticated because the app has no sign-in
  and the roster is intentionally shared within the agency.
- Four separate policies (select/insert/update/delete), all scoped to anon + authenticated.
*/

CREATE TABLE IF NOT EXISTS creators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name text NOT NULL,
  handle text NOT NULL,
  email text NOT NULL,
  onboarding_progress integer NOT NULL DEFAULT 0 CHECK (onboarding_progress >= 0 AND onboarding_progress <= 100),
  stage text NOT NULL DEFAULT 'Pre-Onboarding' CHECK (stage IN ('Pre-Onboarding', 'Trial', 'Active', 'Paused')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE creators ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON creators TO anon, authenticated;

DROP POLICY IF EXISTS "creators_select" ON creators;
CREATE POLICY "creators_select" ON creators FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "creators_insert" ON creators;
CREATE POLICY "creators_insert" ON creators FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "creators_update" ON creators;
CREATE POLICY "creators_update" ON creators FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "creators_delete" ON creators;
CREATE POLICY "creators_delete" ON creators FOR DELETE
TO anon, authenticated USING (true);
