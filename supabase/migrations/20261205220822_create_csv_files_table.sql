/*
# Create csv_files table for imported CSV audit downloads

1. Plain-English explanation
When the admin imports a CSV on the Statistics page, the original file is kept
so it can be re-downloaded later for auditing. This table stores the uploaded
file's name and raw text content. Revenue entries created by the import
reference the file by id.

2. New Tables
- csv_files
  - id (uuid, primary key)
  - file_name (text, original file name)
  - content (text, raw CSV text)
  - created_at (timestamp)

3. Security
- Row Level Security enabled.
- Full CRUD granted to anon + authenticated, matching the other Statistics
  tables, because the app has no sign-in and the data is intentionally shared
  within the agency.
- Four separate policies (select/insert/update/delete), scoped to
  anon + authenticated.
*/

CREATE TABLE IF NOT EXISTS csv_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name text NOT NULL,
  content text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE csv_files ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON csv_files TO anon, authenticated;

DROP POLICY IF EXISTS "csv_files_select" ON csv_files;
CREATE POLICY "csv_files_select" ON csv_files FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "csv_files_insert" ON csv_files;
CREATE POLICY "csv_files_insert" ON csv_files FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "csv_files_update" ON csv_files;
CREATE POLICY "csv_files_update" ON csv_files FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "csv_files_delete" ON csv_files;
CREATE POLICY "csv_files_delete" ON csv_files FOR DELETE
TO anon, authenticated USING (true);
