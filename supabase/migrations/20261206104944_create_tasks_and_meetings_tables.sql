/*
# Create tasks and meetings tables

1. New Tables
- `tasks`: task/goal tracker rows for the Tasks page
  - `id` (uuid, primary key)
  - `title` (text, not null)
  - `description` (text)
  - `item_type` (text, not null: 'task' or 'goal')
  - `creator_id` (uuid, nullable, references public.creators; null means Agency-Wide)
  - `priority` (text, not null: 'High', 'Medium', 'Low')
  - `due_date` (text, YYYY-MM-DD)
  - `status` (text, not null: 'To Do', 'In Progress', 'Completed')
  - `checklist` (jsonb, array of { id, label, done })
  - `created_at`, `updated_at` (timestamptz)
- `meetings`: meeting entries for the top-nav Meetings slide-over
  - `id` (uuid, primary key)
  - `title` (text, not null)
  - `participant_creator_id` (uuid, nullable, references public.creators)
  - `participant_staff_id` (uuid, nullable, references public.staff)
  - `participant_label` (text, fallback display label)
  - `meeting_type` (text, not null: 'Discovery Call', '1-on-1 Strategy', 'Team Sync')
  - `meeting_date` (text, YYYY-MM-DD, not null)
  - `meeting_time` (text, HH:MM, not null)
  - `link` (text)
  - `notes` (text)
  - `status` (text, not null: 'Upcoming' or 'Completed')
  - `created_at`, `updated_at` (timestamptz)

2. Security
- Enable RLS on both tables.
- Grant SELECT, INSERT, UPDATE, DELETE to anon and authenticated (single-tenant admin portal, no sign-in).
- Policies allow anon + authenticated full CRUD on both tables.

3. Notes
- Both tables start empty; all figures in the UI are computed from real rows.
- On delete of a creator, tasks/meetings keep their row with creator_id nulled out (set null).
*/

CREATE TABLE IF NOT EXISTS tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  item_type text NOT NULL DEFAULT 'task',
  creator_id uuid REFERENCES public.creators (id) ON DELETE SET NULL,
  priority text NOT NULL DEFAULT 'Medium',
  due_date text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'To Do',
  checklist jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  participant_creator_id uuid REFERENCES public.creators (id) ON DELETE SET NULL,
  participant_staff_id uuid REFERENCES public.staff (id) ON DELETE SET NULL,
  participant_label text NOT NULL DEFAULT '',
  meeting_type text NOT NULL DEFAULT 'Team Sync',
  meeting_date text NOT NULL,
  meeting_time text NOT NULL DEFAULT '12:00',
  link text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Upcoming',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE meetings ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON tasks TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON meetings TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_tasks" ON tasks;
CREATE POLICY "anon_select_tasks" ON tasks FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_tasks" ON tasks;
CREATE POLICY "anon_insert_tasks" ON tasks FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_tasks" ON tasks;
CREATE POLICY "anon_update_tasks" ON tasks FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_tasks" ON tasks;
CREATE POLICY "anon_delete_tasks" ON tasks FOR DELETE
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_meetings" ON meetings;
CREATE POLICY "anon_select_meetings" ON meetings FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_meetings" ON meetings;
CREATE POLICY "anon_insert_meetings" ON meetings FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_meetings" ON meetings;
CREATE POLICY "anon_update_meetings" ON meetings FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_meetings" ON meetings;
CREATE POLICY "anon_delete_meetings" ON meetings FOR DELETE
TO anon, authenticated USING (true);
