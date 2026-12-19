export type StatisticsCategory = 'Streaming' | 'Off-Platform' | 'Subscriptions';

export interface PlatformMetric {
  platform: string;
  category: StatisticsCategory;
  gross: number;
  net: number;
  status: ActivityStatus;
}

export type ActivityStatus = 'No activity' | 'Active' | 'In Setup' | 'Paused';

export const ACTIVITY_STATUSES: ActivityStatus[] = ['No activity', 'Active', 'In Setup', 'Paused'];

export function normalizeActivityStatus(value: unknown): ActivityStatus {
  const raw = typeof value === 'string' ? value.trim() : '';
  return (ACTIVITY_STATUSES as string[]).includes(raw) ? (raw as ActivityStatus) : 'No activity';
}

export function activityPillClass(status: unknown): string {
  switch (normalizeActivityStatus(status)) {
    case 'Active':
      return 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]';
    case 'In Setup':
      return 'border-white/70 bg-white/10 text-white';
    default:
      return 'border-white/15 bg-white/5 text-[#888888]';
  }
}

export interface ActivityStats {
  streamingHours: number;
  shiftsCompleted: number;
  offPlatformActivity: number;
  subscriptionActivity: number;
}

export interface PayoutRecord {
  id: string;
  amount: number;
  issuedAt: string;
  method: string;
  proof: string;
}

export type GoalType = 'Monthly Net Goal' | 'Weekly Stream Hours Goal' | 'Custom Savings Goal';
export interface PersonalGoal {
  id: string;
  type: GoalType;
  title: string;
  target: number;
  unit: '$' | 'hours';
  createdAt: string;
}

export type StatisticsNoteCategory = 'Payout Questions' | 'Rate & Split Notes' | 'General Notes';
export interface StatisticsNote {
  id: string;
  category: StatisticsNoteCategory;
  title: string;
  body: string;
  createdAt: string;
}

export interface PayoutMethod {
  method: string;
  detail: string;
}

import { readKV as readJSON, writeKV as writeJSON } from '@/lib/snapshotStore';
import { platformRosterForModel, type PlatformCategoryKey } from '@/lib/platformStore';

const STORAGE_PREFIX = 'minicookies_statistics_';

const STAT_CATEGORY: Record<PlatformCategoryKey, StatisticsCategory> = {
  streaming: 'Streaming',
  off_platform: 'Off-Platform',
  subscription: 'Subscriptions',
};
function storageKey(creatorId: string, name: string): string {
  return `${STORAGE_PREFIX}${creatorId}_${name}`;
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `id-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

export function loadStatisticsPlatforms(creatorId: string): PlatformMetric[] {
  return (['streaming', 'off_platform', 'subscription'] as PlatformCategoryKey[]).flatMap((category) =>
    platformRosterForModel(creatorId, category).map((platform) => ({
      platform,
      category: STAT_CATEGORY[category],
      gross: 0,
      net: 0,
      status: 'No activity' as ActivityStatus,
    }))
  );
}

export function loadPlatformMetrics(creatorId: string): PlatformMetric[] {
  const defaults = loadStatisticsPlatforms(creatorId);
  const overrides = readJSON<PlatformMetric[]>(storageKey(creatorId, 'platform_metrics'), []);
  return defaults.map((metric) => {
    const override = overrides.find((entry) => entry.platform === metric.platform);
    return override
      ? { ...metric, gross: Number(override.gross) || 0, net: Number(override.net) || 0, status: normalizeActivityStatus(override.status) }
      : metric;
  });
}

export function savePlatformMetrics(creatorId: string, metrics: PlatformMetric[]): boolean {
  return writeJSON(storageKey(creatorId, 'platform_metrics'), metrics);
}

export function setPlatformStatus(creatorId: string, platform: string, status: ActivityStatus): boolean {
  const name = typeof platform === 'string' ? platform.trim() : '';
  if (!name) return false;
  const metrics = loadPlatformMetrics(creatorId);
  const next = metrics.map((metric) => (metric.platform === name ? { ...metric, status } : metric));
  return savePlatformMetrics(creatorId, next);
}

export function loadActivityStats(creatorId: string): ActivityStats {
  const saved = readJSON<Partial<ActivityStats>>(storageKey(creatorId, 'activity'), {});
  return {
    streamingHours: Number(saved.streamingHours) || 0,
    shiftsCompleted: Number(saved.shiftsCompleted) || 0,
    offPlatformActivity: Number(saved.offPlatformActivity) || 0,
    subscriptionActivity: Number(saved.subscriptionActivity) || 0,
  };
}

export function saveActivityStats(creatorId: string, stats: ActivityStats): boolean {
  return writeJSON(storageKey(creatorId, 'activity'), stats);
}

export function loadPayouts(creatorId: string): PayoutRecord[] {
  return readJSON<PayoutRecord[]>(storageKey(creatorId, 'payouts'), []);
}

export function savePayouts(creatorId: string, payouts: PayoutRecord[]): boolean {
  return writeJSON(storageKey(creatorId, 'payouts'), payouts);
}

export function loadGoals(creatorId: string): PersonalGoal[] {
  return readJSON<PersonalGoal[]>(storageKey(creatorId, 'goals'), []);
}

export function saveGoals(creatorId: string, goals: PersonalGoal[]): boolean {
  return writeJSON(storageKey(creatorId, 'goals'), goals);
}

export function loadNotes(creatorId: string): StatisticsNote[] {
  return readJSON<StatisticsNote[]>(storageKey(creatorId, 'notes'), []);
}

export function saveNotes(creatorId: string, notes: StatisticsNote[]): boolean {
  return writeJSON(storageKey(creatorId, 'notes'), notes);
}

function parsePayoutMethod(value: unknown): PayoutMethod | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as { method?: unknown; detail?: unknown; type?: unknown; account?: unknown };
  const method = String(candidate.method ?? candidate.type ?? '').trim();
  const detail = String(candidate.detail ?? candidate.account ?? '').trim();
  return method ? { method, detail } : null;
}

export function loadPayoutMethod(creatorId: string): PayoutMethod | null {
  const keys = [
    `minicookies_settings_${creatorId}_payout_method`,
    `minicookies_settings_${creatorId}_payout`,
  ];
  for (const key of keys) {
    const saved = parsePayoutMethod(readJSON<unknown>(key, null));
    if (saved) return saved;
  }
  return null;
}

export function formatCurrency(value: number): string {
  return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
