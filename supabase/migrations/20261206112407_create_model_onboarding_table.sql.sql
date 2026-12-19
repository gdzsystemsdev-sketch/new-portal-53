/*
# Create model onboarding table (Model Portal — Step 1 page)

1. New Tables
- `model_onboarding`: one row per creator holding the Model Portal onboarding setup state.
  - `id` (uuid, primary key, auto-generated)
  - `creator_id` (uuid, unique, references `creators.id` on delete cascade) — the roster creator this setup belongs to
  - `setup_path` (text: '' | 'new_accounts' | 'existing_accounts' | 'hybrid') — chosen account setup path
  - `stage_name` (text) — preferred stage name
  - `handle` (text) — preferred @username
  - `country` (text) — country/region for geo-blocking
  - `geo_block` (boolean) — whether to block local-region traffic
  - `existing_platforms` (text) — existing platform handles (path B/C)
  - `login_emails` (text) — login emails for existing accounts (path B/C)
  - `id_document` (jsonb, nullable) — uploaded ID file {name, type, size, content(base64)}
  - `verification_selfie` (jsonb, nullable) — uploaded verification selfie {name, type, size, content(base64)}
  - `photos` (jsonb, default '[]') — starter photos array of {name, type, size, content(base64)}
  - `videos` (jsonb, default '[]') — starter videos array of {name, type, size, content(base64)}
  - `scripts_reviewed` (boolean) — whether the model confirmed reviewing custom scripts
  - `first_shift_date` (text) — booked first shift date (ISO yyyy-mm-dd)
  - `first_shift_time` (text) — booked first shift time (HH:mm)
  - `created_at`, `updated_at` (timestamps)

2. Security
- Enable RLS on `model_onboarding`.
- The app has no sign-in (single-tenant admin/preview portal), so policies target `anon, authenticated`
  and intentionally allow access — same model as the existing portal tables.
- Separate policies per verb: SELECT, INSERT, UPDATE (DELETE is not used by the app and is not granted).
- Grants: SELECT, INSERT, UPDATE to `anon` and `authenticated` only.

3. Notes
- No data is seeded: every field starts empty/false as a clean zero-state.
*/

CREATE TABLE IF NOT EXISTS model_onboarding (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL UNIQUE REFERENCES creators(id) ON DELETE CASCADE,
  setup_path text NOT NULL DEFAULT '',
  stage_name text NOT NULL DEFAULT '',
  handle text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT '',
  geo_block boolean NOT NULL DEFAULT false,
  existing_platforms text NOT NULL DEFAULT '',
  login_emails text NOT NULL DEFAULT '',
  id_document jsonb,
  verification_selfie jsonb,
  photos jsonb NOT NULL DEFAULT '[]'::jsonb,
  videos jsonb NOT NULL DEFAULT '[]'::jsonb,
  scripts_reviewed boolean NOT NULL DEFAULT false,
  first_shift_date text NOT NULL DEFAULT '',
  first_shift_time text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE model_onboarding ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON model_onboarding TO anon, authenticated;

DROP POLICY IF EXISTS "model_onboarding_select" ON model_onboarding;
CREATE POLICY "model_onboarding_select"
ON model_onboarding FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "model_onboarding_insert" ON model_onboarding;
CREATE POLICY "model_onboarding_insert"
ON model_onboarding FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "model_onboarding_update" ON model_onboarding;
CREATE POLICY "model_onboarding_update"
ON model_onboarding FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);
