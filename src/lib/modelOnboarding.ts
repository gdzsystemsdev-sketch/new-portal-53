/* Local-only data layer for the Model Portal Onboarding page.
   All state lives in the shared snapshot store (minicookies_snapshot in
   localStorage, baselined by src/data/projectSnapshot.json) under the
   model_onboarding table, plus cross-app sync into Model Settings, the
   streaming vault, streaming bookings, the admin schedule, and the roster.
   Zero Supabase calls, zero network requests. */

import { readTable, writeTable } from '@/lib/snapshotStore';
import { SANDBOX_CREATOR_ID } from '@/lib/creatorStore';
import { safeTrim } from '@/lib/strings';
import {
  loadProfile,
  saveProfile,
  loadPrivacy,
  savePrivacy,
} from '@/lib/modelSettings';
import {
  loadContent as loadStreamContent,
  saveContent as saveStreamContent,
  loadBookings,
  saveBookings,
  newId,
} from '@/lib/modelStreaming';

export { safeTrim } from '@/lib/strings';

export const SETUP_PATHS = ['new_accounts', 'existing_accounts', 'hybrid'] as const;
export type SetupPath = (typeof SETUP_PATHS)[number];

export const PATH_META: Record<SetupPath, { title: string; description: string }> = {
  new_accounts: {
    title: 'I Need Brand New Accounts',
    description: 'We create and verify all your streaming & social accounts for you',
  },
  existing_accounts: {
    title: 'I Already Have Accounts',
    description: 'Connect your existing usernames so our team can manage & grow them',
  },
  hybrid: {
    title: 'Mix of Both (Hybrid)',
    description: 'Keep your existing accounts and let us set up new ones on extra platforms',
  },
};

/* ---------- Platform rosters for Step 1 ---------- */

export const STREAMING_PLATFORM_OPTIONS = ['Stripchat', 'Chaturbate', 'MyFreeCams'];
export const SUBSCRIPTION_PLATFORM_OPTIONS = ['OnlyFans', 'Fansly'];
export const OTHER_PLATFORM = 'Other';

/* ---------- Files ---------- */

export interface UploadedFile {
  name: string;
  type: string;
  size: number;
  /** Full data URL when the file is small enough to persist. */
  content: string;
  /** Session-only object URL for large files (never persisted). */
  blob_url: string;
}

/** Files at or below this size persist as data URLs; larger ones are session-only. */
export const MAX_PERSIST_BYTES = 2.5 * 1024 * 1024;
export const MAX_SETUP_FILE_BYTES = 25 * 1024 * 1024;

export const STARTER_PHOTO_TARGET = 15;
export const STARTER_VIDEO_TARGET = 15;

function asRecord(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
}

function normalizeUploadedFile(raw: unknown): UploadedFile | null {
  const file = asRecord(raw);
  if (!safeTrim(file.name)) return null;
  const type = safeTrim(file.type) || 'application/octet-stream';
  let content = safeTrim(file.content);
  if (content && !content.startsWith('data:') && !safeTrim(file.blob_url)) {
    content = 'data:' + type + ';base64,' + content;
  }
  return {
    name: safeTrim(file.name),
    type,
    size: typeof file.size === 'number' && Number.isFinite(file.size) ? file.size : 0,
    content,
    blob_url: safeTrim(file.blob_url),
  };
}

function normalizeFiles(raw: unknown): UploadedFile[] {
  return Array.isArray(raw)
    ? raw.map(normalizeUploadedFile).filter((file): file is UploadedFile => file !== null)
    : [];
}

function normalizeStringArray(raw: unknown): string[] {
  return Array.isArray(raw)
    ? raw.map((entry) => safeTrim(entry)).filter((entry) => entry.length > 0)
    : [];
}

function normalizeHandleMap(raw: unknown): Record<string, string> {
  const source = asRecord(raw);
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    const handle = safeTrim(value);
    if (safeTrim(key) && handle) out[key] = handle;
  }
  return out;
}

/* ---------- Booked schedule days ---------- */

export interface BookedDay {
  date: string;
  start: string;
  end: string;
}

export function normalizeBookedDays(raw: unknown): BookedDay[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      const day = asRecord(entry);
      return {
        date: safeTrim(day.date),
        start: safeTrim(day.start),
        end: safeTrim(day.end),
      };
    })
    .filter((day) => day.date && day.start && day.end && day.end > day.start);
}

/* ---------- State ---------- */

export interface ModelOnboardingState {
  id: string;
  creator_id: string;
  setup_path: SetupPath | '';
  streaming_platforms: string[];
  streaming_other: string;
  streaming_handles: Record<string, string>;
  subscription_platforms: string[];
  subscription_other: string;
  stage_name: string;
  handle: string;
  country: string;
  geo_regions: string[];
  id_document_front: UploadedFile | null;
  id_document_back: UploadedFile | null;
  verification_selfie: UploadedFile | null;
  photos: UploadedFile[];
  videos: UploadedFile[];
  schedule_start_date: string;
  booked_days: BookedDay[];
  submitted: boolean;
  created_at: string;
  updated_at: string;
}

export type ModelOnboardingPatch = Partial<
  Omit<ModelOnboardingState, 'id' | 'creator_id' | 'created_at' | 'updated_at'>
>;

export function normalizeModelOnboarding(raw: unknown, fallbackCreatorId = ''): ModelOnboardingState {
  const source = asRecord(raw);
  const setupPath = SETUP_PATHS.find((path) => path === source.setup_path) ?? '';
  const now = new Date().toISOString();
  return {
    id: safeTrim(source.id) || 'onboarding-' + safeTrim(fallbackCreatorId),
    creator_id: safeTrim(source.creator_id) || safeTrim(fallbackCreatorId),
    setup_path: setupPath,
    streaming_platforms: normalizeStringArray(source.streaming_platforms),
    streaming_other: safeTrim(source.streaming_other),
    streaming_handles: normalizeHandleMap(source.streaming_handles),
    subscription_platforms: normalizeStringArray(source.subscription_platforms),
    subscription_other: safeTrim(source.subscription_other),
    stage_name: safeTrim(source.stage_name),
    handle: safeTrim(source.handle),
    country: safeTrim(source.country),
    geo_regions: normalizeStringArray(source.geo_regions),
    id_document_front: normalizeUploadedFile(source.id_document_front),
    id_document_back: normalizeUploadedFile(source.id_document_back),
    verification_selfie: normalizeUploadedFile(source.verification_selfie),
    photos: normalizeFiles(source.photos),
    videos: normalizeFiles(source.videos),
    schedule_start_date: safeTrim(source.schedule_start_date),
    booked_days: normalizeBookedDays(source.booked_days),
    submitted: source.submitted === true,
    created_at: safeTrim(source.created_at) || now,
    updated_at: safeTrim(source.updated_at) || now,
  };
}

export function blankSandboxState(): ModelOnboardingState {
  const now = new Date().toISOString();
  return {
    id: 'sandbox',
    creator_id: SANDBOX_CREATOR_ID,
    setup_path: '',
    streaming_platforms: [],
    streaming_other: '',
    streaming_handles: {},
    subscription_platforms: [],
    subscription_other: '',
    stage_name: '',
    handle: '',
    country: '',
    geo_regions: [],
    id_document_front: null,
    id_document_back: null,
    verification_selfie: null,
    photos: [],
    videos: [],
    schedule_start_date: '',
    booked_days: [],
    submitted: false,
    created_at: now,
    updated_at: now,
  };
}

/* ---------- Load / save (snapshot table `model_onboarding`) ---------- */

// In-memory state for the sandbox preview — intentionally never persisted.
let sandboxState: ModelOnboardingState | null = null;

export function loadModelOnboarding(creatorId: string): ModelOnboardingState | null {
  if (creatorId === SANDBOX_CREATOR_ID) {
    return sandboxState ? normalizeModelOnboarding(sandboxState, creatorId) : null;
  }
  const row = readTable<Record<string, unknown>>('model_onboarding').find(
    (entry) => safeTrim(asRecord(entry).creator_id) === creatorId
  );
  return row ? normalizeModelOnboarding(row, creatorId) : null;
}

export function saveModelOnboarding(
  creatorId: string,
  patch: ModelOnboardingPatch
): ModelOnboardingState | null {
  const now = new Date().toISOString();
  if (creatorId === SANDBOX_CREATOR_ID) {
    if (!sandboxState) sandboxState = blankSandboxState();
    sandboxState = normalizeModelOnboarding(
      { ...sandboxState, ...patch, updated_at: now },
      creatorId
    );
    return sandboxState;
  }
  const existing = loadModelOnboarding(creatorId);
  const base = existing ?? normalizeModelOnboarding({ creator_id: creatorId }, creatorId);
  const next = normalizeModelOnboarding({ ...base, ...patch, updated_at: now }, creatorId);
  const rows = readTable<Record<string, unknown>>('model_onboarding').filter(
    (entry) => safeTrim(asRecord(entry).creator_id) !== creatorId
  );
  rows.push(next as unknown as Record<string, unknown>);
  writeTable('model_onboarding', rows);
  return next;
}

/* ---------- File reading (data URL when small, object URL otherwise) ---------- */

export function readSetupFile(file: File): Promise<UploadedFile> {
  const sessionOnly = file.size > MAX_PERSIST_BYTES;
  return new Promise((resolve, reject) => {
    if (file.size > MAX_SETUP_FILE_BYTES) {
      reject(new Error(file.name + ' is larger than 25 MB.'));
      return;
    }
    if (sessionOnly) {
      resolve({
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        content: '',
        blob_url: URL.createObjectURL(file),
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      resolve({
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        content: String(reader.result ?? ''),
        blob_url: '',
      });
    reader.onerror = () => reject(new Error('Could not read ' + file.name + '.'));
    reader.readAsDataURL(file);
  });
}

export function filePreviewSrc(file: UploadedFile | null): string {
  if (!file) return '';
  return safeTrim(file.blob_url) || safeTrim(file.content);
}

/* ---------- Formatting helpers ---------- */

export function fmtFileSize(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

export function fmtSetupDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return date;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function fmtSetupDay(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return date;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function fmtSetupTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  if (!h && !m) return time;
  const hour = h || 0;
  const suffix = hour < 12 ? 'AM' : 'PM';
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return display + ':' + String(m || 0).padStart(2, '0') + ' ' + suffix;
}

/* ---------- 7-day rolling week ---------- */

export function rollingWeekDates(startDate: string): string[] {
  const [y, m, d] = startDate.split('-').map(Number);
  if (!y || !m || !d) return [];
  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const day = new Date(y, m - 1, d + i);
    const iso =
      day.getFullYear() +
      '-' +
      String(day.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(day.getDate()).padStart(2, '0');
    dates.push(iso);
  }
  return dates;
}

/* ---------- Checklist (6 steps) ---------- */

export interface ChecklistStep {
  key: 'identity' | 'geo' | 'id_selfie' | 'photos' | 'videos' | 'schedule';
  number: number;
  title: string;
  teaser: string;
  cta: string;
}

export function checklistSteps(): ChecklistStep[] {
  return [
    {
      key: 'identity',
      number: 1,
      title: 'Preferred Stage Name & Username',
      teaser: 'Pick the name and @handle your fans will know you by',
      cta: 'Save My Name',
    },
    {
      key: 'geo',
      number: 2,
      title: 'Country & Geo-Blocking Privacy',
      teaser: 'Choose your country and pick regions to keep private',
      cta: 'Save Privacy Settings',
    },
    {
      key: 'id_selfie',
      number: 3,
      title: 'ID Document & Selfie Photo',
      teaser: 'Upload your government ID (front & back) and a quick verification selfie',
      cta: 'Save My Documents',
    },
    {
      key: 'photos',
      number: 4,
      title: 'Starter Photos (15 Photos)',
      teaser: 'Upload 15 starter photos — they sync straight into your Vault',
      cta: 'Save My Photos',
    },
    {
      key: 'videos',
      number: 5,
      title: 'Starter Videos (SFW — 15 Videos)',
      teaser: 'Upload 15 safe-for-work clips — they sync straight into your Vault',
      cta: 'Save My Videos',
    },
    {
      key: 'schedule',
      number: 6,
      title: 'Book Your Weekly Schedule',
      teaser: 'Book streaming times across your rolling 7-day week',
      cta: 'Save My Schedule',
    },
  ];
}

export interface StepStatus {
  done: boolean;
  detail: string;
}

export function stepStatus(key: string, state: ModelOnboardingState | null): StepStatus {
  if (!state) return { done: false, detail: '' };
  switch (key) {
    case 'identity': {
      const stageName = safeTrim(state.stage_name);
      const handle = safeTrim(state.handle);
      if (stageName && handle) return { done: true, detail: stageName + ' · ' + handle };
      return { done: false, detail: '' };
    }
    case 'geo': {
      const country = safeTrim(state.country);
      if (!country) return { done: false, detail: '' };
      const regions = state.geo_regions ?? [];
      return {
        done: true,
        detail: country + (regions.length > 0 ? ' · ' + regions.length + ' geo-blocked' : ''),
      };
    }
    case 'id_selfie': {
      const front = state.id_document_front !== null;
      const selfie = state.verification_selfie !== null;
      const done = front && selfie;
      if (!done) return { done: false, detail: '' };
      const docs: string[] = ['ID'];
      if (state.id_document_back) docs.push('ID back');
      docs.push('Selfie');
      return { done: true, detail: docs.join(' + ') };
    }
    case 'photos': {
      const count = (state.photos ?? []).length;
      return {
        done: count >= STARTER_PHOTO_TARGET,
        detail: count > 0 ? count + ' / ' + STARTER_PHOTO_TARGET + ' uploaded' : '',
      };
    }
    case 'videos': {
      const count = (state.videos ?? []).length;
      return {
        done: count >= STARTER_VIDEO_TARGET,
        detail: count > 0 ? count + ' / ' + STARTER_VIDEO_TARGET + ' uploaded' : '',
      };
    }
    case 'schedule': {
      const booked = (state.booked_days ?? []).length;
      return {
        done: booked >= 7,
        detail: booked > 0 ? booked + ' of 7 days booked' : '',
      };
    }
    default:
      return { done: false, detail: '' };
  }
}

/* ---------- Cross-app sync on submit ---------- */

export const ONBOARDING_VAULT_PLATFORM = 'Onboarding Starter';
export const ONBOARDING_BOOKING_NOTE = 'Onboarding weekly schedule';

export function submitOnboarding(creatorId: string, state: ModelOnboardingState): ModelOnboardingState | null {
  const now = new Date().toISOString();
  const saved = saveModelOnboarding(creatorId, { ...state, submitted: true });
  if (!saved) return null;
  if (creatorId === SANDBOX_CREATOR_ID) return saved;

  /* 1. Model Settings profile + privacy (Settings stays the live source
        afterwards, so later edits there win — bi-directional by key). */
  const profile = loadProfile(creatorId);
  saveProfile(creatorId, {
    ...profile,
    stageName: safeTrim(saved.stage_name) || profile.stageName,
    preferredHandle: safeTrim(saved.handle) || profile.preferredHandle,
    country: safeTrim(saved.country) || profile.country,
  });
  const privacy = loadPrivacy(creatorId);
  const regions = Array.isArray(saved.geo_regions) ? saved.geo_regions : [];
  savePrivacy(creatorId, {
    ...privacy,
    blockedRegions: regions.length > 0 ? regions : privacy.blockedRegions,
  });

  /* 2. Streaming vault: replace previous onboarding-starter items, add current. */
  const existingContent = loadStreamContent(creatorId).filter(
    (item) => item.platform !== ONBOARDING_VAULT_PLATFORM
  );
  const vaultItems = [
    ...existingContent,
    ...(saved.photos ?? []).map((file) => ({
      id: newId(),
      platform: ONBOARDING_VAULT_PLATFORM,
      folder: 'sfw_photos' as const,
      kind: 'photo' as const,
      name: safeTrim(file.name),
      size: file.size,
      src: safeTrim(file.blob_url) || safeTrim(file.content),
      persisted: !safeTrim(file.blob_url),
      created_at: now,
    })),
    ...(saved.videos ?? []).map((file) => ({
      id: newId(),
      platform: ONBOARDING_VAULT_PLATFORM,
      folder: 'sfw_videos' as const,
      kind: 'video' as const,
      name: safeTrim(file.name),
      size: file.size,
      src: safeTrim(file.blob_url) || safeTrim(file.content),
      persisted: !safeTrim(file.blob_url),
      created_at: now,
    })),
  ];
  saveStreamContent(creatorId, vaultItems);

  /* 3. Streaming bookings: replace previous onboarding bookings, add the 7 days. */
  const existingBookings = (loadBookings(creatorId) ?? []).filter(
    (booking) => safeTrim(booking.note) !== ONBOARDING_BOOKING_NOTE
  );
  const bookedDays = Array.isArray(saved.booked_days) ? saved.booked_days : [];
  const platformList = [
    ...(saved.streaming_platforms ?? []),
    ...(safeTrim(saved.streaming_other) ? [safeTrim(saved.streaming_other)] : []),
  ];
  const newBookings = bookedDays.map((day) => {
    const timestamp = new Date().toISOString();
    return {
      id: newId(),
      platforms: platformList,
      weekday: (fmtSetupDay(day.date).split(',')[0] ?? day.date),
      date: day.date,
      start: day.start,
      end: day.end,
      note: ONBOARDING_BOOKING_NOTE,
      status: 'Confirmed' as const,
      origin: 'onboarding' as const,
      request: null,
      shift_id: '',
      created_at: timestamp,
      updated_at: timestamp,
    };
  });
  saveBookings(creatorId, [...existingBookings, ...newBookings]);

  /* 4. Admin schedule: mirror the 7 shifts into the schedule_shifts table. */
  const existingShifts = readTable<Record<string, unknown>>('schedule_shifts').filter(
    (shift) =>
      !(safeTrim(asRecord(shift).creator_id) === creatorId &&
        safeTrim(asRecord(shift).notes) === ONBOARDING_BOOKING_NOTE)
  );
  const newShifts = bookedDays.map((day) => ({
    id: newId(),
    creator_id: creatorId,
    shift_date: day.date,
    start_time: day.start,
    end_time: day.end,
    category: 'streaming',
    platform: ONBOARDING_VAULT_PLATFORM,
    notes: ONBOARDING_BOOKING_NOTE,
    status: 'Scheduled',
    created_at: now,
    updated_at: now,
  }));
  writeTable('schedule_shifts', [...existingShifts, ...newShifts]);

  /* 5. Roster: mark this model 100% onboarded on the Admin Dashboard. */
  const creators = readTable<Record<string, unknown>>('creators').map((row) =>
    safeTrim(asRecord(row).id) === creatorId ? { ...asRecord(row), onboarding_progress: 100 } : row
  );
  writeTable('creators', creators);

  return saved;
}
