/*
# Create creator_profiles table (single-tenant, no auth)

1. Plain-English explanation
This migration adds a "creator_profiles" table that stores the onboarding profile
information a creator submits: hardware and devices, interactive toys, wardrobe and
accessories, and streaming environments. Each row belongs to one creator and starts
empty until options are selected in the creator's profile drawer.

2. New Tables
- creator_profiles
  - creator_id (uuid, primary key, references creators.id on delete cascade)
  - hardware (text array) - selected hardware and devices
  - toys (text array) - selected interactive toys
  - wardrobe (text array) - selected wardrobe and accessories
  - environments (text array) - selected streaming environments
  - updated_at (timestamp, auto-updated)

3. Security
- Row Level Security is enabled.
- Full CRUD granted to anon + authenticated, matching the creators table,
  because the app has no sign-in and the data is intentionally shared within the agency.
- Four separate policies (select/insert/update/delete), all scoped to anon + authenticated.
*/

CREATE TABLE IF NOT EXISTS creator_profiles (
  creator_id uuid PRIMARY KEY REFERENCES creators(id) ON DELETE CASCADE,
  hardware text[] NOT NULL DEFAULT '{}',
  toys text[] NOT NULL DEFAULT '{}',
  wardrobe text[] NOT NULL DEFAULT '{}',
  environments text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE creator_profiles ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON creator_profiles TO anon, authenticated;

DROP POLICY IF EXISTS "creator_profiles_select" ON creator_profiles;
CREATE POLICY "creator_profiles_select" ON creator_profiles FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "creator_profiles_insert" ON creator_profiles;
CREATE POLICY "creator_profiles_insert" ON creator_profiles FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "creator_profiles_update" ON creator_profiles;
CREATE POLICY "creator_profiles_update" ON creator_profiles FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "creator_profiles_delete" ON creator_profiles;
CREATE POLICY "creator_profiles_delete" ON creator_profiles FOR DELETE
TO anon, authenticated USING (true);
