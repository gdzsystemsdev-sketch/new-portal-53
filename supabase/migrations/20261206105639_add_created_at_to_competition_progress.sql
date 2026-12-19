/*
# Add created_at to competition_progress

1. Modified Tables
- `competition_progress`: adds `created_at timestamptz NOT NULL DEFAULT now()`.
  The Competitions page orders progress rows by `created_at`, which did not exist
  and caused a 400 error when loading leaderboards.

2. Security
- No changes; existing RLS policies and grants are untouched.

3. Notes
- Idempotent: the column is only added if missing.
*/

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'competition_progress'
      AND column_name = 'created_at'
  ) THEN
    ALTER TABLE competition_progress ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
  END IF;
END $$;
