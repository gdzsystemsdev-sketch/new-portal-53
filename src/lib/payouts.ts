import { supabase, type Creator } from '@/lib/supabase';
import { parseProofAttachment, type ProofAttachment } from '@/lib/proofScreenshot';
import {
  FIXED_PLATFORMS,
  type CategoryKey,
  type PlatformConfig,
} from '@/lib/statistics';
import { platformRosterForModel } from '@/lib/platformStore';
import { safeTrim } from '@/lib/strings';
import { findModel } from '@/lib/modelMatch';

/* ---- 5-stage lifecycle ---- */

export const PAYOUT_STAGES = [
  'unrequested',
  'funds_processing',
  'ready_for_request',
  'payout_requested',
  'payment_issued',
] as const;

export type PayoutStage = (typeof PAYOUT_STAGES)[number];

export const STAGE_LABELS: Record<PayoutStage, string> = {
  unrequested: 'Unrequested',
  funds_processing: 'Funds Processing',
  ready_for_request: 'Ready for Request',
  payout_requested: 'Payout Requested',
  payment_issued: 'Payment Issued',
};

/* Back-compat alias for existing consumers (adminModelData, tracker). */
export const PAYOUT_STATUSES = PAYOUT_STAGES;

/* Legacy 4-stage labels found in old rows map to the closest new stage. */
function stageFromLegacy(status: unknown): PayoutStage {
  const value = safeTrim(status).toLowerCase();
  if (value.includes('issued')) return 'payment_issued';
  if (value.includes('requested')) return 'payout_requested';
  if (value.includes('ready')) return 'ready_for_request';
  if (value.includes('processing')) return 'funds_processing';
  return 'unrequested';
}

/* ---- dd/mm/yyyy date helpers ---- */

export function isoToDdMmYyyy(iso: string | null | undefined): string {
  const value = safeTrim(iso);
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return '';
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function ddMmYyyyToIso(value: string | null | undefined): string {
  const trimmed = safeTrim(value);
  const match = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return '';
  return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
}

export function todayDdMmYyyy(): string {
  return isoToDdMmYyyy(new Date().toISOString().slice(0, 10));
}

/* A batch has a locked period only when both dates were explicitly saved
   by an admin — never guessed from entry dates. */
export function hasPeriod(row: Pick<LedgerRow, 'periodFrom' | 'periodTo'>): boolean {
  return Boolean(safeTrim(row.periodFrom) && safeTrim(row.periodTo));
}

/* Pure dd/mm/yyyy string comparison (via ISO) — zero timezone shifting. */
export function entryInPeriod(entryDateIso: string, periodFrom: string, periodTo: string): boolean {
  const iso = safeTrim(entryDateIso);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const fromIso = ddMmYyyyToIso(periodFrom);
  const toIso = ddMmYyyyToIso(periodTo);
  if (!fromIso || !toIso) return false;
  return iso >= fromIso && iso <= toIso;
}

/* ---- Payout batch schema ---- */

export interface Payout {
  id: string;
  creator_id: string;
  platform: string;
  periodFrom: string; // dd/mm/yyyy
  periodTo: string; // dd/mm/yyyy
  grossAmount: number;
  modelSplitPct: number;
  netAmount: number;
  stage: PayoutStage;
  requestedAt: string; // dd/mm/yyyy
  issuedAt: string; // dd/mm/yyyy
  receiptId: string;
  proofPaymentScreenshot: ProofAttachment | null;
  proofTransactionScreenshot: ProofAttachment | null;
  archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface PaymentConfig {
  creator_id: string;
  method: PayoutMethod;
  account_details: string;
  verified: boolean;
  routing_streaming: string;
  routing_off_platform: string;
  routing_subscription: string;
  updated_at: string;
}

export const PAYOUT_METHODS = ['Bank Wire / ACH', 'USDT', 'BTC', 'Paxum', 'Revolut', 'Revolut / Wise'] as const;
export type PayoutMethod = (typeof PAYOUT_METHODS)[number];

function normalizePayout(row: Record<string, unknown>): Payout {
  const stageRaw = safeTrim(row.stage);
  const stage = (PAYOUT_STAGES as readonly string[]).includes(stageRaw)
    ? (stageRaw as PayoutStage)
    : stageFromLegacy(safeTrim(row.status));
  const periodFrom = safeTrim(row.periodFrom);
  const periodTo = safeTrim(row.periodTo);
  return {
    id: safeTrim(row.id),
    creator_id: safeTrim(row.creator_id),
    platform: safeTrim(row.platform),
    periodFrom,
    periodTo: periodTo || periodFrom,
    grossAmount: Number(row.grossAmount) || 0,
    modelSplitPct: Number(row.modelSplitPct) || 0,
    netAmount: Number(row.netAmount) || Number(row.amount_usd) || 0,
    stage,
    requestedAt: safeTrim(row.requestedAt),
    issuedAt: safeTrim(row.issuedAt) || isoToDdMmYyyy(safeTrim(row.paid_at)),
    receiptId: safeTrim(row.receiptId) || safeTrim(row.proof_ref),
    proofPaymentScreenshot: parseProofAttachment(row.proofPaymentScreenshot),
    proofTransactionScreenshot: parseProofAttachment(row.proofTransactionScreenshot),
    archived: row.archived === true,
    created_at: safeTrim(row.created_at),
    updated_at: safeTrim(row.updated_at),
  };
}

export async function loadPayouts(): Promise<Payout[]> {
  const { data, error } = await supabase.from('payouts').select('*');
  if (error || !data) return [];
  return data.map(normalizePayout);
}

function nowIso(): string {
  return new Date().toISOString();
}

/* Writes a full batch row onto the ACTIVE batch for that model + platform
   (archived history rows are never touched). Creates the active row when the
   pair has none yet, so a platform card holds one active cycle plus any
   number of archived cycles. Stage transitions still go through the
   dedicated helpers below so timestamps stay consistent. */
export async function upsertPayout(
  input: Pick<Payout, 'creator_id' | 'platform'> & Partial<Omit<Payout, 'creator_id' | 'platform'>>
): Promise<Payout | null> {
  const rows = await loadPayouts();
  const active =
    rows.find((p) => p.creator_id === input.creator_id && p.platform === input.platform && !p.archived) ??
    null;
  if (active) {
    const { data, error } = await supabase
      .from('payouts')
      .update(input as unknown as Record<string, unknown>)
      .eq('id', active.id)
      .select()
      .single();
    if (error || !data) return null;
    return normalizePayout(data as Record<string, unknown>);
  }
  const payload = {
    periodFrom: '',
    periodTo: '',
    grossAmount: 0,
    modelSplitPct: 0,
    netAmount: 0,
    stage: 'unrequested' as PayoutStage,
    requestedAt: '',
    issuedAt: '',
    receiptId: '',
    proofPaymentScreenshot: null,
    proofTransactionScreenshot: null,
    archived: false,
    ...input,
  };
  const { data, error } = await supabase
    .from('payouts')
    .insert(payload as unknown as Record<string, unknown>)
    .select()
    .single();
  if (error || !data) return null;
  return normalizePayout(data as Record<string, unknown>);
}

export async function setPayoutStage(
  creatorId: string,
  platform: string,
  stage: PayoutStage,
  extras: Partial<Payout> = {}
): Promise<Payout | null> {
  const patch: Partial<Payout> = { stage, ...extras };
  if (stage === 'payout_requested' && !extras.requestedAt) patch.requestedAt = todayDdMmYyyy();
  if (stage === 'unrequested') {
    patch.requestedAt = '';
    patch.issuedAt = '';
    patch.receiptId = '';
  }
  return upsertPayout({ creator_id: creatorId, platform, ...patch });
}

/* Model-side action: unlock happens at ready_for_request. */
export async function requestPayout(creatorId: string, platform: string): Promise<Payout | null> {
  return setPayoutStage(creatorId, platform, 'payout_requested');
}

/* Copies the active batch into the archived history list, then resets the
   active row to a fresh cycle so its platform card stays on screen ready for
   the next payout. Archived copies keep their own id and stored totals. */
async function archiveActiveBatch(active: Payout, overrides: Partial<Payout>): Promise<Payout | null> {
  const copy = {
    creator_id: active.creator_id,
    platform: active.platform,
    periodFrom: active.periodFrom,
    periodTo: active.periodTo,
    grossAmount: active.grossAmount,
    modelSplitPct: active.modelSplitPct,
    netAmount: active.netAmount,
    stage: active.stage,
    requestedAt: active.requestedAt,
    issuedAt: active.issuedAt,
    receiptId: active.receiptId,
    proofPaymentScreenshot: active.proofPaymentScreenshot,
    proofTransactionScreenshot: active.proofTransactionScreenshot,
    archived: true,
    ...overrides,
  };
  const { error: copyError } = await supabase
    .from('payouts')
    .insert(copy as unknown as Record<string, unknown>);
  if (copyError) return null;
  const { data, error } = await supabase
    .from('payouts')
    .update({
      stage: 'unrequested',
      periodFrom: '',
      periodTo: '',
      grossAmount: 0,
      netAmount: 0,
      requestedAt: '',
      issuedAt: '',
      receiptId: '',
      proofPaymentScreenshot: null,
      proofTransactionScreenshot: null,
      archived: false,
    })
    .eq('id', active.id)
    .select()
    .single();
  if (error || !data) return null;
  return normalizePayout(data as Record<string, unknown>);
}

/* Admin action from the Issue Payment modal: archives the completed batch
   (stage payment_issued + receipt + issued date + proof screenshots) and
   opens a fresh unrequested cycle on the same platform card. */
export async function issuePayout(
  creatorId: string,
  platform: string,
  receiptId: string,
  issuedAt: string,
  proofPaymentScreenshot: ProofAttachment | null = null,
  proofTransactionScreenshot: ProofAttachment | null = null
): Promise<Payout | null> {
  const rows = await loadPayouts();
  const active =
    rows.find((p) => p.creator_id === creatorId && p.platform === platform && !p.archived) ?? null;
  if (!active) return null;
  return archiveActiveBatch(active, {
    stage: 'payment_issued',
    requestedAt: active.requestedAt || todayDdMmYyyy(),
    issuedAt: safeTrim(issuedAt) || todayDdMmYyyy(),
    receiptId: safeTrim(receiptId),
    proofPaymentScreenshot,
    proofTransactionScreenshot,
  });
}

/* Admin action: closes the active batch into history and opens a fresh
   cycle. Un-archiving is a no-op (history rows are permanent). */
export async function archivePayout(
  creatorId: string,
  platform: string,
  archived: boolean
): Promise<Payout | null> {
  if (!archived) return null;
  const rows = await loadPayouts();
  const active =
    rows.find((p) => p.creator_id === creatorId && p.platform === platform && !p.archived) ?? null;
  if (!active) return null;
  return archiveActiveBatch(active, {});
}

/* Admin action from the calendar picker: locks the exact From – To range.
   Totals for the batch are then summed strictly from entries inside it. */
export async function savePayoutPeriod(
  creatorId: string,
  platform: string,
  periodFrom: string,
  periodTo: string
): Promise<Payout | null> {
  const from = safeTrim(periodFrom);
  const to = safeTrim(periodTo);
  if (!ddMmYyyyToIso(from) || !ddMmYyyyToIso(to)) return null;
  if (ddMmYyyyToIso(to) < ddMmYyyyToIso(from)) return null;
  return upsertPayout({ creator_id: creatorId, platform, periodFrom: from, periodTo: to });
}

/* ---- Payment configs + shared payout method ---- */

export async function loadPaymentConfigs(): Promise<PaymentConfig[]> {
  const { data, error } = await supabase.from('payment_configs').select('*');
  if (error || !data) return [];
  return data as PaymentConfig[];
}

export async function upsertPaymentConfig(
  input: Pick<PaymentConfig, 'creator_id'> & Partial<Omit<PaymentConfig, 'creator_id' | 'updated_at'>>
): Promise<PaymentConfig | null> {
  const { data, error } = await supabase
    .from('payment_configs')
    .upsert({ ...input, updated_at: nowIso() }, { onConflict: 'creator_id' })
    .select()
    .single();
  if (error || !data) return null;
  return data as PaymentConfig;
}

/* ---- Platform catalog (unchanged behavior) ---- */

export function isPlaceholderPlatform(label: string): boolean {
  const trimmed = safeTrim(label);
  return trimmed === '' || /^option(al)?\s*\d+$/i.test(trimmed);
}

export function platformCatalog(config: PlatformConfig): { platform: string; category: CategoryKey }[] {
  return (Object.keys(FIXED_PLATFORMS) as CategoryKey[])
    .flatMap((category) => [
      ...FIXED_PLATFORMS[category].map((platform) => ({ platform, category })),
      ...config[category].map((slot) => ({ platform: slot.label, category })),
    ])
    .filter((entry) => !isPlaceholderPlatform(entry.platform));
}

export function scopedPlatformCatalog(
  config: PlatformConfig,
  creators: Creator[],
  entries: EntryLike[],
  modelKey: string
): { platform: string; category: CategoryKey }[] {
  const catalog = platformCatalog(config);
  const entryPlatforms = new Set(
    entries
      .filter((entry) => modelKey === 'all' || entry.creator_id === modelKey)
      .map((entry) => safeTrim(entry.platform))
      .filter((platform) => !isPlaceholderPlatform(platform))
  );
  const roster = new Set<string>();
  const rosterCreators = modelKey === 'all' ? creators : creators.filter((c) => c.id === modelKey);
  for (const creator of rosterCreators) {
    for (const entry of catalog) {
      if (platformRosterForModel(creator.id, entry.category).includes(entry.platform)) {
        roster.add(entry.platform);
      }
    }
  }
  return catalog.filter((entry) => roster.has(entry.platform) || entryPlatforms.has(entry.platform));
}

export function categoryOf(platform: string, config: PlatformConfig): CategoryKey {
  const found = platformCatalog(config).find((p) => p.platform === platform);
  return found ? found.category : 'streaming';
}

/* ---- Ledger: one row per creator + platform batch ---- */

export interface EntryLike {
  creator_id: string | null;
  model_name: string;
  platform: string;
  gross_usd: number | string;
  agency_pct: number | string;
  entry_date?: string; // ISO yyyy-mm-dd
}

export interface PayoutScope {
  creators: Creator[];
  entries: EntryLike[];
  payouts: Payout[];
  modelKey: string;
  platforms: string[];
  config: PlatformConfig;
  /* Admin breakdown only: also emit a zeroed active slot for every enabled
     model + roster platform with no entries yet, so cards never disappear. */
  includeEmptySlots?: boolean;
}

export interface LedgerRow {
  creatorId: string | null;
  creator: Creator | null;
  platform: string;
  category: CategoryKey;
  periodFrom: string; // dd/mm/yyyy
  periodTo: string; // dd/mm/yyyy
  gross: number;
  modelSplitPct: number;
  net: number;
  stage: PayoutStage;
  requestedAt: string;
  issuedAt: string;
  receiptId: string;
  proofPaymentScreenshot: ProofAttachment | null;
  proofTransactionScreenshot: ProofAttachment | null;
  archived: boolean;
  payoutId: string | null;
}

export function periodBadge(row: Pick<LedgerRow, 'periodFrom' | 'periodTo'>): string {
  if (!row.periodFrom && !row.periodTo) return '';
  if (row.periodFrom === row.periodTo) return row.periodFrom;
  return `${row.periodFrom || '—'} – ${row.periodTo || '—'}`;
}

export function buildLedger(scope: PayoutScope): LedgerRow[] {
  const { creators, entries, payouts, modelKey, platforms, config, includeEmptySlots } = scope;
  const catalog = new Map(platformCatalog(config).map((p) => [p.platform, p.category]));

  interface BatchEntry {
    gross: number;
    split: number;
    date: string;
  }
  interface Batch {
    creatorId: string;
    entries: BatchEntry[];
  }
  const batches = new Map<string, Batch>();

  for (const entry of entries) {
    const creator =
      findModel({ id: entry.creator_id ?? undefined, name: entry.model_name }, creators) ?? null;
    if (!creator) continue;
    if (modelKey !== 'all' && creator.id !== modelKey) continue;
    const platform = safeTrim(entry.platform);
    if (isPlaceholderPlatform(platform)) continue;
    if (platforms.length > 0 && !platforms.includes(platform)) continue;
    const key = creator.id + '\u0000' + platform;
    const current = batches.get(key) ?? { creatorId: creator.id, entries: [] };
    current.entries.push({
      gross: Number(entry.gross_usd) || 0,
      split: Number(entry.agency_pct) || 0,
      date: safeTrim(entry.entry_date),
    });
    batches.set(key, current);
  }

  if (includeEmptySlots) {
    for (const creator of creators) {
      if (modelKey !== 'all' && creator.id !== modelKey) continue;
      for (const [slotPlatform, slotCategory] of catalog) {
        if (!platformRosterForModel(creator.id, slotCategory).includes(slotPlatform)) continue;
        const key = creator.id + '\u0000' + slotPlatform;
        if (batches.has(key)) continue;
        batches.set(key, { creatorId: creator.id, entries: [] });
      }
    }
  }

  const rows: LedgerRow[] = [];
  for (const [key, batch] of batches) {
    const platform = key.split('\u0000')[1] ?? '';
    const creator = creators.find((c) => c.id === batch.creatorId) ?? null;
    const payout =
      payouts.find(
        (p) => p.creator_id === batch.creatorId && p.platform === platform && !p.archived
      ) ?? null;
    /* Periods are 100% manual: only an admin-saved From – To range counts.
       Nothing is ever derived from earliest/latest entry or CSV dates. */
    const periodFrom = payout?.periodFrom ?? '';
    const periodTo = payout?.periodTo ?? '';
    const locked = hasPeriod({ periodFrom, periodTo });
    const inRange = locked
      ? batch.entries.filter((e) => entryInPeriod(e.date, periodFrom, periodTo))
      : [];
    const gross = inRange.reduce((sum, e) => sum + e.gross, 0);
    const splitPct = inRange.length > 0 ? inRange.reduce((sum, e) => sum + e.split, 0) / inRange.length : 0;
    const net = locked ? gross * (1 - splitPct / 100) : 0;
    rows.push({
      creatorId: batch.creatorId,
      creator,
      platform,
      category: catalog.get(platform) ?? 'streaming',
      periodFrom: locked ? periodFrom : '',
      periodTo: locked ? periodTo : '',
      gross,
      modelSplitPct: splitPct,
      net,
      stage: payout?.stage ?? 'unrequested',
      requestedAt: payout?.requestedAt ?? '',
      issuedAt: payout?.issuedAt ?? '',
      receiptId: payout?.receiptId ?? '',
      proofPaymentScreenshot: payout?.proofPaymentScreenshot ?? null,
      proofTransactionScreenshot: payout?.proofTransactionScreenshot ?? null,
      archived: false,
      payoutId: payout?.id ?? null,
    });
  }
  /* Archived batches are permanent history: emit one row per archived payout
     record using its stored totals, even if its entries were later removed. */
  for (const payout of payouts) {
    if (!payout.archived) continue;
    if (modelKey !== 'all' && payout.creator_id !== modelKey) continue;
    if (platforms.length > 0 && !platforms.includes(payout.platform)) continue;
    const batch = batches.get(payout.creator_id + '\u0000' + payout.platform);
    const locked = hasPeriod(payout);
    const inRange =
      batch && locked
        ? batch.entries.filter((e) => entryInPeriod(e.date, payout.periodFrom, payout.periodTo))
        : [];
    const entryGross = inRange.reduce((sum, e) => sum + e.gross, 0);
    const entrySplit =
      inRange.length > 0 ? inRange.reduce((sum, e) => sum + e.split, 0) / inRange.length : 0;
    const gross = payout.grossAmount || entryGross;
    const splitPct = payout.modelSplitPct || entrySplit;
    const net = payout.netAmount || gross * (1 - splitPct / 100);
    rows.push({
      creatorId: payout.creator_id,
      creator: creators.find((c) => c.id === payout.creator_id) ?? null,
      platform: payout.platform,
      category: catalog.get(payout.platform) ?? 'streaming',
      periodFrom: payout.periodFrom,
      periodTo: payout.periodTo,
      gross,
      modelSplitPct: splitPct,
      net,
      stage: payout.stage,
      requestedAt: payout.requestedAt,
      issuedAt: payout.issuedAt,
      receiptId: payout.receiptId,
      proofPaymentScreenshot: payout.proofPaymentScreenshot,
      proofTransactionScreenshot: payout.proofTransactionScreenshot,
      archived: true,
      payoutId: payout.id,
    });
  }
  return rows.sort((a, b) => b.net - a.net || a.platform.localeCompare(b.platform));
}

export const STAGE_DOT_CLASS: Record<PayoutStage, string> = {
  unrequested: 'bg-[#555555]',
  funds_processing: 'bg-amber-400',
  ready_for_request: 'bg-sky-400',
  payout_requested: 'bg-[#FF1493]',
  payment_issued: 'bg-emerald-400',
};

export const STAGE_PILL_CLASS: Record<PayoutStage, string> = {
  unrequested: 'border-white/10 bg-black/40 text-[#888888]',
  funds_processing: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  ready_for_request: 'border-sky-400/30 bg-sky-400/10 text-sky-300',
  payout_requested: 'border-[#FF1493]/30 bg-[#FF1493]/10 text-[#FF1493]',
  payment_issued: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
};

export function withdrawalLabel(row: Pick<LedgerRow, 'stage'>): 'Pending' | 'Requested' | 'Issued' {
  if (row.stage === 'payment_issued') return 'Issued';
  if (row.stage === 'payout_requested') return 'Requested';
  return 'Pending';
}

export const WITHDRAWAL_PILL_CLASS: Record<string, string> = {
  Pending: 'border-white/10 bg-black/40 text-[#888888]',
  Requested: 'border-[#FF1493]/30 bg-[#FF1493]/10 text-[#FF1493]',
  Issued: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
};

export function stageLabel(stage: PayoutStage): string {
  return STAGE_LABELS[stage] ?? stage;
}
