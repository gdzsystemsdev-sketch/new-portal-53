/*
# Create staff table (single-tenant, no auth)

1. Plain-English explanation
This migration adds the storage needed by the new Staff Scheduling &
Allocation Matrix page:
- `staff` stores one row per team member (Chatter, Manager, or Ops). Each
  staff member records their name, role, which creators from the roster they
  are assigned to, which dedicated platforms/channels they cover (chosen from
  the same platform list used across the portal), their shift/duty window,
  and whether they are currently active.
- The table starts completely empty. Staff appear only when the admin adds
  them from the Staff page — no demo people or assignments are seeded.

2. New Tables
- staff
  - id (uuid, primary key)
  - name (text, staff member's display name)
  - role (text: 'Chatter' | 'Manager' | 'Ops', defaults to 'Chatter')
  - assigned_creators (uuid array, ids of roster creators this member works with)
  - dedicated_platforms (text array, platform/channel labels they cover)
  - shift_start (text, HH:MM 24h duty window start, defaults to '00:00')
  - shift_end (text, HH:MM 24h duty window end, defaults to '00:00')
  - active (boolean, whether the member is currently active, defaults to true)
  - created_at / updated_at (timestamps)

3. Security
- Row Level Security enabled on the table.
- Full CRUD granted to anon + authenticated, matching the other portal tables,
  because the app has no sign-in and the data is intentionally shared within
  the agency.
- Four separate policies (select/insert/update/delete), all scoped to
  anon + authenticated.

4. Notes
- Assigned creators are stored as an array of creator ids; when a creator is
  deleted from the roster the app filters out dangling ids at read time.
- Dedicated platforms are free-form labels synced with the Statistics
  platform configuration (fixed + optional names), so coverage summaries can
  be grouped into Streaming / Off-Platform / Subscription.
*/
CREATE TABLE IF NOT EXISTS staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  role text NOT NULL DEFAULT 'Chatter' CHECK (role IN ('Chatter', 'Manager', 'Ops')),
  assigned_creators uuid[] NOT NULL DEFAULT '{}',
  dedicated_platforms text[] NOT NULL DEFAULT '{}',
  shift_start text NOT NULL DEFAULT '00:00',
  shift_end text NOT NULL DEFAULT '00:00',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS staff_role_idx ON staff (role);

ALTER TABLE staff ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON staff TO anon, authenticated;

DROP POLICY IF EXISTS "staff_select" ON staff;
CREATE POLICY "staff_select" ON staff FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "staff_insert" ON staff;
CREATE POLICY "staff_insert" ON staff FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "staff_update" ON staff;
CREATE POLICY "staff_update" ON staff FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "staff_delete" ON staff;
CREATE POLICY "staff_delete" ON staff FOR DELETE
TO anon, authenticated USING (true);
