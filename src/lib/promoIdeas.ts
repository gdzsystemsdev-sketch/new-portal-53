/* Agency Feed & Promo Ideas — admin-written promo prompts pushed to a model's
   Feed & Promo Ideas page. Persisted through the shared snapshot store
   (minicookies_snapshot in localStorage, baseline projectSnapshot.json).
   Zero Supabase, zero network. Per-model ideas live under
   minicookies_promo_ideas_<creatorId>. Tags are free-form so Admin can use
   custom category names. */

import { readKV, writeKV } from '@/lib/snapshotStore';
import { safeArr, safeTrim } from '@/lib/strings';
import { newId } from '@/lib/modelSubscriptions';

export const PROMO_IDEAS_BASE_KEY = 'minicookies_promo_ideas';

export const PROMO_IDEA_TAGS = ['Wall Posts', 'Stories & Polls', 'Mass DM Hooks', 'PPV Bundle Themes'] as const;

export type PromoIdeaTag = (typeof PROMO_IDEA_TAGS)[number];

export const PROMO_IDEAS_CUSTOM_TAG = 'custom';

export interface PromoIdeaEntry {
  id: string;
  tag: string;
  customTag: string;
  title: string;
  text: string;
  createdAt: string;
  updatedAt: string;
}

function storageKey(creatorId: string): string {
  return `${PROMO_IDEAS_BASE_KEY}_${safeTrim(creatorId)}`;
}

export function formatPromoStamp(iso: string): string {
  const value = safeTrim(iso);
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
  );
}

function toIdeas(raw: unknown): PromoIdeaEntry[] {
  return safeArr(raw, (entry) => ({
    id: safeTrim(entry.id),
    tag: safeTrim(entry.tag),
    customTag: safeTrim(entry.customTag),
    title: safeTrim(entry.title),
    text: safeTrim(entry.text),
    createdAt: safeTrim(entry.createdAt),
    updatedAt: safeTrim(entry.updatedAt),
  }))
    .filter((idea) => idea.id && idea.text)
    .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
}

export function loadPromoIdeas(creatorId: string): PromoIdeaEntry[] {
  return toIdeas(readKV<unknown>(storageKey(creatorId), null));
}

export function addPromoIdea(creatorId: string, tag: string, customTag: string, title: string, text: string): PromoIdeaEntry | null {
  const body = safeTrim(text);
  if (!body) return null;
  const now = new Date().toISOString();
  const entry: PromoIdeaEntry = {
    id: `promo-${newId()}`,
    tag: safeTrim(tag),
    customTag: safeTrim(customTag),
    title: safeTrim(title),
    text: body,
    createdAt: now,
    updatedAt: now,
  };
  return writeKV(storageKey(creatorId), [entry, ...loadPromoIdeas(creatorId)]) ? entry : null;
}

export function updatePromoIdea(creatorId: string, ideaId: string, tag: string, customTag: string, title: string, text: string): boolean {
  const body = safeTrim(text);
  const id = safeTrim(ideaId);
  if (!body || !id) return false;
  const ideas = loadPromoIdeas(creatorId).map((idea) =>
    idea.id === id
      ? { ...idea, tag: safeTrim(tag), customTag: safeTrim(customTag), title: safeTrim(title), text: body, updatedAt: new Date().toISOString() }
      : idea
  );
  return writeKV(storageKey(creatorId), ideas);
}

export function deletePromoIdea(creatorId: string, ideaId: string): boolean {
  const id = safeTrim(ideaId);
  if (!id) return false;
  return writeKV(storageKey(creatorId), loadPromoIdeas(creatorId).filter((idea) => idea.id !== id));
}
