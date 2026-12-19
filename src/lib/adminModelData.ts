import { useCallback, useEffect, useState } from 'react';
import {
  loadBookings as loadStreamBookings,
  loadContent as loadStreamContent,
  loadIdeas as loadStreamIdeas,
  loadInfo as loadStreamInfo,
  loadSpace as loadStreamSpace,
  loadStreamingPlatforms,
  STREAM_FOLDERS,
  FOLDER_TITLE,
} from '@/lib/modelStreaming';
import {
  loadContent as loadOffContent,
  loadLiveUpdates,
  loadNotes as loadOffNotes,
  loadCalls as loadOffCalls,
  loadPersonalIdeas,
  loadOffPlatformPlatforms,
  OFF_PLATFORM_FOLDER_DEFINITIONS,
} from '@/lib/modelOffPlatform';
import {
  loadContent as loadSubContent,
  loadOrders,
  loadNotes as loadSubNotes,
  loadSubscriptionPlatforms,
  SUBSCRIPTION_FOLDER_DEFINITIONS,
} from '@/lib/modelSubscriptions';
import {
  loadPlatformMetrics,
  loadActivityStats,
  loadPayouts,
  loadGoals,
  loadNotes as loadStatsNotes,
  loadPayoutMethod,
} from '@/lib/modelStatistics';
import {
  loadProfile,
  loadPayout,
  loadEquipment,
  loadPrivacy,
  loadNotifications,
} from '@/lib/modelSettings';
import {
  loadLogins,
  loadVerifications,
  loadSecurityNotes,
} from '@/lib/modelCredentials';
import {
  loadLocalCompetitions,
  loadLocalProgress,
  loadLocalCreators,
  loadJoined,
  loadClaims,
  loadNotes as loadCompNotes,
} from '@/lib/modelCompetitions';
import {
  allResources,
  loadBookmarks as loadLibraryBookmarks,
  loadDownloadHistory,
} from '@/lib/modelLibrary';
import { loadMeetings } from '@/lib/modelMeetings';
import {
  loadModelOnboarding,
  checklistSteps,
  stepStatus,
} from '@/lib/modelOnboarding';
import { readKV, writeKV } from '@/lib/snapshotStore';

/* Re-exported types & constants for the admin views */
export type {
  StreamBooking,
  ContentItem as StreamContentItem,
  StreamIdea,
  SpaceItem,
  SpaceData,
  StreamFolderKey,
} from '@/lib/modelStreaming';
export type {
  OffPlatformContentItem,
  LiveUpdate,
  ChatterNote,
  OffPlatformCall,
  PersonalIdea as OffPlatformIdea,
  OffPlatformFolderKey,
} from '@/lib/modelOffPlatform';
export type {
  SubscriptionContentItem,
  CustomFanOrder,
  PageNote,
  SubscriptionFolderKey,
} from '@/lib/modelSubscriptions';
export type {
  PlatformMetric,
  ActivityStats,
  PayoutRecord,
  PersonalGoal,
  StatisticsNote,
} from '@/lib/modelStatistics';
export type {
  ProfileSettings,
  PayoutSettings,
  EquipmentSettings,
  PrivacySettings,
  NotificationSettings,
} from '@/lib/modelSettings';
export type {
  SavedLogin,
  VerificationItem,
  SecurityNote,
} from '@/lib/modelCredentials';
export type {
  LocalCompetition,
  LocalProgressRow,
  LocalCreatorRow,
  CompetitionNote,
} from '@/lib/modelCompetitions';
export type { ModelMeeting, MeetingStatus } from '@/lib/modelMeetings';
export type { LibraryResource } from '@/lib/modelLibrary';
export type { ModelOnboardingState, ChecklistStep, StepStatus } from '@/lib/modelOnboarding';

export {
  loadStreamingPlatforms,
  loadOffPlatformPlatforms,
  loadSubscriptionPlatforms,
  STREAM_FOLDERS,
  FOLDER_TITLE,
  OFF_PLATFORM_FOLDER_DEFINITIONS,
  SUBSCRIPTION_FOLDER_DEFINITIONS,
  checklistSteps,
  stepStatus,
};
export { loadLocalCompetitions as loadAllCompetitions, loadLocalProgress as loadAllCompetitionProgress, loadLocalCreators as loadAllCreators };

/* ---------- Payout stage (admin-writeable) ---------- */

export const PAYOUT_STAGES = [
  'Unrequested',
  'Funds Processing',
  'Ready for Request',
  'Payout Requested',
  'Payment Issued',
] as const;

const payoutStageKey = (creatorId: string) => `minicookies_statistics_${creatorId}_payout_stage`;

export function loadPayoutStage(creatorId: string): number {
  try {
    const parsed = Number(readKV<unknown>(payoutStageKey(creatorId), 0));
    return Number.isInteger(parsed) && parsed >= 0 && parsed < PAYOUT_STAGES.length ? parsed : 0;
  } catch {
    return 0;
  }
}

export function savePayoutStage(creatorId: string, stageIndex: number): boolean {
  try {
    writeKV(payoutStageKey(creatorId), stageIndex);
    return true;
  } catch {
    return false;
  }
}

/* ---------- Admin notes (admin-writeable) ---------- */

export interface AdminNoteDraft {
  id: string;
  category: string;
  title: string;
  body: string;
  createdAt: string;
}

const adminNotesKey = (creatorId: string) => 'minicookies_admin_notes_' + creatorId;

export function saveAdminNote(creatorId: string, note: AdminNoteDraft): boolean {
  try {
    const existing = readKV<unknown>(adminNotesKey(creatorId), []);
    const list = Array.isArray(existing) ? (existing as AdminNoteDraft[]) : [];
    writeKV(adminNotesKey(creatorId), [note, ...list]);
    return true;
  } catch {
    return false;
  }
}

export function loadAdminNotes(creatorId: string): AdminNoteDraft[] {
  try {
    const parsed = readKV<unknown>(adminNotesKey(creatorId), []);
    return Array.isArray(parsed) ? (parsed as AdminNoteDraft[]) : [];
  } catch {
    return [];
  }
}

/* ---------- Full per-model snapshot ---------- */

export interface ModelDataBundle {
  streamingBookings: ReturnType<typeof loadStreamBookings>;
  streamingContent: ReturnType<typeof loadStreamContent>;
  streamingIdeas: ReturnType<typeof loadStreamIdeas>;
  streamingInfo: ReturnType<typeof loadStreamInfo>;
  streamingSpace: ReturnType<typeof loadStreamSpace>;
  streamingPlatforms: string[];
  offContent: ReturnType<typeof loadOffContent>;
  offUpdates: ReturnType<typeof loadLiveUpdates>;
  offNotes: ReturnType<typeof loadOffNotes>;
  offCalls: ReturnType<typeof loadOffCalls>;
  offIdeas: ReturnType<typeof loadPersonalIdeas>;
  offPlatforms: string[];
  subContent: ReturnType<typeof loadSubContent>;
  subOrders: ReturnType<typeof loadOrders>;
  subNotes: ReturnType<typeof loadSubNotes>;
  subPlatforms: string[];
  metrics: ReturnType<typeof loadPlatformMetrics>;
  activity: ReturnType<typeof loadActivityStats>;
  payouts: ReturnType<typeof loadPayouts>;
  goals: ReturnType<typeof loadGoals>;
  statsNotes: ReturnType<typeof loadStatsNotes>;
  payoutStage: number;
  profile: ReturnType<typeof loadProfile>;
  payout: ReturnType<typeof loadPayout>;
  payoutMethod: ReturnType<typeof loadPayoutMethod>;
  equipment: ReturnType<typeof loadEquipment>;
  privacy: ReturnType<typeof loadPrivacy>;
  notifications: ReturnType<typeof loadNotifications>;
  logins: ReturnType<typeof loadLogins>;
  verifications: ReturnType<typeof loadVerifications>;
  credNotes: ReturnType<typeof loadSecurityNotes>;
  competitions: ReturnType<typeof loadLocalCompetitions>;
  compProgress: ReturnType<typeof loadLocalProgress>;
  compJoined: Record<string, boolean>;
  compClaims: Record<string, boolean>;
  compNotes: ReturnType<typeof loadCompNotes>;
  libraryResources: ReturnType<typeof allResources>;
  libraryBookmarks: string[];
  libraryDownloads: string[];
  meetings: ReturnType<typeof loadMeetings>;
  adminNotes: AdminNoteDraft[];
  onboarding: import('@/lib/modelOnboarding').ModelOnboardingState | null;
}

export function loadModelData(creatorId: string): ModelDataBundle {
  return {
    streamingBookings: loadStreamBookings(creatorId),
    streamingContent: loadStreamContent(creatorId),
    streamingIdeas: loadStreamIdeas(creatorId),
    streamingInfo: loadStreamInfo(creatorId),
    streamingSpace: loadStreamSpace(creatorId),
    streamingPlatforms: loadStreamingPlatforms(creatorId),
    offContent: loadOffContent(creatorId),
    offUpdates: loadLiveUpdates(creatorId),
    offNotes: loadOffNotes(creatorId),
    offCalls: loadOffCalls(creatorId),
    offIdeas: loadPersonalIdeas(creatorId),
    offPlatforms: loadOffPlatformPlatforms(creatorId),
    subContent: loadSubContent(creatorId),
    subOrders: loadOrders(creatorId),
    subNotes: loadSubNotes(creatorId),
    subPlatforms: loadSubscriptionPlatforms(creatorId),
    metrics: loadPlatformMetrics(creatorId),
    activity: loadActivityStats(creatorId),
    payouts: loadPayouts(creatorId),
    goals: loadGoals(creatorId),
    statsNotes: loadStatsNotes(creatorId),
    payoutStage: loadPayoutStage(creatorId),
    profile: loadProfile(creatorId),
    payout: loadPayout(creatorId),
    payoutMethod: loadPayoutMethod(creatorId),
    equipment: loadEquipment(creatorId),
    privacy: loadPrivacy(creatorId),
    notifications: loadNotifications(creatorId),
    logins: loadLogins(creatorId),
    verifications: loadVerifications(creatorId),
    credNotes: loadSecurityNotes(creatorId),
    competitions: loadLocalCompetitions(),
    compProgress: loadLocalProgress().filter((row) => row.creator_id === creatorId),
    compJoined: loadJoined(creatorId),
    compClaims: loadClaims(creatorId),
    compNotes: loadCompNotes(creatorId),
    libraryResources: allResources(),
    libraryBookmarks: loadLibraryBookmarks(creatorId),
    libraryDownloads: loadDownloadHistory(creatorId),
    meetings: loadMeetings(creatorId),
    adminNotes: loadAdminNotes(creatorId),
    onboarding: null,
  };
}

/* ---------- Onboarding summary ---------- */

export interface OnboardingSummary {
  state: import('@/lib/modelOnboarding').ModelOnboardingState | null;
  steps: ReturnType<typeof checklistSteps>;
  statuses: Record<string, ReturnType<typeof stepStatus>>;
  doneCount: number;
  totalCount: number;
}

export function loadOnboardingSummary(creatorId: string): OnboardingSummary {
  let state: import('@/lib/modelOnboarding').ModelOnboardingState | null = null;
  try {
    state = loadModelOnboarding(creatorId);
  } catch {
    state = null;
  }
  const steps = checklistSteps();
  const statuses: Record<string, ReturnType<typeof stepStatus>> = {};
  let doneCount = 0;
  for (const step of steps) {
    const status = stepStatus(step.key, state);
    statuses[step.key] = status;
    if (status.done) doneCount += 1;
  }
  return { state, steps, statuses, doneCount, totalCount: steps.length };
}

/* ---------- Live-sync hook ----------
   Same-tab writes do not fire `storage` events, so the hook also reloads on
   window focus and on a short interval while the view is mounted. */

export function useModelData(creatorId: string): {
  bundle: ModelDataBundle;
  onboarding: OnboardingSummary | null;
  refresh: () => void;
} {
  const [bundle, setBundle] = useState<ModelDataBundle>(() => loadModelData(creatorId));
  const [onboarding, setOnboarding] = useState<OnboardingSummary | null>(null);

  const refresh = useCallback(() => {
    setBundle(loadModelData(creatorId));
    setOnboarding(loadOnboardingSummary(creatorId));
  }, [creatorId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith('minicookies_')) refresh();
    };
    const onFocus = () => refresh();
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onFocus);
    const interval = window.setInterval(refresh, 2500);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocus);
      window.clearInterval(interval);
    };
  }, [refresh]);

  return { bundle, onboarding, refresh };
}

/* ---------- Formatting helpers ---------- */

export function formatMoney(value: number): string {
  return (
    '$' +
    (Number.isFinite(value) ? value : 0).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export function formatDate(date: string): string {
  const [y, m, d] = (date ?? '').split('-').map(Number);
  if (!y || !m || !d) return date || '—';
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTime(time: string): string {
  const [h, m] = (time ?? '').split(':').map(Number);
  const hour = h || 0;
  const suffix = hour < 12 ? 'AM' : 'PM';
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return display + ':' + String(m || 0).padStart(2, '0') + ' ' + suffix;
}

export function formatDuration(start: string, end: string): string {
  const [sh, sm] = (start ?? '').split(':').map(Number);
  const [eh, em] = (end ?? '').split(':').map(Number);
  const minutes = (eh || 0) * 60 + (em || 0) - ((sh || 0) * 60 + (sm || 0));
  if (minutes <= 0) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (m === 0) return h + 'h';
  if (h === 0) return m + 'm';
  return h + 'h ' + m + 'm';
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

export function formatDateTime(value: string): string {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return value ?? '';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function newAdminId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}
