/* Agency Scripts & PPV Flows — admin-written shot sequences pushed to a
   model's Scripts & PPV Flows page. Persisted through the shared snapshot
   store (minicookies_snapshot in localStorage, baseline projectSnapshot.json).
   Zero Supabase, zero network. Per-model scripts live under
   minicookies_scripts_ppv_<creatorId>_<category>. */

import { readKV, writeKV } from '@/lib/snapshotStore';
import { safeArr, safeObj, safeTrim } from '@/lib/strings';
import { newId } from '@/lib/modelSubscriptions';

export const SCRIPTS_PPV_BASE_KEY = 'minicookies_scripts_ppv';

export type ScriptPpvCategory =
  | 'Welcome & Warmup'
  | 'Shower / Getting Ready'
  | 'Outfit Try-On'
  | 'Late Night / Bedtime'
  | 'Custom & Whale Upsells';

export const SCRIPT_PPV_CATEGORIES: ScriptPpvCategory[] = [
  'Welcome & Warmup',
  'Shower / Getting Ready',
  'Outfit Try-On',
  'Late Night / Bedtime',
  'Custom & Whale Upsells',
];

export const SCRIPT_PPV_CUSTOM_CATEGORY = 'custom' as const;

export interface ScriptPpvEntry {
  id: string;
  category: ScriptPpvCategory | typeof SCRIPT_PPV_CUSTOM_CATEGORY;
  customTag: string;
  title: string;
  text: string;
  source: 'agency';
  createdAt: string;
  updatedAt: string;
}

function storageKey(creatorId: string, category: string): string {
  return `${SCRIPTS_PPV_BASE_KEY}_${safeTrim(creatorId)}_${category}`;
}

export function formatScriptStamp(iso: string): string {
  const value = safeTrim(iso);
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
  );
}

function normalizeCategory(value: unknown): ScriptPpvCategory {
  const raw = safeTrim(value);
  const found = SCRIPT_PPV_CATEGORIES.find((cat) => cat === raw);
  return found ?? 'Welcome & Warmup';
}

function toScripts(raw: unknown): ScriptPpvEntry[] {
  return safeArr(raw, (entry) => {
    const source = safeObj(entry);
    const category = safeTrim(source.category);
    return {
      id: safeTrim(source.id),
      category: SCRIPT_PPV_CATEGORIES.includes(category as ScriptPpvCategory)
        ? (category as ScriptPpvCategory)
        : SCRIPT_PPV_CUSTOM_CATEGORY,
      customTag: safeTrim(source.customTag),
      title: safeTrim(source.title),
      text: safeTrim(source.text),
      source: 'agency' as const,
      createdAt: safeTrim(source.createdAt),
      updatedAt: safeTrim(source.updatedAt),
    };
  })
    .filter((entry) => entry.id && entry.text)
    .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
}

function loadCategoryScripts(creatorId: string, category: string): ScriptPpvEntry[] {
  return toScripts(readKV<unknown>(storageKey(creatorId, category), null));
}

export function loadScripts(creatorId: string, category: ScriptPpvCategory): ScriptPpvEntry[] {
  return loadCategoryScripts(creatorId, category);
}

export function loadCustomScripts(creatorId: string): ScriptPpvEntry[] {
  return loadCategoryScripts(creatorId, SCRIPT_PPV_CUSTOM_CATEGORY);
}

export function loadAllScripts(creatorId: string): ScriptPpvEntry[] {
  return [
    ...SCRIPT_PPV_CATEGORIES.flatMap((cat) => loadCategoryScripts(creatorId, cat)),
    ...loadCustomScripts(creatorId),
  ];
}

export function addScript(
  creatorId: string,
  category: ScriptPpvCategory | typeof SCRIPT_PPV_CUSTOM_CATEGORY,
  customTag: string,
  title: string,
  text: string
): ScriptPpvEntry | null {
  const body = safeTrim(text);
  if (!body) return null;
  const now = new Date().toISOString();
  const entry: ScriptPpvEntry = {
    id: `script-${newId()}`,
    category,
    customTag: safeTrim(customTag),
    title: safeTrim(title),
    text: body,
    source: 'agency',
    createdAt: now,
    updatedAt: now,
  };
  const existing = loadCategoryScripts(creatorId, category);
  return writeKV(storageKey(creatorId, category), [entry, ...existing]) ? entry : null;
}

export function updateScript(
  creatorId: string,
  category: string,
  entryId: string,
  customTag: string,
  title: string,
  text: string
): boolean {
  const body = safeTrim(text);
  const id = safeTrim(entryId);
  if (!body || !id) return false;
  const entries = loadCategoryScripts(creatorId, category).map((entry) =>
    entry.id === id
      ? { ...entry, customTag: safeTrim(customTag), title: safeTrim(title), text: body, updatedAt: new Date().toISOString() }
      : entry
  );
  return writeKV(storageKey(creatorId, category), entries);
}

export function deleteScript(creatorId: string, category: string, entryId: string): boolean {
  const id = safeTrim(entryId);
  if (!id) return false;
  return writeKV(
    storageKey(creatorId, category),
    loadCategoryScripts(creatorId, category).filter((entry) => entry.id !== id)
  );
}
