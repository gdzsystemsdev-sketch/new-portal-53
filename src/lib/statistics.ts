import { supabase, type Creator } from '@/lib/supabase';
import { findModelId } from '@/lib/modelMatch';
import {
  FIXED_PLATFORMS,
  deleteOptionalPlatform as storeDeleteOptionalPlatform,
  optionalRows,
  saveOptionalPlatform as storeSaveOptionalPlatform,
} from '@/lib/platformStore';

export type EntrySource = 'streaming' | 'off_platform' | 'subscription';
export type CategoryKey = EntrySource;

export const CATEGORIES: { key: CategoryKey; title: string }[] = [
  { key: 'streaming', title: 'Streaming Platforms' },
  { key: 'off_platform', title: 'Off-Platforms' },
  { key: 'subscription', title: 'Subscription Pages' },
];

export interface PlatformSlot {
  slot: number;
  label: string;
}

/* Only real-named optional platforms appear here — blank and "Optional N"
   placeholder rows are hidden at the store level. */
export type PlatformConfig = Record<CategoryKey, PlatformSlot[]>;

export const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  streaming: [],
  off_platform: [],
  subscription: [],
};

export { FIXED_PLATFORMS };

export function platformsForCategory(
  category: CategoryKey,
  config: PlatformConfig
): string[] {
  return [...FIXED_PLATFORMS[category], ...config[category].map((slot) => slot.label)];
}

export interface RevenueEntry {
  id: string;
  entry_date: string;
  creator_id: string | null;
  model_name: string;
  source: EntrySource;
  platform: string;
  tokens: number;
  gross_usd: number;
  agency_pct: number;
  source_file: string;
  created_at: string;
}

export interface CsvFile {
  id: string;
  file_name: string;
  content: string;
  created_at: string;
}

export interface NewEntryInput {
  entry_date: string;
  creator_id: string | null;
  model_name: string;
  source: EntrySource;
  platform: string;
  tokens: number;
  gross_usd: number;
  agency_pct: number;
  source_file: string;
}

export async function loadPlatformConfig(): Promise<PlatformConfig> {
  const next: PlatformConfig = { streaming: [], off_platform: [], subscription: [] };
  for (const row of optionalRows()) {
    next[row.category].push({ slot: row.slot, label: row.label });
  }
  return next;
}

export async function saveOptionalPlatform(
  category: CategoryKey,
  slot: number,
  label: string
): Promise<boolean> {
  return storeSaveOptionalPlatform(category, slot, label);
}

export async function deleteOptionalPlatform(
  category: CategoryKey,
  slot: number
): Promise<boolean> {
  return storeDeleteOptionalPlatform(category, slot);
}

export async function loadEntries(): Promise<{ entries: RevenueEntry[]; error: boolean }> {
  const { data, error } = await supabase
    .from('revenue_entries')
    .select('*')
    .order('entry_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error || !data) return { entries: [], error: true };
  return { entries: data as RevenueEntry[], error: false };
}

export async function insertEntry(input: NewEntryInput): Promise<RevenueEntry | null> {
  const { data, error } = await supabase
    .from('revenue_entries')
    .insert(input)
    .select()
    .single();
  if (error || !data) return null;
  return data as RevenueEntry;
}

export async function deleteEntry(id: string): Promise<boolean> {
  const { error } = await supabase.from('revenue_entries').delete().eq('id', id);
  return !error;
}

export async function insertCsvFile(fileName: string, content: string): Promise<CsvFile | null> {
  const { data, error } = await supabase
    .from('csv_files')
    .insert({ file_name: fileName, content })
    .select()
    .single();
  if (error || !data) return null;
  return data as CsvFile;
}

export async function loadCsvFiles(): Promise<CsvFile[]> {
  const { data, error } = await supabase
    .from('csv_files')
    .select('*')
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return data as CsvFile[];
}

export function downloadCsvFile(file: CsvFile) {
  const blob = new Blob([file.content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.file_name;
  a.click();
  URL.revokeObjectURL(url);
}

export function modelDisplayName(entry: RevenueEntry, creators: Creator[]): string {
  if (entry.creator_id) {
    const match = creators.find((c) => c.id === entry.creator_id);
    if (match) return match.display_name;
  }
  return entry.model_name || 'Unknown Model';
}

export function creatorIdForName(name: string, creators: Creator[]): string | null {
  return findModelId({ name }, creators);
}

export interface CsvRowDraft {
  entry_date: string;
  model_name: string;
  source: EntrySource;
  platform: string;
  tokens: number;
  gross_usd: number;
  agency_pct: number;
}

const FIELD_ALIASES: Record<keyof Omit<CsvRowDraft, 'agency_pct'>, string[]> = {
  entry_date: ['date', 'entry_date', 'day'],
  model_name: ['model', 'model_name', 'creator', 'name', 'model display name'],
  source: ['source', 'category', 'type'],
  platform: ['platform', 'site', 'website'],
  tokens: ['tokens', 'tokens (streaming)', 'token count', 'tokens streaming'],
  gross_usd: [
    'gross',
    'gross_usd',
    'gross revenue',
    'revenue',
    'amount',
    'total gross (usd)',
    'total gross',
    'usd',
    'usd earned',
  ],
};

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/\s+/g, ' ');
}

function mapHeaders(headers: string[]): Partial<Record<keyof Omit<CsvRowDraft, 'agency_pct'>, number>> {
  const map: Partial<Record<keyof Omit<CsvRowDraft, 'agency_pct'>, number>> = {};
  headers.forEach((rawHeader, index) => {
    const header = normalizeHeader(rawHeader);
    (Object.keys(FIELD_ALIASES) as (keyof typeof FIELD_ALIASES)[]).forEach((field) => {
      if (map[field] === undefined && FIELD_ALIASES[field].includes(header)) {
        map[field] = index;
      }
    });
  });
  return map;
}

function parseNumber(value: string): number {
  const cleaned = value.replace(/[$,\s]/g, '');
  if (!cleaned) return 0;
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseDateValue(value: string, lastDot: number): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const mmDdYyyy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (mmDdYyyy) {
    return `${mmDdYyyy[3]}-${mmDdYyyy[1].padStart(2, '0')}-${mmDdYyyy[2].padStart(2, '0')}`;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    if (parsed.getTime() > lastDot) return null;
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

function inferSourceFromPlatform(platform: string): EntrySource {
  const lower = platform.toLowerCase();
  if (FIXED_PLATFORMS.streaming.some((p) => p.toLowerCase() === lower)) return 'streaming';
  if (FIXED_PLATFORMS.off_platform.some((p) => p.toLowerCase() === lower)) return 'off_platform';
  if (FIXED_PLATFORMS.subscription.some((p) => p.toLowerCase() === lower)) return 'subscription';
  return 'streaming';
}

export interface ParsedCsvResult {
  rows: CsvRowDraft[];
  error: string | null;
}

export function parseCsv(
  content: string,
  creators: Creator[],
  config: PlatformConfig
): ParsedCsvResult {
  const lines = content.split(/\r?\n/).filter((line) => line.trim() !== '');
  if (lines.length < 2) {
    return { rows: [], error: 'The file needs a header row and at least one data row.' };
  }
  const headers = lines[0].split(',').map(normalizeHeader);
  const map = mapHeaders(lines[0].split(','));
  if (map.gross_usd === undefined) {
    return { rows: [], error: 'No gross revenue column found (expected a "Gross" or "Revenue" column).' };
  }
  const lastDot = 1287490560000;
  const rows: CsvRowDraft[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(',').map((cell) => cell.trim());
    const pick = (field: keyof Omit<CsvRowDraft, 'agency_pct'>): string => {
      const index = map[field];
      return index === undefined ? '' : cells[index] ?? '';
    };
    const dateValue = parseDateValue(pick('entry_date'), lastDot);
    if (!dateValue) continue;
    const rawPlatform = pick('platform');
    const rawSource = pick('source').toLowerCase();
    let source: EntrySource | null = null;
    if (rawSource.includes('off')) source = 'off_platform';
    else if (rawSource.includes('sub')) source = 'subscription';
    else if (rawSource.includes('stream')) source = 'streaming';
    if (!source) source = inferSourceFromPlatform(rawPlatform);
    const platformLabel = rawPlatform || 'Unspecified';
    const knownPlatform = platformsForCategory(source, config).find(
      (p) => p.toLowerCase() === platformLabel.toLowerCase()
    );
    const finalPlatform = knownPlatform ?? platformLabel;
    const rawModel = pick('model_name') || 'Unknown Model';
    const matchedCreatorId = creatorIdForName(rawModel, creators);
    const matchedCreator = matchedCreatorId
      ? creators.find((c) => c.id === matchedCreatorId)
      : undefined;
    rows.push({
      entry_date: dateValue,
      model_name: matchedCreator ? matchedCreator.display_name : rawModel,
      source,
      platform: finalPlatform,
      tokens: map.tokens === undefined ? 0 : parseNumber(pick('tokens')),
      gross_usd: parseNumber(pick('gross_usd')),
      agency_pct: 50,
    });
  }
  if (rows.length === 0) {
    return { rows: [], error: 'No valid rows found. Check that each row has a date and a gross amount.' };
  }
  return { rows, error: null };
}

export const SOURCE_DOT_CLASS: Record<EntrySource, string> = {
  streaming: 'bg-[#FF1493]',
  off_platform: 'bg-sky-400',
  subscription: 'bg-emerald-400',
};

export const SOURCE_TITLE: Record<EntrySource, string> = {
  streaming: 'Streaming',
  off_platform: 'Off-Platform',
  subscription: 'Subscription',
};
