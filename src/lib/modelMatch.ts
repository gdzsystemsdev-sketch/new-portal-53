import { safeTrim } from '@/lib/strings';
import type { Creator } from '@/lib/supabase';

/* One normalization used everywhere a model is matched: lowercase, trimmed,
   leading "@" stripped — so "Sara", "sara", "@sara" and " @Sara " all match. */
export function normalizeModelKey(value: unknown): string {
  const trimmed = safeTrim(value).toLowerCase().replace(/^@+/, '');
  return trimmed;
}

export interface ModelMatchInput {
  id?: string | null;
  name?: string | null;
  handle?: string | null;
}

/* Single helper shared by /statistics, /payouts and /model/statistics:
   matches on model.id, normalized lowercase display name, or normalized
   @handle (whichever field the caller has). */
export function findModel(
  input: ModelMatchInput,
  creators: Creator[]
): Creator | null {
  const id = safeTrim(input.id);
  if (id) {
    const byId = creators.find((c) => c.id === id);
    if (byId) return byId;
  }
  const name = normalizeModelKey(input.name);
  const handle = normalizeModelKey(input.handle);
  if (!name && !handle) return null;
  return (
    creators.find(
      (c) =>
        (name !== '' && normalizeModelKey(c.display_name) === name) ||
        (handle !== '' && normalizeModelKey(c.handle) === handle) ||
        (name !== '' && normalizeModelKey(c.handle) === name) ||
        (handle !== '' && normalizeModelKey(c.display_name) === handle)
    ) ?? null
  );
}

export function findModelId(input: ModelMatchInput, creators: Creator[]): string | null {
  return findModel(input, creators)?.id ?? null;
}

export function matchesModel(
  input: ModelMatchInput,
  creator: Creator
): boolean {
  return findModel(input, [creator]) !== null;
}
