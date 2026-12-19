/*
# Create onboarding applicants table (single-tenant, no auth)

1. Plain-English explanation
This migration adds the storage needed by the new Onboarding & Application Hub
page:
- `onboarding_applicants` stores one row per prospective creator in the intake
  pipeline. Each applicant records their contact details, which onboarding
  branch they follow (Path A: Needs New Accounts, Path B: Existing Accounts,
  or Path C: Hybrid), their discovery call status, their current pipeline
  stage, a checklist of admin verification/account-setup checks, a structured
  audit of their hardware, toys, wardrobe, and verified streaming spaces, any
  equipment upgrade requests, and whether they have already been activated on
  the creator roster.
- The table starts completely empty. Applicants appear only when the admin
  adds them from the Onboarding page — no demo people or files are seeded.

2. New Tables
- onboarding_applicants
  - id (uuid, primary key)
  - name (text, applicant's name)
  - handle (text, @handle)
  - email (text)
  - contact (text, WhatsApp / other contact)
  - path (text: 'path_a' | 'path_b' | 'path_c', onboarding branch)
  - discovery_status (text: 'Not Scheduled' | 'Scheduled' | 'Completed')
  - stage (text: 'Application Review' | 'Discovery Call' | 'Verification & Media' |
    'Initial Shift Booking' | 'Ready to Activate')
  - checklist (jsonb, map of checklist keys to booleans, toggled by the admin)
  - hardware / toys / wardrobe / environments (text arrays, submitted audit items)
  - equipment_requests (text, free-form upgrade requests)
  - activated (boolean, set when the applicant is approved onto the roster)
  - created_at / updated_at (timestamps)

3. Security
- Row Level Security enabled on the table.
- Full CRUD granted to anon + authenticated, matching the other portal tables,
  because the app has no sign-in and the data is intentionally shared within
  the agency.
- Four separate policies (select/insert/update/delete), all scoped to
  anon + authenticated.

4. Notes
- Checklist keys are app-defined (preferred_username, geo_blocking,
  id_verification, existing_handles, platform_photos, platform_videos,
  of_scripts, initial_shift); which subset applies depends on the onboarding
  path, so the column is flexible jsonb rather than fixed booleans.
- Approval does not delete the applicant row: it flips `activated` so the
  intake record is kept for audit, while a matching creator is added to the
  roster from the app.
*/
CREATE TABLE IF NOT EXISTS onboarding_applicants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  handle text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  contact text NOT NULL DEFAULT '',
  path text NOT NULL DEFAULT 'path_a' CHECK (path IN ('path_a', 'path_b', 'path_c')),
  discovery_status text NOT NULL DEFAULT 'Not Scheduled' CHECK (discovery_status IN ('Not Scheduled', 'Scheduled', 'Completed')),
  stage text NOT NULL DEFAULT 'Application Review' CHECK (stage IN ('Application Review', 'Discovery Call', 'Verification & Media', 'Initial Shift Booking', 'Ready to Activate')),
  checklist jsonb NOT NULL DEFAULT '{}',
  hardware text[] NOT NULL DEFAULT '{}',
  toys text[] NOT NULL DEFAULT '{}',
  wardrobe text[] NOT NULL DEFAULT '{}',
  environments text[] NOT NULL DEFAULT '{}',
  equipment_requests text NOT NULL DEFAULT '',
  activated boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS onboarding_applicants_stage_idx ON onboarding_applicants (stage);

ALTER TABLE onboarding_applicants ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON onboarding_applicants TO anon, authenticated;

DROP POLICY IF EXISTS "onboarding_applicants_select" ON onboarding_applicants;
CREATE POLICY "onboarding_applicants_select" ON onboarding_applicants FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "onboarding_applicants_insert" ON onboarding_applicants;
CREATE POLICY "onboarding_applicants_insert" ON onboarding_applicants FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "onboarding_applicants_update" ON onboarding_applicants;
CREATE POLICY "onboarding_applicants_update" ON onboarding_applicants FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "onboarding_applicants_delete" ON onboarding_applicants;
CREATE POLICY "onboarding_applicants_delete" ON onboarding_applicants FOR DELETE
TO anon, authenticated USING (true);
