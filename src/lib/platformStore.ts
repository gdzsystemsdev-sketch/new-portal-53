/* Unified Optional Platforms store — agency-wide custom platform lists per
   category plus per-model assignments. Persisted via the snapshot store
   (platform_config table + per-creator KV keys). Zero Supabase, zero network. */

import { readKV, readTable, writeKV, writeTable } from '@/lib/snapshotStore';
import { safeObj, safeTrim } from '@/lib/strings';

export type PlatformCategoryKey = 'streaming' | 'off_platform' | 'subscription';

export const PLATFORM_CATEGORIES: PlatformCategoryKey[] = ['streaming', 'off_platform', 'subscription'];

export const FIXED_PLATFORMS: Record<PlatformCategoryKey, string[]> = {
  streaming: ['Stripchat', 'Chaturbate', 'MyFreeCams'],
  off_platform: ['WhatsApp', 'Telegram', 'Snapchat'],
  subscription: ['OnlyFans', 'Fansly'],
};

export interface OptionalPlatformRow {
  category: PlatformCategoryKey;
  slot: number;
  label: string;
  updated_at?: string;
}

const CONFIG_TABLE = 'platform_config';
const ASSIGNMENTS_PREFIX = 'minicookies_model_platforms_';

export function isPlaceholderLabel(label: string): boolean {
  const trimmed = safeTrim(label);
  return trimmed === '' || /^option(al)?\s*\d+$/i.test(trimmed);
}

function normalizeRow(row: Record<string, unknown>): OptionalPlatformRow | null {
  const category = safeTrim(row.category);
  const label = safeTrim(row.label);
  const slot = Number(row.slot);
  if (!PLATFORM_CATEGORIES.includes(category as PlatformCategoryKey)) return null;
  if (!Number.isInteger(slot) || slot < 1) return null;
  if (!label || isPlaceholderLabel(label)) return null;
  return { category: category as PlatformCategoryKey, slot, label, updated_at: safeTrim(row.updated_at) };
}

/* Real-named optional platforms only — blank and "Optional N" placeholder
   rows are hidden everywhere. Legacy Optional 1 / Optional 2 rows with real
   names keep their slot numbers, so nothing is lost on migration. */
export function optionalRows(category?: PlatformCategoryKey): OptionalPlatformRow[] {
  return readTable<unknown>(CONFIG_TABLE)
    .map((row) => normalizeRow(safeObj(row)))
    .filter((row): row is OptionalPlatformRow => row !== null)
    .filter((row) => !category || row.category === category)
    .sort((a, b) => a.slot - b.slot);
}

export function platformNamesForCategory(category: PlatformCategoryKey): string[] {
  return [...new Set([...FIXED_PLATFORMS[category], ...optionalRows(category).map((row) => row.label)])];
}

/* Strict per-model roster: all stock platforms plus only the optional
   platforms assigned to this specific model (never another model's). */
export function platformRosterForModel(creatorId: string, category: PlatformCategoryKey): string[] {
  return [...new Set([...FIXED_PLATFORMS[category], ...loadAssignments(creatorId)[category]])];
}

export function nextOptionalSlot(category: PlatformCategoryKey): number {
  const slots = optionalRows(category).map((row) => row.slot);
  return slots.length > 0 ? Math.max(...slots) + 1 : 1;
}

function rawRows(): Record<string, unknown>[] {
  return readTable<unknown>(CONFIG_TABLE).map((row) => safeObj(row));
}

function matchesSlot(row: Record<string, unknown>, category: PlatformCategoryKey, slot: number): boolean {
  return safeTrim(row.category) === category && Number(row.slot) === slot;
}

export function saveOptionalPlatform(category: PlatformCategoryKey, slot: number, label: string): boolean {
  if (!PLATFORM_CATEGORIES.includes(category) || !Number.isInteger(slot) || slot < 1) return false;
  const trimmed = safeTrim(label);
  const rows = rawRows().filter((row) => !matchesSlot(row, category, slot));
  if (trimmed) rows.push({ category, slot, label: trimmed, updated_at: new Date().toISOString() });
  writeTable(CONFIG_TABLE, rows);
  return true;
}

export function deleteOptionalPlatform(category: PlatformCategoryKey, slot: number): boolean {
  writeTable(CONFIG_TABLE, rawRows().filter((row) => !matchesSlot(row, category, slot)));
  return true;
}

/* ---------- Per-model assignments ---------- */

export interface ModelPlatformAssignments {
  streaming: string[];
  off_platform: string[];
  subscription: string[];
}

function assignmentsKey(creatorId: string): string {
  return ASSIGNMENTS_PREFIX + creatorId;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => safeTrim(item)).filter(Boolean);
}

export function loadAssignments(creatorId: string): ModelPlatformAssignments {
  const raw = readKV<Partial<Record<PlatformCategoryKey, unknown>>>(assignmentsKey(creatorId), {});
  const pick = (category: PlatformCategoryKey): string[] => {
    const known = new Set(optionalRows(category).map((row) => row.label));
    return [...new Set(stringList(raw[category]))].filter((name) => known.has(name));
  };
  return { streaming: pick('streaming'), off_platform: pick('off_platform'), subscription: pick('subscription') };
}

export function assignToModel(creatorId: string, category: PlatformCategoryKey, name: string): boolean {
  const trimmed = safeTrim(name);
  if (!creatorId || !trimmed) return false;
  const current = loadAssignments(creatorId);
  if (current[category].includes(trimmed)) return true;
  current[category].push(trimmed);
  return writeKV(assignmentsKey(creatorId), current);
}

export function unassignFromModel(creatorId: string, category: PlatformCategoryKey, name: string): boolean {
  const trimmed = safeTrim(name);
  if (!creatorId || !trimmed) return false;
  const current = loadAssignments(creatorId);
  current[category] = current[category].filter((entry) => entry !== trimmed);
  return writeKV(assignmentsKey(creatorId), current);
}

export function createAndAssign(creatorId: string, category: PlatformCategoryKey, name: string): boolean {
  const trimmed = safeTrim(name);
  if (!creatorId || !trimmed) return false;
  const exists = optionalRows(category).some((row) => row.label.toLowerCase() === trimmed.toLowerCase());
  if (!exists) saveOptionalPlatform(category, nextOptionalSlot(category), trimmed);
  return assignToModel(creatorId, category, trimmed);
}
