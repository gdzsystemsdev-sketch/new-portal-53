/* Agency Stream Ideas — admin-written ideas pushed to a model's Stream Ideas
   page. Persisted through the shared snapshot store (minicookies_snapshot in
   localStorage, baseline projectSnapshot.json). Zero Supabase, zero network.
   Per-model ideas live under minicookies_stream_ideas_<creatorId>_<category>. */

import { readKV, writeKV } from '@/lib/snapshotStore';
import { safeArr, safeObj, safeTrim } from '@/lib/strings';
import { IDEA_CATEGORIES, newId, type IdeaCategory, type StreamIdea } from '@/lib/modelStreaming';

export const STREAM_IDEAS_BASE_KEY = 'minicookies_stream_ideas';

function storageKey(creatorId: string, category: IdeaCategory): string {
  return `${STREAM_IDEAS_BASE_KEY}_${safeTrim(creatorId)}_${category}`;
}

export function formatIdeaStamp(iso: string): string {
  const value = safeTrim(iso);
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
  );
}

function normalizeCategory(value: unknown): IdeaCategory {
  const raw = safeTrim(value);
  const found = IDEA_CATEGORIES.find((cat) => cat.key === raw);
  return found ? found.key : 'themes';
}

function toIdeas(raw: unknown, category: IdeaCategory): StreamIdea[] {
  return safeArr(raw, (entry) => ({
    id: safeTrim(entry.id),
    category,
    title: safeTrim(entry.title),
    details: safeTrim(entry.details),
    source: 'agency' as const,
    createdAt: safeTrim(entry.createdAt),
    updatedAt: safeTrim(entry.updatedAt),
  }))
    .filter((idea) => idea.id && idea.details)
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

export function loadAgencyIdeas(creatorId: string, category: IdeaCategory): StreamIdea[] {
  return toIdeas(readKV<unknown>(storageKey(creatorId, category), null), category);
}

export function loadAllAgencyIdeas(creatorId: string): Record<IdeaCategory, StreamIdea[]> {
  const result = {} as Record<IdeaCategory, StreamIdea[]>;
  for (const cat of IDEA_CATEGORIES) {
    result[cat.key] = loadAgencyIdeas(creatorId, cat.key);
  }
  return result;
}

export function addAgencyIdea(creatorId: string, category: IdeaCategory, title: string, details: string): StreamIdea | null {
  const body = safeTrim(details);
  if (!body) return null;
  const now = new Date().toISOString();
  const idea: StreamIdea = {
    id: `agency-${newId()}`,
    category,
    title: safeTrim(title),
    details: body,
    source: 'agency',
    createdAt: now,
    updatedAt: now,
  };
  return writeKV(storageKey(creatorId, category), [idea, ...loadAgencyIdeas(creatorId, category)]) ? idea : null;
}

export function updateAgencyIdea(
  creatorId: string,
  category: IdeaCategory,
  ideaId: string,
  title: string,
  details: string
): boolean {
  const body = safeTrim(details);
  const id = safeTrim(ideaId);
  if (!body || !id) return false;
  const ideas = loadAgencyIdeas(creatorId, category).map((idea) =>
    idea.id === id ? { ...idea, title: safeTrim(title), details: body, updatedAt: new Date().toISOString() } : idea
  );
  return writeKV(storageKey(creatorId, category), ideas);
}

export function deleteAgencyIdea(creatorId: string, category: IdeaCategory, ideaId: string): boolean {
  const id = safeTrim(ideaId);
  if (!id) return false;
  return writeKV(
    storageKey(creatorId, category),
    loadAgencyIdeas(creatorId, category).filter((idea) => idea.id !== id)
  );
}

export function isAgencyIdeaRecord(raw: unknown): boolean {
  return safeTrim(safeObj(raw).source) === 'agency';
}
