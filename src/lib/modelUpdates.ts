/* Updates & Briefings — admin-written notes shown read-only in the model
   portal. Persisted through the shared snapshot store (minicookies_snapshot
   in localStorage, baseline projectSnapshot.json). Zero Supabase, zero
   network. Per-model notes live under minicookies_updates_<creatorId>_<section>;
   portal-wide notes under minicookies_updates_portal. */

import { readKV, writeKV } from '@/lib/snapshotStore';
import { safeArr, safeObj, safeTrim } from '@/lib/strings';

export const UPDATE_SECTIONS = [
  'Streaming Platforms',
  'Off-Platforms',
  'Subscription Platforms',
  'Mini Cookies Portal',
  'Personal',
] as const;

export type UpdateSection = (typeof UPDATE_SECTIONS)[number];

export interface UpdateNote {
  id: string;
  section: UpdateSection;
  tag: string;
  text: string;
  createdAt: string;
  updatedAt: string;
}

const BASE_KEY = 'minicookies_updates';

function storageKey(creatorId: string): string {
  const id = safeTrim(creatorId);
  return id ? `${BASE_KEY}_${id}` : BASE_KEY;
}

function rawToNotes(raw: unknown, section: UpdateSection): UpdateNote[] {
  return safeArr(raw, (entry) => {
    const now = new Date().toISOString();
    return {
      id: safeTrim(entry.id) || `note-${Math.random().toString(36).slice(2)}`,
      section,
      tag: safeTrim(entry.tag),
      text: safeTrim(entry.text),
      createdAt: safeTrim(entry.createdAt) || now,
      updatedAt: safeTrim(entry.updatedAt) || safeTrim(entry.createdAt) || now,
    };
  }).filter((note) => note.text);
}

export function loadNotes(creatorId: string, section: UpdateSection): UpdateNote[] {
  const raw = readKV<unknown>(storageKey(creatorId), null);
  const stored = safeObj(raw);
  return rawToNotes(stored[section], section).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function loadAllSections(creatorId: string): Record<UpdateSection, UpdateNote[]> {
  const raw = safeObj(readKV<unknown>(storageKey(creatorId), null));
  const result = {} as Record<UpdateSection, UpdateNote[]>;
  for (const section of UPDATE_SECTIONS) {
    result[section] = rawToNotes(raw[section], section).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  return result;
}

function saveSection(creatorId: string, section: UpdateSection, notes: UpdateNote[]): boolean {
  const key = storageKey(creatorId);
  const stored = safeObj(readKV<unknown>(key, null));
  stored[section] = notes.map(({ id, section: s, tag, text, createdAt, updatedAt }) => ({ id, section: s, tag, text, createdAt, updatedAt }));
  return writeKV(key, stored);
}

export function addNote(creatorId: string, section: UpdateSection, tag: string, text: string): UpdateNote | null {
  const body = safeTrim(text);
  if (!body) return null;
  const note: UpdateNote = {
    id: `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
    section,
    tag: safeTrim(tag),
    text: body,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  return saveSection(creatorId, section, [note, ...loadNotes(creatorId, section)]) ? note : null;
}

export function updateNote(creatorId: string, section: UpdateSection, noteId: string, tag: string, text: string): boolean {
  const body = safeTrim(text);
  const id = safeTrim(noteId);
  if (!body || !id) return false;
  const notes = loadNotes(creatorId, section).map((note) =>
    note.id === id ? { ...note, tag: safeTrim(tag), text: body, updatedAt: new Date().toISOString() } : note
  );
  return saveSection(creatorId, section, notes);
}

export function deleteNote(creatorId: string, section: UpdateSection, noteId: string): boolean {
  const id = safeTrim(noteId);
  if (!id) return false;
  return saveSection(creatorId, section, loadNotes(creatorId, section).filter((note) => note.id !== id));
}

export function formatNoteTimestamp(iso: string): string {
  const value = safeTrim(iso);
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
