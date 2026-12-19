/*
# Create library resources table

1. New Tables
- `library_resources`
  - `id` (uuid, primary key, defaults to gen_random_uuid())
  - `title` (text, not null) — resource display title
  - `description` (text, not null, default '') — short summary shown on the card
  - `category` (text, not null) — one of: Onboarding, Platform Compliance, Technical Setup, Streaming Performance
  - `visibility` (text, not null, default 'all_creators') — 'all_creators' or 'onboarding_only'
  - `file_name` (text, not null) — original uploaded file name
  - `file_type` (text, not null, default '') — MIME type of the upload
  - `file_size` (bigint, not null, default 0) — file size in bytes
  - `file_content` (text, not null, default '') — base64-encoded file contents, fetched only on preview/download
  - `created_at` (timestamptz, default now())
  - `updated_at` (timestamptz, default now())
2. Security
- Enable RLS on `library_resources`.
- This is a single-tenant admin portal with no sign-in, so all policies target `anon, authenticated`.
- Four separate CRUD policies (select/insert/update/delete) scoped to `anon, authenticated`.
- Grant SELECT, INSERT, UPDATE, DELETE on the table to `anon, authenticated` (table-level; RLS governs rows).
3. Notes
- Table starts empty; all KPI counts derive from real uploaded records.
- `file_content` is excluded from list reads in the frontend and only fetched per-resource on download/preview.
*/

CREATE TABLE IF NOT EXISTS library_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL,
  visibility text NOT NULL DEFAULT 'all_creators',
  file_name text NOT NULL,
  file_type text NOT NULL DEFAULT '',
  file_size bigint NOT NULL DEFAULT 0,
  file_content text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE library_resources ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON library_resources TO anon, authenticated;

DROP POLICY IF EXISTS "library_resources_select" ON library_resources;
CREATE POLICY "library_resources_select"
ON library_resources FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "library_resources_insert" ON library_resources;
CREATE POLICY "library_resources_insert"
ON library_resources FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "library_resources_update" ON library_resources;
CREATE POLICY "library_resources_update"
ON library_resources FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "library_resources_delete" ON library_resources;
CREATE POLICY "library_resources_delete"
ON library_resources FOR DELETE
TO anon, authenticated
USING (true);
