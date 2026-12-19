/* Aggregation layer for the Admin Model Overview page (/model-overview).
   Reads every field, setting, item, note, goal, schedule, payout detail,
   credential, and stat a model submitted across the Model Portal, using the
   exact same snapshot keys the model pages write. Zero Supabase calls, zero
   network requests, zero .env usage. */

import { getSnapshot, readTable } from '@/lib/snapshotStore';
import { loadPayoutMethodConfig, type PayoutMethodConfig } from '@/lib/payoutMethod';
import { safeTrim } from '@/lib/strings';
import {
  loadProfile,
  loadPayout,
  loadEquipment,
  loadPrivacy,
  loadNotifications,
  type ProfileSettings,
  type PayoutSettings,
  type EquipmentSettings,
  type PrivacySettings,
  type NotificationSettings,
} from '@/lib/modelSettings';
import {
  loadPlatformMetrics,
  loadActivityStats,
  loadPayouts as loadStatPayouts,
  loadGoals,
  loadNotes as loadStatNotes,
  loadPayoutMethod,
  formatCurrency,
  type PlatformMetric,
  type ActivityStats,
  type PayoutRecord,
  type PersonalGoal,
  type StatisticsNote,
} from '@/lib/modelStatistics';
import {
  loadLogins,
  loadVerifications,
  loadSecurityNotes,
  type SavedLogin,
  type VerificationItem,
  type SecurityNote,
} from '@/lib/modelCredentials';
import {
  loadContent as loadOffContent,
  loadLiveUpdates,
  loadNotes as loadOffNotes,
  loadCalls,
  loadPersonalIdeas as loadOffIdeas,
  OFF_PLATFORM_FOLDER_DEFINITIONS,
  type OffPlatformContentItem,
  type LiveUpdate,
  type ChatterNote,
  type OffPlatformCall,
  type PersonalIdea as OffPlatformIdea,
  type OffPlatformFolderKey,
} from '@/lib/modelOffPlatform';
import {
  loadContent as loadSubContent,
  loadOrders,
  loadNotes as loadSubNotes,
  SUBSCRIPTION_FOLDER_DEFINITIONS,
  type SubscriptionContentItem,
  type CustomFanOrder,
  type PageNote,
  type SubscriptionFolderKey,
} from '@/lib/modelSubscriptions';
import {
  loadBookings,
  loadContent as loadStreamContent,
  loadIdeas as loadStreamIdeas,
  loadInfo,
  loadSpace,
  FOLDER_TITLE,
  type StreamBooking,
  type ContentItem,
  type StreamIdea,
  type StreamingInfo,
  type SpaceData,
} from '@/lib/modelStreaming';
import {
  loadJoined,
  loadClaims,
  loadNotes as loadCompNotes,
  type CompetitionNote,
} from '@/lib/modelCompetitions';
import { loadMeetings, type ModelMeeting } from '@/lib/modelMeetings';
import { allResources, loadBookmarks, loadDownloadHistory } from '@/lib/modelLibrary';

export function safeArr<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

export function safeObj(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/* ---------- Roster (local snapshot creators table, zero Supabase) ---------- */

export interface OverviewCreator {
  id: string;
  name: string;
  handle: string;
  email: string;
  stage: string;
  progress: number;
}

export function loadRoster(): OverviewCreator[] {
  return readTable<Record<string, unknown>>('creators')
    .map((raw) => {
      const record = safeObj(raw);
      return {
        id: safeTrim(record.id),
        name: safeTrim(record.display_name) || safeTrim(record.name) || safeTrim(record.stageName),
        handle: safeTrim(record.handle) || safeTrim(record.username),
        email: safeTrim(record.email),
        stage: safeTrim(record.stage) || safeTrim(record.status) || 'Pre-Onboarding',
        progress:
          typeof record.onboarding_progress === 'number' && Number.isFinite(record.onboarding_progress)
            ? record.onboarding_progress
            : 0,
      };
    })
    .filter((creator) => creator.id);
}

/* ---------- Onboarding (from the local model_onboarding snapshot table) ---------- */

export interface OnboardingSummary {
  setupPath: string;
  stageName: string;
  handle: string;
  country: string;
  geoRegions: string[];
  streamingPlatforms: string[];
  subscriptionPlatforms: string[];
  idDocumentFront: string;
  idDocumentBack: string;
  verificationSelfie: string;
  photoCount: number;
  videoCount: number;
  bookedDays: { date: string; start: string; end: string }[];
  submitted: boolean;
}

function readOnboardingFromSnapshot(creatorId: string): OnboardingSummary | null {
  const row = readTable<Record<string, unknown>>('model_onboarding').find(
    (entry) => safeTrim(safeObj(entry).creator_id) === creatorId
  );
  if (!row) return null;
  const source = safeObj(row);
  const docName = (value: unknown): string => safeTrim(safeObj(value).name);
  const platformList = (value: unknown): string[] =>
    safeArr<unknown>(value).map((entry) => safeTrim(entry)).filter((entry) => entry.length > 0);
  return {
    setupPath: safeTrim(source.setup_path),
    stageName: safeTrim(source.stage_name),
    handle: safeTrim(source.handle),
    country: safeTrim(source.country),
    geoRegions: platformList(source.geo_regions),
    streamingPlatforms: platformList(source.streaming_platforms),
    subscriptionPlatforms: platformList(source.subscription_platforms),
    idDocumentFront: docName(source.id_document_front),
    idDocumentBack: docName(source.id_document_back),
    verificationSelfie: docName(source.verification_selfie),
    photoCount: safeArr<unknown>(source.photos).length,
    videoCount: safeArr<unknown>(source.videos).length,
    bookedDays: safeArr<Record<string, unknown>>(source.booked_days).map((day) => ({
      date: safeTrim(day.date),
      start: safeTrim(day.start),
      end: safeTrim(day.end),
    })),
    submitted: source.submitted === true,
  };
}

/* ---------- Admin payout status (from the local payouts snapshot table) ---------- */

const STAGE_LABEL_MAP: Record<string, string> = {
  unrequested: 'Unrequested',
  funds_processing: 'Funds Processing',
  ready_for_request: 'Ready for Request',
  payout_requested: 'Payout Requested',
  payment_issued: 'Payment Issued',
  /* Legacy 4-stage rows still map cleanly. */
  'funds processing': 'Funds Processing',
  'ready for request': 'Ready for Request',
  'payout requested': 'Payout Requested',
  'payment issued': 'Payment Issued',
};

export function loadAdminPayoutStatus(creatorId: string): string {
  /* Prefer the active (non-archived) batch so a just-archived cycle never
     masks the fresh cycle's stage. */
  const all = readTable<Record<string, unknown>>('payouts')
    .filter((entry) => safeTrim(safeObj(entry).creator_id) === creatorId)
    .map(safeObj);
  const activeRows = all.filter((row) => row.archived !== true);
  const scoped = activeRows.length > 0 ? activeRows : all;
  const rows = scoped
    .map((row) => {
      const stage = safeTrim(row.stage);
      if (STAGE_LABEL_MAP[stage]) return STAGE_LABEL_MAP[stage];
      return STAGE_LABEL_MAP[safeTrim(row.status).toLowerCase()] ?? '';
    })
    .filter((status) => status);
  return rows[rows.length - 1] ?? 'Funds Processing';
}

/* ---------- Agency revenue entries (Statistics page imports) ---------- */

export interface AdminRevenueRow {
  id: string;
  entry_date: string;
  platform: string;
  source: string;
  gross_usd: number;
  agency_pct: number;
  model_name: string;
}

export function loadAdminRevenueEntries(creatorId: string): AdminRevenueRow[] {
  return readTable<Record<string, unknown>>('revenue_entries')
    .map((row) => safeObj(row))
    .filter((row) => safeTrim(row.creator_id) === creatorId)
    .map((row) => ({
      id: safeTrim(row.id),
      entry_date: safeTrim(row.entry_date),
      platform: safeTrim(row.platform),
      source: safeTrim(row.source),
      gross_usd: Number(row.gross_usd) || 0,
      agency_pct: Number(row.agency_pct) || 0,
      model_name: safeTrim(row.model_name),
    }))
    .sort((a, b) => b.entry_date.localeCompare(a.entry_date));
}

/* ---------- Competition titles (joined/claims store raw ids) ---------- */

export function competitionTitle(id: string): string {
  const row = readTable<Record<string, unknown>>('competitions')
    .map((entry) => safeObj(entry))
    .find((entry) => safeTrim(entry.id) === id);
  return row ? safeTrim(row.title) || id : id;
}

/* ---------- Raw record inspector (zero-omission guarantee) ---------- */

export interface RawKvEntry {
  key: string;
  value: unknown;
}

export interface RawTableEntry {
  table: string;
  matched: number;
  total: number;
  rows: Record<string, unknown>[];
}

export interface RawModelRecord {
  creatorId: string;
  kv: RawKvEntry[];
  tables: RawTableEntry[];
  browserKeys: RawKvEntry[];
}

function rowMentionsCreator(row: Record<string, unknown>, creatorId: string): boolean {
  if (safeTrim(row.creator_id) === creatorId || safeTrim(row.creatorId) === creatorId) return true;
  if (safeTrim(row.id) === creatorId) return true;
  return Array.isArray(row.eligible_creators) && (row.eligible_creators as unknown[]).includes(creatorId);
}

export function pruneForDisplay(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.length > 300 ? value.slice(0, 300) + '… (+' + (value.length - 300) + ' chars)' : value;
  }
  if (Array.isArray(value)) return value.map((entry) => pruneForDisplay(entry));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      out[key] = pruneForDisplay(entry);
    }
    return out;
  }
  return value;
}

export function collectRawModelRecord(creatorId: string): RawModelRecord {
  const state = getSnapshot();

  const kv: RawKvEntry[] = Object.entries(state.kv)
    .filter(([key]) => key.includes(creatorId))
    .map(([key, value]) => ({ key, value }));

  const tables: RawTableEntry[] = [];
  for (const [table, rows] of Object.entries(state.tables)) {
    const list = Array.isArray(rows) ? rows : [];
    const matched = list.filter((row) => rowMentionsCreator(safeObj(row), creatorId));
    if (matched.length > 0) {
      tables.push({ table, matched: matched.length, total: list.length, rows: matched.map((row) => safeObj(row)) });
    }
  }

  const browserKeys: RawKvEntry[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key || !key.includes(creatorId)) continue;
      const raw = window.localStorage.getItem(key) ?? '';
      let parsed: unknown = raw;
      try {
        parsed = JSON.parse(raw);
      } catch {
        // raw string is fine for display
      }
      browserKeys.push({ key, value: parsed });
    }
  } catch {
    // localStorage unavailable — snapshot sections still render
  }

  return { creatorId, kv, tables, browserKeys };
}

/* ---------- Aggregated overview ---------- */

export interface ModelOverview {
  profile: ProfileSettings;
  payout: PayoutSettings;
  payoutMethodConfig: PayoutMethodConfig;
  equipment: EquipmentSettings;
  privacy: PrivacySettings;
  notifications: NotificationSettings;
  payoutMethodSummary: { method: string; detail: string } | null;
  metrics: PlatformMetric[];
  activity: ActivityStats;
  statPayouts: PayoutRecord[];
  goals: PersonalGoal[];
  statNotes: StatisticsNote[];
  adminPayoutStatus: string;
  logins: SavedLogin[];
  verifications: VerificationItem[];
  securityNotes: SecurityNote[];
  offContent: OffPlatformContentItem[];
  offLiveUpdates: LiveUpdate[];
  offNotes: ChatterNote[];
  offCalls: OffPlatformCall[];
  offIdeas: OffPlatformIdea[];
  subContent: SubscriptionContentItem[];
  subOrders: CustomFanOrder[];
  subNotes: PageNote[];
  bookings: StreamBooking[];
  streamContent: ContentItem[];
  streamIdeas: StreamIdea[];
  streamInfo: StreamingInfo;
  space: SpaceData;
  joined: Record<string, boolean>;
  claims: Record<string, boolean>;
  compNotes: CompetitionNote[];
  meetings: ModelMeeting[];
  bookmarks: string[];
  downloads: string[];
  onboarding: OnboardingSummary | null;
}

export function buildOverview(creatorId: string): ModelOverview {
  const payoutMethod = loadPayoutMethod(creatorId);
  return {
    profile: loadProfile(creatorId),
    payout: loadPayout(creatorId),
    payoutMethodConfig: loadPayoutMethodConfig(creatorId),
    equipment: loadEquipment(creatorId),
    privacy: loadPrivacy(creatorId),
    notifications: loadNotifications(creatorId),
    payoutMethodSummary: payoutMethod,
    metrics: loadPlatformMetrics(creatorId),
    activity: loadActivityStats(creatorId),
    statPayouts: loadStatPayouts(creatorId),
    goals: loadGoals(creatorId),
    statNotes: loadStatNotes(creatorId),
    adminPayoutStatus: loadAdminPayoutStatus(creatorId),
    logins: loadLogins(creatorId),
    verifications: loadVerifications(creatorId),
    securityNotes: loadSecurityNotes(creatorId),
    offContent: loadOffContent(creatorId),
    offLiveUpdates: loadLiveUpdates(creatorId),
    offNotes: loadOffNotes(creatorId),
    offCalls: loadCalls(creatorId),
    offIdeas: loadOffIdeas(creatorId),
    subContent: loadSubContent(creatorId),
    subOrders: loadOrders(creatorId),
    subNotes: loadSubNotes(creatorId),
    bookings: loadBookings(creatorId),
    streamContent: loadStreamContent(creatorId),
    streamIdeas: loadStreamIdeas(creatorId),
    streamInfo: loadInfo(creatorId),
    space: loadSpace(creatorId),
    joined: loadJoined(creatorId),
    claims: loadClaims(creatorId),
    compNotes: loadCompNotes(creatorId),
    meetings: loadMeetings(creatorId),
    bookmarks: loadBookmarks(creatorId),
    downloads: loadDownloadHistory(creatorId),
    onboarding: readOnboardingFromSnapshot(creatorId),
  };
}

/* ---------- Derived helpers ---------- */

export function totalsFor(overview: ModelOverview): { gross: number; net: number } {
  const gross = overview.metrics.reduce((sum, metric) => sum + (Number(metric.gross) || 0), 0);
  const net = overview.metrics.reduce((sum, metric) => sum + (Number(metric.net) || 0), 0);
  return { gross, net };
}

export function uploadedItemCount(overview: ModelOverview): number {
  return overview.offContent.length + overview.subContent.length + overview.streamContent.length;
}

export function folderLabelOff(key: OffPlatformFolderKey): string {
  return OFF_PLATFORM_FOLDER_DEFINITIONS.find((folder) => folder.key === key)?.title ?? key;
}

export function folderLabelSub(key: SubscriptionFolderKey): string {
  return (
    SUBSCRIPTION_FOLDER_DEFINITIONS.find((folder) => folder.key === key)?.title ??
    SUBSCRIPTION_FOLDER_DEFINITIONS.flatMap((folder) => folder.children ?? []).find((child) => child.key === key)
      ?.title ??
    key
  );
}

export function bookmarkTitles(ids: string[]): string[] {
  const byId = new Map(allResources().map((resource) => [resource.id, resource.title]));
  return ids.map((id) => byId.get(id) ?? id);
}

export function upcomingMeetings(overview: ModelOverview): ModelMeeting[] {
  return overview.meetings.filter((meeting) => meeting.status === 'Upcoming');
}

/* ---------- Unified Content Vault ---------- */
/* Every uploaded/saved item across the three portal vaults, normalized into
   one browsable structure: Category (Streaming / Off-Platform / Subscriptions)
   -> Platform -> Folder. Sources of truth are the exact keys the model pages
   write (minicookies_streaming_*_content, minicookies_offplatform_*_content,
   minicookies_subscriptions_*_content) read through their own loaders so
   object URLs are freshly restored from persisted data URLs. */

export type VaultCategory = 'Streaming' | 'Off-Platform' | 'Subscriptions';
export type VaultKind = 'photo' | 'video' | 'audio' | 'text';

export interface VaultItem {
  id: string;
  category: VaultCategory;
  platform: string;
  folderKey: string;
  folderPath: string;
  name: string;
  kind: VaultKind;
  src: string;
  description: string;
  fanName: string;
  createdAt: string;
  size: number;
}

export interface VaultFolder {
  key: string;
  category: VaultCategory;
  platform: string;
  title: string;
  items: VaultItem[];
}

export interface VaultPlatform {
  platform: string;
  category: VaultCategory;
  folders: VaultFolder[];
  itemCount: number;
}

function kindOf(kind: unknown, name: string): VaultKind {
  const value = safeTrim(kind);
  if (value === 'audio') return 'audio';
  if (value === 'video') return 'video';
  if (value === 'photo' || value === 'image') return 'photo';
  const lower = name.toLowerCase();
  if (/\.(mp3|wav|ogg|m4a|aac)$/.test(lower)) return 'audio';
  if (/\.(mp4|webm|mov|avi|mkv)$/.test(lower)) return 'video';
  if (/\.(png|jpe?g|gif|webp|avif|bmp|svg)$/.test(lower)) return 'photo';
  return 'text';
}

export function buildVault(overview: ModelOverview): VaultPlatform[] {
  const platforms = new Map<string, VaultPlatform>();

  const ensurePlatform = (category: VaultCategory, platform: string): VaultPlatform => {
    const key = category + '::' + platform;
    let entry = platforms.get(key);
    if (!entry) {
      entry = { platform, category, folders: [], itemCount: 0 };
      platforms.set(key, entry);
    }
    return entry;
  };

  // Group items by (category, platform, folder) so each folder appears once
  // with its true item count, regardless of how many items were added.
  const folderBuckets = new Map<string, { platform: VaultPlatform; folderKey: string; folderPath: string; items: VaultItem[] }>();

  const addItem = (
    category: VaultCategory,
    platformName: string,
    folderKey: string,
    folderPath: string,
    item: Omit<VaultItem, 'category' | 'platform' | 'folderKey' | 'folderPath'>,
  ) => {
    const platform = ensurePlatform(category, platformName);
    const folderId = platform.category + '::' + platform.platform + '::' + folderKey;
    let bucket = folderBuckets.get(folderId);
    if (!bucket) {
      bucket = { platform, folderKey, folderPath, items: [] };
      folderBuckets.set(folderId, bucket);
    }
    bucket.items.push({
      ...item,
      category,
      platform: platform.platform,
      folderKey,
      folderPath,
    });
  };

  for (const item of overview.streamContent) {
    addItem('Streaming', safeTrim(item.platform) || 'Unassigned', item.folder, FOLDER_TITLE[item.folder] ?? item.folder, {
      id: item.id,
      name: safeTrim(item.name) || 'Untitled item',
      kind: kindOf(item.kind, item.name),
      src: safeTrim(item.src),
      description: '',
      fanName: '',
      createdAt: safeTrim(item.created_at),
      size: Number(item.size) || 0,
    });
  }

  for (const item of overview.offContent) {
    addItem('Off-Platform', safeTrim(item.platform) || 'Unassigned', item.folder, folderLabelOff(item.folder), {
      id: item.id,
      name: safeTrim(item.name) || 'Untitled item',
      kind: kindOf(item.kind, item.name),
      src: safeTrim(item.src),
      description: safeTrim(item.description),
      fanName: safeTrim(item.fanName),
      createdAt: safeTrim(item.created_at),
      size: Number(item.size) || 0,
    });
  }

  for (const item of overview.subContent) {
    addItem('Subscriptions', safeTrim(item.platform) || 'Unassigned', item.folder, folderLabelSub(item.folder), {
      id: item.id,
      name: safeTrim(item.name) || 'Untitled item',
      kind: kindOf(item.kind, item.name),
      src: safeTrim(item.src),
      description: safeTrim(item.description),
      fanName: safeTrim(item.fanName),
      createdAt: safeTrim(item.created_at),
      size: Number(item.size) || 0,
    });
  }

  for (const bucket of folderBuckets.values()) {
    bucket.platform.folders.push({
      key: bucket.platform.category + '::' + bucket.platform.platform + '::' + bucket.folderKey,
      category: bucket.platform.category,
      platform: bucket.platform.platform,
      title: bucket.folderPath,
      items: bucket.items,
    });
    bucket.platform.itemCount += bucket.items.length;
  }

  return Array.from(platforms.values())
    .map((platform) => ({
      ...platform,
      folders: platform.folders.sort((a, b) => b.items.length - a.items.length),
    }))
    .sort((a, b) => b.itemCount - a.itemCount);
}

/* ---------- Downloads (data URL / object URL / metadata fallback) ---------- */

export type DownloadResult = 'started' | 'metadata' | 'failed';

export function downloadVaultItem(item: VaultItem): DownloadResult {
  try {
    const src = safeTrim(item.src);
    const safeName = item.name.replace(/[^a-z0-9._-]+/gi, '_') || 'item';
    if (src.startsWith('data:')) {
      const anchor = document.createElement('a');
      anchor.href = src;
      anchor.download = safeName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      return 'started';
    }
    if (/^https?:/i.test(src) || src.startsWith('blob:') || src.startsWith('/')) {
      // Object/session URLs from a previous session cannot be re-fetched, so
      // fall back to a metadata record instead of a dead download.
      const isSessionUrl = src.startsWith('blob:');
      if (!isSessionUrl) {
        const anchor = document.createElement('a');
        anchor.href = src;
        anchor.download = safeName;
        anchor.target = '_blank';
        anchor.rel = 'noopener';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        return 'started';
      }
    }
    downloadMetadataRecord(item);
    return 'metadata';
  } catch {
    return 'failed';
  }
}

export function downloadMetadataRecord(item: VaultItem): boolean {
  try {
    const record = {
      title: item.name,
      category: item.category,
      platform: item.platform,
      folder: item.folderPath,
      kind: item.kind,
      description: item.description,
      fan: item.fanName,
      uploaded: item.createdAt,
      sizeBytes: item.size,
    };
    const blob = new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = item.name.replace(/[^a-z0-9._-]+/gi, '_') + '.metadata.json';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

export function downloadFolderMetadata(folder: VaultFolder): boolean {
  try {
    const record = {
      category: folder.category,
      platform: folder.platform,
      folder: folder.title,
      itemCount: folder.items.length,
      items: folder.items.map((item) => ({
        title: item.name,
        kind: item.kind,
        description: item.description,
        fan: item.fanName,
        uploaded: item.createdAt,
        sizeBytes: item.size,
      })),
    };
    const blob = new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download =
      'vault_' + [folder.category, folder.platform, folder.title].join('_').replace(/[^a-z0-9._-]+/gi, '_') + '.json';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

export { formatCurrency, FOLDER_TITLE };
