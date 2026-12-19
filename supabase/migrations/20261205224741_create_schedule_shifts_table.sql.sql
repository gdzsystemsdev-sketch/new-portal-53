/*
# Create Schedule shifts table (single-tenant, no auth)

1. Plain-English explanation
This migration adds the storage needed by the new Schedule & Calendar page:
- `schedule_shifts` stores one row per booked shift block. Each shift belongs
  to a creator on the roster and records the date, start and end time, the
  platform category (Streaming, Off-Platform, or Subscription), the specific
  platform/channel, a free-form note, and a status
  (Scheduled, Completed, or Missed).
- The table starts completely empty. Shifts appear only when the admin books
  them from the Schedule page — no demo data is seeded.

2. New Tables
- schedule_shifts
  - id (uuid, primary key)
  - creator_id (uuid, references creators.id, deleted when the creator is removed)
  - shift_date (date, the calendar day of the shift)
  - start_time (text, HH:MM 24h start)
  - end_time (text, HH:MM 24h end; earlier than start_time means an overnight shift)
  - category (text: 'streaming' | 'off_platform' | 'subscription')
  - platform (text, platform/channel label, defaults to 'Unspecified')
  - notes (text, optional notes, defaults to empty)
  - status (text: 'Scheduled' | 'Completed' | 'Missed', defaults to 'Scheduled')
  - created_at / updated_at (timestamps)

3. Security
- Row Level Security enabled on the table.
- Full CRUD granted to anon + authenticated, matching the other portal tables,
  because the app has no sign-in and the data is intentionally shared within
  the agency.
- Four separate policies (select/insert/update/delete), all scoped to
  anon + authenticated.

4. Notes
- An index on shift_date keeps the weekly calendar query fast.
*/
CREATE TABLE IF NOT EXISTS schedule_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  shift_date date NOT NULL,
  start_time text NOT NULL DEFAULT '00:00',
  end_time text NOT NULL DEFAULT '00:00',
  category text NOT NULL DEFAULT 'streaming' CHECK (category IN ('streaming', 'off_platform', 'subscription')),
  platform text NOT NULL DEFAULT 'Unspecified',
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Scheduled' CHECK (status IN ('Scheduled', 'Completed', 'Missed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS schedule_shifts_date_idx ON schedule_shifts (shift_date);
CREATE INDEX IF NOT EXISTS schedule_shifts_creator_idx ON schedule_shifts (creator_id);

ALTER TABLE schedule_shifts ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON schedule_shifts TO anon, authenticated;

DROP POLICY IF EXISTS "schedule_shifts_select" ON schedule_shifts;
CREATE POLICY "schedule_shifts_select" ON schedule_shifts FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "schedule_shifts_insert" ON schedule_shifts;
CREATE POLICY "schedule_shifts_insert" ON schedule_shifts FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "schedule_shifts_update" ON schedule_shifts;
CREATE POLICY "schedule_shifts_update" ON schedule_shifts FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "schedule_shifts_delete" ON schedule_shifts;
CREATE POLICY "schedule_shifts_delete" ON schedule_shifts FOR DELETE
TO anon, authenticated USING (true);
