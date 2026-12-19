/* Per-platform Off-Platform playbooks — admin-written Scripts & PPV Flows,
   Feed & Promo Ideas, Custom Fan Orders / Content Requests, and Platform
   Notes & Rules scoped strictly to (creatorId, platform). Persisted through
   the shared snapshot store (minicookies_snapshot in localStorage, baseline
   projectSnapshot.json). Zero Supabase, zero network. */

import { readKV, writeKV, subscribe } from '@/lib/snapshotStore';
import { safeArr, safeObj, safeTrim } from '@/lib/strings';
import { newId } from '@/lib/modelSubscriptions';

export const OFF_PLATFORM_PLAYBOOK_BASE_KEY = 'minicookies_offplatform_playbook';

export type PlaybookKind = 'scripts' | 'promo' | 'orders' | 'notes';

export const PLAYBOOK_KINDS: PlaybookKind[] = ['scripts', 'promo', 'orders', 'notes'];

export const PLAYBOOK_CUSTOM_CATEGORY = 'custom';

export interface PlaybookEntry {
  id: string;
  kind: PlaybookKind;
  category: string;
  customTag: string;
  title: string;
  text: string;
  source: 'agency';
  createdAt: string;
  updatedAt: string;
}

export const PLAYBOOK_SECTIONS: Array<{
  kind: PlaybookKind;
  title: string;
  categories: string[];
  addLabel: string;
  noun: string;
  placeholder: string;
}> = [
  {
    kind: 'scripts',
    title: 'Scripts & PPV Flows',
    categories: [
      'Welcome & Warmup',
      'Shower / Getting Ready',
      'Outfit Try-On',
      'Late Night / Bedtime',
      'Custom & Whale Upsells',
    ],
    addLabel: 'Add Script',
    noun: 'Script',
    placeholder: 'Write a script or shot sequence…',
  },
  {
    kind: 'promo',
    title: 'Feed & Promo Ideas',
    categories: ['Wall Posts', 'Stories & Polls', 'Mass DM Hooks', 'PPV Bundle Themes'],
    addLabel: 'Add Idea',
    noun: 'Idea',
    placeholder: 'Write a promo idea for this app…',
  },
  {
    kind: 'orders',
    title: 'Custom Fan Orders / Content Requests',
    categories: ['Photo Sets', 'Videos', 'Voice Notes', 'Sexting / Chat Sessions'],
    addLabel: 'Add Request',
    noun: 'Request',
    placeholder: 'Describe the custom content request…',
  },
  {
    kind: 'notes',
    title: 'Platform Notes & Rules / Updates',
    categories: ['Page Rules', 'Content Rules', 'General Updates', 'Agency Brief'],
    addLabel: 'Add Note',
    noun: 'Note',
    placeholder: 'Write a rule, note, or update…',
  },
];

function platformSlug(platform: string): string {
  return safeTrim(platform).toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

function storageKey(creatorId: string, platform: string, kind: PlaybookKind): string {
  return `${OFF_PLATFORM_PLAYBOOK_BASE_KEY}_${safeTrim(creatorId)}_${platformSlug(platform)}_${kind}`;
}

export function formatPlaybookStamp(iso: string): string {
  const value = safeTrim(iso);
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
  );
}

function toEntries(raw: unknown, kind: PlaybookKind): PlaybookEntry[] {
  return safeArr(raw, (entry) => {
    const source = safeObj(entry);
    return {
      id: safeTrim(source.id),
      kind: PLAYBOOK_KINDS.includes(safeTrim(source.kind) as PlaybookKind) ? (safeTrim(source.kind) as PlaybookKind) : kind,
      category: safeTrim(source.category),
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

export function loadPlaybookEntries(creatorId: string, platform: string, kind: PlaybookKind): PlaybookEntry[] {
  return toEntries(readKV<unknown>(storageKey(creatorId, platform, kind), null), kind);
}

export function addPlaybookEntry(
  creatorId: string,
  platform: string,
  kind: PlaybookKind,
  category: string,
  customTag: string,
  title: string,
  text: string
): PlaybookEntry | null {
  const body = safeTrim(text);
  const platformName = safeTrim(platform);
  if (!body || !platformName) return null;
  const now = new Date().toISOString();
  const entry: PlaybookEntry = {
    id: `playbook-${newId()}`,
    kind,
    category: safeTrim(category),
    customTag: safeTrim(customTag),
    title: safeTrim(title),
    text: body,
    source: 'agency',
    createdAt: now,
    updatedAt: now,
  };
  const existing = loadPlaybookEntries(creatorId, platformName, kind);
  return writeKV(storageKey(creatorId, platformName, kind), [entry, ...existing]) ? entry : null;
}

export function updatePlaybookEntry(
  creatorId: string,
  platform: string,
  kind: PlaybookKind,
  entryId: string,
  category: string,
  customTag: string,
  title: string,
  text: string
): boolean {
  const body = safeTrim(text);
  const id = safeTrim(entryId);
  if (!body || !id) return false;
  const entries = loadPlaybookEntries(creatorId, platform, kind).map((entry) =>
    entry.id === id
      ? {
          ...entry,
          category: safeTrim(category),
          customTag: safeTrim(customTag),
          title: safeTrim(title),
          text: body,
          updatedAt: new Date().toISOString(),
        }
      : entry
  );
  return writeKV(storageKey(creatorId, platform, kind), entries);
}

export function deletePlaybookEntry(creatorId: string, platform: string, kind: PlaybookKind, entryId: string): boolean {
  const id = safeTrim(entryId);
  if (!id) return false;
  return writeKV(
    storageKey(creatorId, platform, kind),
    loadPlaybookEntries(creatorId, platform, kind).filter((entry) => entry.id !== id)
  );
}

/* One-time migration: legacy generic "briefs" become notes in the playbook
   store so nothing an admin wrote before is lost. */
const LEGACY_BASE_KEY = 'minicookies_offplatform_briefs';

export function migrateLegacyBriefs(creatorId: string, platforms: string[]): void {
  const id = safeTrim(creatorId);
  if (!id) return;
  platforms.forEach((platform) => {
    const platformName = safeTrim(platform);
    if (!platformName) return;
    const legacyKey = `${LEGACY_BASE_KEY}_${id}_${platformSlug(platformName)}`;
    const legacy = toEntries(readKV<unknown>(legacyKey, null), 'notes');
    if (legacy.length === 0) return;
    const existing = loadPlaybookEntries(id, platformName, 'notes');
    const migrated: PlaybookEntry[] = legacy.map((entry) => ({
      ...entry,
      kind: 'notes' as const,
      category: 'Agency Brief',
      customTag: '',
      source: 'agency' as const,
    }));
    const knownTexts = new Set(existing.map((entry) => entry.text));
    const merged = [...migrated.filter((entry) => !knownTexts.has(entry.text)), ...existing];
    if (writeKV(storageKey(id, platformName, 'notes'), merged)) {
      // Only clear the legacy key once the migrated copy is in place.
      writeKV(legacyKey, []);
    }
  });
}

export function onPlaybookChange(handler: () => void): () => void {
  const unsubscribe = subscribe(handler);
  const onStorage = (event: StorageEvent) => {
    if (event.key && event.key.startsWith('minicookies_')) handler();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    unsubscribe();
    window.removeEventListener('storage', onStorage);
  };
}
