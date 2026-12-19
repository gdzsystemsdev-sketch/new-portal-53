/* Admin-authored Off-Platform briefs — agency-written guidance pushed to a
   model's assigned off-platform apps. Persisted through the shared snapshot
   store (minicookies_snapshot in localStorage, baseline projectSnapshot.json).
   Zero Supabase, zero network. Scoped strictly by (creatorId, platform). */

import { readKV, writeKV, subscribe } from '@/lib/snapshotStore';
import { safeArr, safeObj, safeTrim } from '@/lib/strings';
import { newId } from '@/lib/modelOffPlatform';
import { platformRosterForModel } from '@/lib/platformStore';

export const OFF_PLATFORM_BRIEFS_BASE_KEY = 'minicookies_offplatform_briefs';

export interface OffPlatformBrief {
  id: string;
  platform: string;
  title: string;
  text: string;
  source: 'agency';
  createdAt: string;
  updatedAt: string;
}

function platformSlug(platform: string): string {
  return safeTrim(platform).toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

function storageKey(creatorId: string, platform: string): string {
  return `${OFF_PLATFORM_BRIEFS_BASE_KEY}_${safeTrim(creatorId)}_${platformSlug(platform)}`;
}

export function formatBriefStamp(iso: string): string {
  const value = safeTrim(iso);
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
  );
}

function toBriefs(raw: unknown): OffPlatformBrief[] {
  return safeArr(raw, (entry) => {
    const source = safeObj(entry);
    return {
      id: safeTrim(source.id),
      platform: safeTrim(source.platform),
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

export function loadBriefs(creatorId: string, platform: string): OffPlatformBrief[] {
  return toBriefs(readKV<unknown>(storageKey(creatorId, platform), null));
}

export function loadAllBriefs(creatorId: string): OffPlatformBrief[] {
  return platformRosterForModel(creatorId, 'off_platform').flatMap((platform) => loadBriefs(creatorId, platform));
}

export function addBrief(creatorId: string, platform: string, title: string, text: string): OffPlatformBrief | null {
  const body = safeTrim(text);
  const platformName = safeTrim(platform);
  if (!body || !platformName) return null;
  const now = new Date().toISOString();
  const entry: OffPlatformBrief = {
    id: `brief-${newId()}`,
    platform: platformName,
    title: safeTrim(title),
    text: body,
    source: 'agency',
    createdAt: now,
    updatedAt: now,
  };
  const existing = loadBriefs(creatorId, platformName);
  return writeKV(storageKey(creatorId, platformName), [entry, ...existing]) ? entry : null;
}

export function updateBrief(creatorId: string, platform: string, entryId: string, title: string, text: string): boolean {
  const body = safeTrim(text);
  const id = safeTrim(entryId);
  if (!body || !id) return false;
  const entries = loadBriefs(creatorId, platform).map((entry) =>
    entry.id === id ? { ...entry, title: safeTrim(title), text: body, updatedAt: new Date().toISOString() } : entry
  );
  return writeKV(storageKey(creatorId, platform), entries);
}

export function deleteBrief(creatorId: string, platform: string, entryId: string): boolean {
  const id = safeTrim(entryId);
  if (!id) return false;
  return writeKV(
    storageKey(creatorId, platform),
    loadBriefs(creatorId, platform).filter((entry) => entry.id !== id)
  );
}

export function onSnapshotChange(handler: () => void): () => void {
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
