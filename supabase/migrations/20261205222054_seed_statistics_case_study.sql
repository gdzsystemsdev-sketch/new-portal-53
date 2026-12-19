/*
# Seed Statistics sample data (optional platform labels + case study entries)

1. Plain-English explanation
Populates the Statistics page with a worked case study so the KPIs, revenue
chart, platform breakdown, model breakdown, and daily ledger can be reviewed
with real figures instead of empty states. Two kinds of seed data are added:

- Optional platform slot names for the six editable "Optional" slots
  (Streaming 1/2, Off-Platform 1/2, Subscription 1/2).
- Six ledger entries for the existing creators "Sara" and "Amy", all dated
  2026-11-30, split across streaming tokens, off-platform channels, and the
  OnlyFans subscription page.

2. Data added
- platform_config: one row per (category, slot) with the admin-chosen label.
- revenue_entries:
  - Sara: streaming $12,600.00 (252,000 tokens, 50/50),
          off-platform $9,800.00 (75/25),
          subscription $11,800.00 (50/50).
  - Amy:  streaming $10,414.00 (50/50),
          off-platform $12,192.00 (75/25),
          subscription $10,668.00 (50/50).
  Splits are stored as agency_pct (50 or 75); agency/model dollar amounts are
  derived by the app exactly as for any other entry.

3. Security
- No policy or grant changes; both tables already have RLS with
  anon + authenticated CRUD from earlier migrations.

4. Notes
- The migration is idempotent: platform labels are upserted on their
  (category, slot) key, and entries are only inserted when no row already
  exists for the same (creator, date, source, platform, gross) combination,
  so re-running never duplicates rows.
- Creators are looked up by display_name ('Sara', 'Amy') rather than by a
  hard-coded id, so the seed works on any rebuilt database where those
  creators exist.
*/

INSERT INTO platform_config (category, slot, label) VALUES
  ('streaming', 1, 'Kick / Twitch-Style'),
  ('streaming', 2, 'Cam4 / BongaCams'),
  ('off_platform', 1, 'Signal'),
  ('off_platform', 2, 'Viber'),
  ('subscription', 1, 'VIP Subscriptions'),
  ('subscription', 2, 'PPV Bundles')
ON CONFLICT (category, slot) DO UPDATE SET label = EXCLUDED.label;

INSERT INTO revenue_entries (entry_date, creator_id, model_name, source, platform, tokens, gross_usd, agency_pct, source_file)
SELECT seed.entry_date, c.id, c.display_name, seed.source, seed.platform, seed.tokens, seed.gross_usd, seed.agency_pct, 'Seed data'
FROM (VALUES
  ('Sara', '2026-11-30'::date, 'streaming',     'Stripchat',          252000, 12600.00, 50),
  ('Sara', '2026-11-30'::date, 'off_platform',  'WhatsApp',                0,  2450.00, 75),
  ('Sara', '2026-11-30'::date, 'off_platform',  'Telegram',                0,  2450.00, 75),
  ('Sara', '2026-11-30'::date, 'off_platform',  'Snapchat',                0,  2450.00, 75),
  ('Sara', '2026-11-30'::date, 'off_platform',  'Signal',                  0,  1225.00, 75),
  ('Sara', '2026-11-30'::date, 'off_platform',  'Viber',                   0,  1225.00, 75),
  ('Sara', '2026-11-30'::date, 'subscription',  'OnlyFans',                0, 11800.00, 50),
  ('Amy',  '2026-11-30'::date, 'streaming',     'Stripchat',           52070,  2082.80, 50),
  ('Amy',  '2026-11-30'::date, 'streaming',     'Chaturbate',          52070,  2082.80, 50),
  ('Amy',  '2026-11-30'::date, 'streaming',     'MyFreeCams',          52070,  2082.80, 50),
  ('Amy',  '2026-11-30'::date, 'streaming',     'Kick / Twitch-Style', 52070,  2082.80, 50),
  ('Amy',  '2026-11-30'::date, 'streaming',     'Cam4 / BongaCams',    52070,  2082.80, 50),
  ('Amy',  '2026-11-30'::date, 'off_platform',  'WhatsApp',                0,  3048.00, 75),
  ('Amy',  '2026-11-30'::date, 'off_platform',  'Telegram',                0,  3048.00, 75),
  ('Amy',  '2026-11-30'::date, 'off_platform',  'Snapchat',                0,  3048.00, 75),
  ('Amy',  '2026-11-30'::date, 'off_platform',  'Signal',                  0,  1524.00, 75),
  ('Amy',  '2026-11-30'::date, 'off_platform',  'Viber',                   0,  1524.00, 75),
  ('Amy',  '2026-11-30'::date, 'subscription',  'OnlyFans',                0, 10668.00, 50)
) AS seed(model_name, entry_date, source, platform, tokens, gross_usd, agency_pct)
JOIN creators c ON c.display_name = seed.model_name
WHERE NOT EXISTS (
  SELECT 1 FROM revenue_entries e
  WHERE e.creator_id = c.id
    AND e.entry_date = seed.entry_date
    AND e.source = seed.source
    AND e.platform = seed.platform
    AND e.gross_usd = seed.gross_usd
);
