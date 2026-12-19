/*
# Create Payouts page tables (single-tenant, no auth)

1. Plain-English explanation
This migration adds the storage needed by the new Payouts page:
- `payouts` holds one payout control record per creator + app platform.
  It tracks the 4-step status workflow (Funds Processing, Ready for Request,
  Payout Requested, Payment Issued), whether the platform balance has been
  withdrawn, the payout amount, and the attached payment proof (transaction
  hash, receipt ID, or payment note) once a payment is issued.
- `payment_configs` stores each creator's payout method, saved account or
  wallet details, verification badge, and per-category routing rules
  (Streaming, Off-Platform, Subscription).

2. New Tables
- payouts
  - id (uuid, primary key)
  - creator_id (uuid, references creators.id on delete cascade)
  - platform (text, app platform name)
  - amount_usd (numeric, payout amount to the model)
  - status (text: 'Funds Processing' | 'Ready for Request' | 'Payout Requested' | 'Payment Issued')
  - withdrawn (boolean, platform withdrawal toggle)
  - proof_type / proof_ref / proof_note (text, payment proof attached when issuing)
  - paid_at (timestamp, when the payment was issued)
  - created_at / updated_at (timestamps)
  - unique on (creator_id, platform)
- payment_configs
  - creator_id (uuid, primary key, references creators.id on delete cascade)
  - method (text: 'Bank Wire / ACH' | 'USDT' | 'BTC' | 'Paxum' | 'Revolut')
  - account_details (text, saved account/wallet details)
  - verified (boolean, verification badge)
  - routing_streaming / routing_off_platform / routing_subscription (text, per-category routing rules)
  - updated_at (timestamp)

3. Security
- Row Level Security enabled on both tables.
- Full CRUD granted to anon + authenticated, matching the other portal tables,
  because the app has no sign-in and the data is intentionally shared within
  the agency.
- Four separate policies (select/insert/update/delete) per table, all scoped
  to anon + authenticated.

4. Notes
- Both tables start empty: no fake payout transactions or payment details are
  seeded. Records appear as the admin advances statuses or edits payment
  configurations.
- Payout amounts default from the model's net payout on the Statistics ledger
  and are recomputed each time a status is advanced.
*/

CREATE TABLE IF NOT EXISTS payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  platform text NOT NULL,
  amount_usd numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'Funds Processing' CHECK (status IN ('Funds Processing', 'Ready for Request', 'Payout Requested', 'Payment Issued')),
  withdrawn boolean NOT NULL DEFAULT false,
  proof_type text NOT NULL DEFAULT '',
  proof_ref text NOT NULL DEFAULT '',
  proof_note text NOT NULL DEFAULT '',
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (creator_id, platform)
);

CREATE TABLE IF NOT EXISTS payment_configs (
  creator_id uuid PRIMARY KEY REFERENCES creators(id) ON DELETE CASCADE,
  method text NOT NULL DEFAULT 'Bank Wire / ACH' CHECK (method IN ('Bank Wire / ACH', 'USDT', 'BTC', 'Paxum', 'Revolut')),
  account_details text NOT NULL DEFAULT '',
  verified boolean NOT NULL DEFAULT false,
  routing_streaming text NOT NULL DEFAULT '',
  routing_off_platform text NOT NULL DEFAULT '',
  routing_subscription text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS payouts_creator_idx ON payouts (creator_id);

ALTER TABLE payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_configs ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON payouts TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON payment_configs TO anon, authenticated;

DROP POLICY IF EXISTS "payouts_select" ON payouts;
CREATE POLICY "payouts_select" ON payouts FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "payouts_insert" ON payouts;
CREATE POLICY "payouts_insert" ON payouts FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "payouts_update" ON payouts;
CREATE POLICY "payouts_update" ON payouts FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "payouts_delete" ON payouts;
CREATE POLICY "payouts_delete" ON payouts FOR DELETE
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "payment_configs_select" ON payment_configs;
CREATE POLICY "payment_configs_select" ON payment_configs FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "payment_configs_insert" ON payment_configs;
CREATE POLICY "payment_configs_insert" ON payment_configs FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "payment_configs_update" ON payment_configs;
CREATE POLICY "payment_configs_update" ON payment_configs FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "payment_configs_delete" ON payment_configs;
CREATE POLICY "payment_configs_delete" ON payment_configs FOR DELETE
TO anon, authenticated USING (true);
