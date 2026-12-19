/* Repo-backed snapshot store — the single source of truth for all
   non-media project data.

   Baseline: src/data/projectSnapshot.json (travels with the repo).
   Session : in-memory state, mirrored to localStorage under a single
             minicookies_snapshot key so refreshes keep live changes.
   Zero Supabase calls, zero network requests. */

import baselineSnapshot from '@/data/projectSnapshot.json';

export interface SnapshotData {
  version: number;
  tables: Record<string, unknown[]>;
  kv: Record<string, unknown>;
}

export interface PlatformConfigEntry {
  category?: string;
  slot?: number;
  label?: string;
}

const SNAPSHOT_KEY = 'minicookies_snapshot';
const LEGACY_PREFIX = 'minicookies_';

const KNOWN_TABLES = [
  'creators',
  'creator_profiles',
  'staff',
  'tasks',
  'meetings',
  'schedule_shifts',
  'competitions',
  'competition_progress',
  'revenue_entries',
  'csv_files',
  'platform_config',
  'onboarding_applicants',
  'library_resources',
  'payouts',
  'payment_configs',
  'model_onboarding',
];

function sanitize(raw: unknown): SnapshotData | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as { tables?: unknown; kv?: unknown };
  if (!source.tables || typeof source.tables !== 'object') return null;
  const tables: Record<string, unknown[]> = {};
  for (const [name, rows] of Object.entries(source.tables as Record<string, unknown>)) {
    tables[name] = Array.isArray(rows) ? rows.filter((row) => row && typeof row === 'object') : [];
  }
  const kv: Record<string, unknown> =
    source.kv && typeof source.kv === 'object' && !Array.isArray(source.kv)
      ? (source.kv as Record<string, unknown>)
      : {};
  return { version: 1, tables, kv };
}

function baseline(): SnapshotData {
  const data = sanitize(baselineSnapshot) ?? { version: 1, tables: {}, kv: {} };
  for (const table of KNOWN_TABLES) {
    if (!Array.isArray(data.tables[table])) data.tables[table] = [];
  }
  return data;
}

/* One-time carry-over: pre-snapshot builds stored data as individual
   minicookies_* localStorage keys. Pull them in so existing data survives
   the upgrade to the snapshot system. */
function withMigratedLocalData(): SnapshotData {
  const data = baseline();
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(LEGACY_PREFIX) || key === SNAPSHOT_KEY) continue;
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = raw;
      }
      const shortKey = key.slice(LEGACY_PREFIX.length);
      if (KNOWN_TABLES.includes(shortKey)) {
        if (Array.isArray(parsed)) data.tables[shortKey] = parsed;
      } else {
        data.kv[key] = parsed;
      }
    }
  } catch {
    // localStorage unavailable — start from the repo baseline only.
  }
  return data;
}

function loadState(): SnapshotData {
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_KEY);
    if (raw) {
      const parsed = sanitize(JSON.parse(raw));
      if (parsed) return parsed;
    }
  } catch {
    // fall through to baseline + migration
  }
  return withMigratedLocalData();
}

let state: SnapshotData = loadState();

const listeners = new Set<() => void>();

function notify(): void {
  try {
    window.localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable — the session still runs on in-memory state.
  }
  listeners.forEach((listener) => listener());
}

export function getSnapshot(): SnapshotData {
  return state;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/* ---------- Table access (admin pages, roster, ledger, etc.) ---------- */

export function readTable<T = Record<string, unknown>>(table: string): T[] {
  const rows = state.tables[table];
  return Array.isArray(rows) ? (rows as T[]) : [];
}

export function writeTable(table: string, rows: unknown[]): void {
  state.tables[table] = rows;
  notify();
}

/* ---------- Key-value access (per-creator settings, notes, etc.) ---------- */

export function readKV<T>(key: string, fallback: T): T {
  const value = state.kv[key];
  return value === undefined ? fallback : (value as T);
}

export function writeKV(key: string, value: unknown): boolean {
  state.kv[key] = value;
  notify();
  return true;
}

export function deleteKVWhere(predicate: (key: string) => boolean): number {
  let removed = 0;
  for (const key of Object.keys(state.kv)) {
    if (predicate(key)) {
      delete state.kv[key];
      removed++;
    }
  }
  if (removed > 0) notify();
  return removed;
}

/* Shared admin-configured platform slots, read by the model-side loaders. */

export function readPlatformConfigRows(): PlatformConfigEntry[] {
  return readTable<PlatformConfigEntry>('platform_config');
}

/* ---------- Export / Import / Reset ---------- */

export function exportSnapshot(): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'projectSnapshot.json';
  anchor.click();
  URL.revokeObjectURL(url);
}

export function importSnapshot(json: unknown): boolean {
  const parsed = sanitize(json);
  if (!parsed) return false;
  state = parsed;
  notify();
  return true;
}

export function resetToRepoSnapshot(): void {
  state = baseline();
  try {
    window.localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(state));
  } catch {
    // ignore — mirror write is best-effort
  }
  listeners.forEach((listener) => listener());
}
