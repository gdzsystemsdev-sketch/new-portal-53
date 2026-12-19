/* Local-only data layer for the Model Streaming page.
   Bookings, gallery media, ideas, info, and space selections persist under
   minicookies_streaming_* keys, scoped per active creator. Custom streaming
   platforms come from the shared minicookies_platform_config key. Zero
   Supabase calls, zero network requests. */

import {
  readKV as readJSON,
  writeKV as writeJSON,
  readTable,
  writeTable,
} from '@/lib/snapshotStore';
import { safeArr, safeObj, safeTrim } from '@/lib/strings';
import { platformRosterForModel } from '@/lib/platformStore';

/* ---------- Storage helpers (per active creator) ---------- */

function storageKey(creatorId: string, name: string): string {
  return 'minicookies_streaming_' + creatorId + '_' + name;
}

/* ---------- Streaming platforms (fixed + shared local config) ---------- */

export const FIXED_STREAMING_PLATFORMS = ['Stripchat', 'Chaturbate', 'MyFreeCams'];

export function loadStreamingPlatforms(creatorId: string): string[] {
  return platformRosterForModel(creatorId, 'streaming');
}

/* ---------- Bookings ---------- */

export type BookingStatus = 'Confirmed' | 'Cancel Requested' | 'Reschedule Requested' | 'Cancelled';
export type BookingOrigin = 'model' | 'onboarding' | 'admin';

export interface BookingChangeRequest {
  kind: 'cancel' | 'reschedule';
  reason: string;
  proposed_date: string;
  proposed_start: string;
  proposed_end: string;
  requested_at: string;
}

export interface StreamBooking {
  id: string;
  platforms: string[];
  weekday: string;
  date: string;
  start: string;
  end: string;
  note: string;
  status: BookingStatus;
  origin: BookingOrigin;
  request: BookingChangeRequest | null;
  /** Set when the booking lives in the admin schedule_shifts table. */
  shift_id: string;
  created_at: string;
  updated_at: string;
}

function normalizePlatforms(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => (typeof entry === 'string' ? safeTrim(entry) : ''))
    .filter((entry) => entry.length > 0);
}

export function normalizeBooking(raw: unknown): StreamBooking | null {
  const row = safeObj(raw);
  const id = safeTrim(row.id);
  const date = safeTrim(row.date);
  if (!id || !date) return null;

  const reqRaw = safeObj(row.request);
  const reqKind = safeTrim(reqRaw.kind);
  const request: BookingChangeRequest | null =
    reqKind === 'cancel' || reqKind === 'reschedule'
      ? {
          kind: reqKind,
          reason: safeTrim(reqRaw.reason),
          proposed_date: safeTrim(reqRaw.proposed_date),
          proposed_start: safeTrim(reqRaw.proposed_start),
          proposed_end: safeTrim(reqRaw.proposed_end),
          requested_at: safeTrim(reqRaw.requested_at),
        }
      : null;

  const statusRaw = safeTrim(row.status);
  const status: BookingStatus =
    request?.kind === 'cancel'
      ? 'Cancel Requested'
      : request?.kind === 'reschedule'
        ? 'Reschedule Requested'
        : statusRaw === 'Cancelled'
          ? 'Cancelled'
          : 'Confirmed';

  const originRaw = safeTrim(row.origin);
  const origin: BookingOrigin =
    originRaw === 'admin' ? 'admin' : originRaw === 'onboarding' ? 'onboarding' : 'model';

  return {
    id,
    platforms: normalizePlatforms(row.platforms),
    weekday: safeTrim(row.weekday) || weekdayFromDate(date),
    date,
    start: safeTrim(row.start) || '00:00',
    end: safeTrim(row.end) || '00:00',
    note: safeTrim(row.note),
    status,
    origin,
    request,
    shift_id: safeTrim(row.shift_id),
    created_at: safeTrim(row.created_at),
    updated_at: safeTrim(row.updated_at),
  };
}

export function loadBookings(creatorId: string): StreamBooking[] {
  const raw = readJSON<unknown>(storageKey(creatorId, 'bookings'), []);
  return (Array.isArray(raw) ? raw : [])
    .map(normalizeBooking)
    .filter((booking): booking is StreamBooking => booking !== null && booking.status !== 'Cancelled');
}

export function saveBookings(creatorId: string, bookings: StreamBooking[]): boolean {
  return writeJSON(storageKey(creatorId, 'bookings'), bookings);
}

export function sortBookings(bookings: StreamBooking[]): StreamBooking[] {
  return bookings
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
}

/* ---------- Unified bookings (single source of truth) ----------
   Merges the model's own bookings (Book a Stream + onboarding weekly
   schedule) with admin-created streaming shifts from schedule_shifts, so
   every portal surface reads the same list. Admin shifts that mirror an
   existing model booking (same date + start + end, e.g. the onboarding
   mirror) are de-duplicated. Always sorted startDateTime ascending. */

export function loadUnifiedBookings(creatorId: string): StreamBooking[] {
  const unified = loadBookings(creatorId);
  const shifts = readTable<Record<string, unknown>>('schedule_shifts').filter((shift) => {
    const row = safeObj(shift);
    return safeTrim(row.creator_id) === creatorId && safeTrim(row.category) === 'streaming';
  });
  for (const shift of shifts) {
    const row = safeObj(shift);
    const shiftId = safeTrim(row.id);
    const date = safeTrim(row.shift_date);
    if (!shiftId || !date) continue;
    const start = safeTrim(row.start_time);
    const end = safeTrim(row.end_time);
    if (unified.some((b) => b.date === date && b.start === start && b.end === end)) continue;
    const booking = normalizeBooking({
      id: 'shift-' + shiftId,
      shift_id: shiftId,
      origin: 'admin',
      platforms: [safeTrim(row.platform)].filter(Boolean),
      weekday: weekdayFromDate(date),
      date,
      start,
      end,
      note: safeTrim(row.notes),
      request: safeObj(row.booking_request),
      created_at: safeTrim(row.created_at),
      updated_at: safeTrim(row.updated_at),
    });
    if (booking) unified.push(booking);
  }
  return sortBookings(unified);
}

/* ---------- Cancel / reschedule requests (model -> admin) ----------
   The model can never cancel or move a stream directly. A request is stored
   on the booking (or, for admin-created shifts, on the shift row) and only
   an admin approval executes the actual change. */

function updateShiftRow(shiftId: string, patch: (row: Record<string, unknown>) => Record<string, unknown> | null): boolean {
  const rows = readTable<Record<string, unknown>>('schedule_shifts');
  const next: Record<string, unknown>[] = [];
  let touched = false;
  for (const shift of rows) {
    const row = safeObj(shift);
    if (safeTrim(row.id) !== shiftId) {
      next.push(row);
      continue;
    }
    touched = true;
    const patched = patch(row);
    if (patched) next.push(patched);
  }
  if (!touched) return false;
  writeTable('schedule_shifts', next);
  return true;
}

export function requestBookingChange(
  creatorId: string,
  booking: StreamBooking,
  request: BookingChangeRequest
): boolean {
  if (booking.origin === 'admin' && booking.shift_id) {
    return updateShiftRow(booking.shift_id, (row) => ({
      ...row,
      booking_request: request,
      updated_at: new Date().toISOString(),
    }));
  }
  const updated = loadBookings(creatorId).map((b) =>
    b.id === booking.id
      ? {
          ...b,
          status: request.kind === 'cancel' ? ('Cancel Requested' as const) : ('Reschedule Requested' as const),
          request,
          updated_at: new Date().toISOString(),
        }
      : b
  );
  return saveBookings(creatorId, updated);
}

export function resolveBookingRequest(
  creatorId: string,
  booking: StreamBooking,
  approve: boolean
): boolean {
  const request = booking.request;
  if (!request) return false;

  if (booking.origin === 'admin' && booking.shift_id) {
    if (!approve) {
      return updateShiftRow(booking.shift_id, (row) => {
        const rest = { ...row };
        delete rest.booking_request;
        return { ...rest, updated_at: new Date().toISOString() };
      });
    }
    if (request.kind === 'cancel') {
      return updateShiftRow(booking.shift_id, () => null);
    }
    return updateShiftRow(booking.shift_id, (row) => ({
      ...row,
      shift_date: request.proposed_date || safeTrim(row.shift_date),
      start_time: request.proposed_start || safeTrim(row.start_time),
      end_time: request.proposed_end || safeTrim(row.end_time),
      updated_at: new Date().toISOString(),
    }));
  }

  const own = loadBookings(creatorId);
  if (!approve) {
    return saveBookings(
      creatorId,
      own.map((b) =>
        b.id === booking.id
          ? { ...b, status: 'Confirmed' as const, request: null, updated_at: new Date().toISOString() }
          : b
      )
    );
  }
  if (request.kind === 'cancel') {
    return saveBookings(creatorId, own.filter((b) => b.id !== booking.id));
  }
  return saveBookings(
    creatorId,
    own.map((b) => {
      if (b.id !== booking.id) return b;
      const date = request.proposed_date || b.date;
      return {
        ...b,
        date,
        start: request.proposed_start || b.start,
        end: request.proposed_end || b.end,
        weekday: weekdayFromDate(date),
        status: 'Confirmed' as const,
        request: null,
        updated_at: new Date().toISOString(),
      };
    })
  );
}

/* ---------- Content folders ---------- */

export const STREAM_FOLDERS = [
  'sfw_photos',
  'nsfw_photos',
  'sfw_videos',
  'nsfw_videos',
  'club_content',
] as const;
export type StreamFolderKey = (typeof STREAM_FOLDERS)[number];

export const FOLDER_TITLE: Record<StreamFolderKey, string> = {
  sfw_photos: 'SFW Photos',
  nsfw_photos: 'NSFW Photos',
  sfw_videos: 'SFW Videos',
  nsfw_videos: 'NSFW Videos',
  club_content: 'My Club / Subscription Content',
};

export interface ContentItem {
  id: string;
  platform: string;
  folder: StreamFolderKey;
  kind: 'photo' | 'video';
  name: string;
  size: number;
  src: string;
  persisted: boolean;
  created_at: string;
}

export function loadContent(creatorId: string): ContentItem[] {
  return readJSON<ContentItem[]>(storageKey(creatorId, 'content'), []);
}

export function saveContent(creatorId: string, items: ContentItem[]): boolean {
  return writeJSON(storageKey(creatorId, 'content'), items.filter((i) => i.persisted));
}

/* Files above this size are kept as session-only previews (object URLs) so
   browser storage never overflows. Small files persist as data URLs. */
export const MAX_PERSIST_BYTES = 2.5 * 1024 * 1024;

export interface ReadMediaResult {
  kind: 'photo' | 'video';
  name: string;
  size: number;
  src: string;
  persisted: boolean;
}

export function readMediaFile(file: File): Promise<ReadMediaResult> {
  const kind: 'photo' | 'video' = file.type.startsWith('video') ? 'video' : 'photo';
  return new Promise((resolve) => {
    if (file.size > MAX_PERSIST_BYTES) {
      resolve({ kind, name: file.name, size: file.size, src: URL.createObjectURL(file), persisted: false });
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      resolve({ kind, name: file.name, size: file.size, src: String(reader.result ?? ''), persisted: true });
    reader.onerror = () =>
      resolve({ kind, name: file.name, size: file.size, src: URL.createObjectURL(file), persisted: false });
    reader.readAsDataURL(file);
  });
}

/* ---------- Coaching copy per sub-folder ---------- */

export interface FolderGuide {
  short: string;
  checklist: string[];
  detailed: string[];
}

export const FOLDER_GUIDE: Record<StreamFolderKey, FolderGuide> = {
  sfw_photos: {
    short: 'Clean, cute, fully-clothed photos for your profile, socials, and teaser posts.',
    checklist: [
      'Soft, even lighting — face a window or ring light',
      'Smile or playful expression, eyes to camera',
      'Tidy background with nothing distracting behind you',
      'Chest-up and half-body framing both work great',
      'Sharp and in focus — avoid blurry photos',
    ],
    detailed: [
      'Why we ask for these: SFW photos are the first thing a visitor sees on your profile, socials, and preview tiles. They set the tone of your brand before anything else is shown.',
      'How it converts: Profiles with warm, well-lit SFW photos get followed and revisited far more often. Fans who feel they "know" you stay longer and come back session after session.',
      'Why fans tip for it: A polished free teaser builds trust. Once fans trust the quality of your free content, they are far more willing to unlock and tip for the premium sets.',
    ],
  },
  nsfw_photos: {
    short: 'Premium photo sets that stay behind the paywall — teasing, flattering, and high quality.',
    checklist: [
      'Flattering angles — experiment and keep only the best',
      'Consistent lighting so a set of 10+ feels cohesive',
      'Variety: close-ups, full-body, and different outfits',
      'Check framing — everything you want shown is in shot',
      'Quality over quantity: 10 great shots beat 30 average ones',
    ],
    detailed: [
      'Why we ask for these: NSFW photo sets are your premium catalogue. They are sold as unlocked sets, tip incentives, and bundle deals, so variety inside each set directly raises its value.',
      'How it converts: Sets with clear variety (outfits, angles, moods) sell repeatedly instead of once. Regular drops keep your page in fans’ feeds and drive renewals.',
      'Why fans buy it: Fans pay for exclusivity and personality — a set that feels personal and made just for them outperforms generic content every time.',
    ],
  },
  sfw_videos: {
    short: 'Short fully-clothed clips — teasers, VIP previews, and social cross-post material.',
    checklist: [
      'Keep clips 15–60 seconds — short clips get watched fully',
      'Good light and steady camera (tripod or stable surface)',
      'Hook in the first 3 seconds so viewers keep watching',
      'End with a tease of what the premium version contains',
      'Check audio — background noise kills a clip',
    ],
    detailed: [
      'Why we ask for these: Short SFW videos are your reach multipliers. They loop on socials, warm up the room before streams, and give fence-sitters a reason to click through.',
      'How it converts: A viewer who watches a full teaser clip arrives pre-sold. Teasers that end on an unresolved moment push curious fans straight to your premium folders.',
      'Why fans pay for it: Motion builds connection in a way photos cannot. Fans who feel your energy in a teaser video convert to paid content at a much higher rate.',
    ],
  },
  nsfw_videos: {
    short: 'Your premium video catalogue — the content fans unlock, tip for, and come back to rewatch.',
    checklist: [
      'Shoot in takes: build a small shot list before recording',
      'Front-load variety — a 3–5 minute clip should never feel static',
      'Light and frame every take; re-shoot anything sloppy',
      'Name files clearly so vault organization stays easy',
      'Review every clip before adding it to the folder',
    ],
    detailed: [
      'Why we ask for these: Premium videos are the highest-value item in your vault. They anchor PPV sales, drive VIP sign-ups, and are the content fans renew subscriptions to keep access to.',
      'How it converts: One well-produced video outearns five rushed ones. Fans who pay once and feel the quality was worth it become repeat buyers without extra selling.',
      'Why fans buy it: Video feels personal and exclusive — the closest thing to spending time with you. Fans pay for that feeling, so production quality directly sets your price ceiling.',
    ],
  },
  club_content: {
    short: 'Exclusive drops for your club / subscriber members — the reason they keep paying monthly.',
    checklist: [
      'Members-first: this content should never appear anywhere else',
      'Post on a predictable rhythm so renewals feel justified',
      'Mix formats: photos, clips, voice notes, behind-the-scenes',
      'Reference member names or requests to keep it personal',
      'Label everything clearly — members notice sloppy organization',
    ],
    detailed: [
      'Why we ask for these: Club content is your recurring-revenue engine. Members renew when the folder keeps moving — a stale club folder is the number one reason subscribers cancel.',
      'How it converts: Exclusivity plus consistency is the whole formula. Members who get something new every week renew automatically and upgrade to bigger tiers.',
      'Why fans pay for it: Membership is belonging, not just content. Personal touches — using their name, honoring their requests — turn a subscription into loyalty.',
    ],
  },
};

/* ---------- Stream ideas (categorized; starts empty — admin and model add their own) ---------- */

export const IDEA_CATEGORIES = [
  { key: 'themes', label: 'Room Themes' },
  { key: 'goals', label: 'Tip Menu & Goals' },
  { key: 'toys', label: 'Interactive Toy Prompts' },
] as const;
export type IdeaCategory = (typeof IDEA_CATEGORIES)[number]['key'];

export interface StreamIdea {
  id: string;
  category: IdeaCategory;
  title: string;
  details: string;
  source?: 'agency' | 'model';
  createdAt?: string;
  updatedAt?: string;
}

export function loadIdeas(creatorId: string): StreamIdea[] {
  const raw = readJSON<unknown>(storageKey(creatorId, 'ideas'), null);
  return safeArr(raw, (entry) => ({
    id: safeTrim(entry.id),
    category: normalizeCategory(entry.category),
    title: safeTrim(entry.title),
    details: safeTrim(entry.details),
    source: safeTrim(entry.source) === 'agency' ? ('agency' as const) : ('model' as const),
    createdAt: safeTrim(entry.createdAt),
    updatedAt: safeTrim(entry.updatedAt),
  })).filter((idea) => idea.id && idea.details);
}

export function saveIdeas(creatorId: string, ideas: StreamIdea[]): boolean {
  return writeJSON(storageKey(creatorId, 'ideas'), ideas);
}

/* Legacy idea ids were stored without a source; treat anything that is not an
   agency idea as the model's own so old saved ideas remain editable. */
export function isAgencyIdea(idea: StreamIdea): boolean {
  return idea.source === 'agency';
}

function normalizeCategory(value: unknown): IdeaCategory {
  const raw = safeTrim(value);
  const found = IDEA_CATEGORIES.find((cat) => cat.key === raw);
  return found ? found.key : 'themes';
}

/* ---------- My Info ---------- */

export interface StreamingInfo {
  stageName: string;
  timezone: string;
  languages: string;
  vibeTags: string;
  contactPref: string;
}

export const EMPTY_INFO: StreamingInfo = {
  stageName: '',
  timezone: '',
  languages: '',
  vibeTags: '',
  contactPref: '',
};

export const CONTACT_PREF_OPTIONS = ['WhatsApp', 'Telegram', 'Email', 'Phone Call'];

export function loadInfo(creatorId: string): StreamingInfo {
  return { ...EMPTY_INFO, ...readJSON<Partial<StreamingInfo>>(storageKey(creatorId, 'info'), {}) };
}

export function saveInfo(creatorId: string, info: StreamingInfo): boolean {
  return writeJSON(storageKey(creatorId, 'info'), info);
}

/* ---------- My Space & Outfits (selectable items, 4 categories) ---------- */

export type SpaceCategoryKey = 'tech' | 'toys' | 'room' | 'outfits';

export interface SpaceItem {
  id: string;
  label: string;
  status: 'ready' | 'setup';
}

export interface SpaceData {
  tech: SpaceItem[];
  toys: SpaceItem[];
  room: SpaceItem[];
  outfits: SpaceItem[];
  roomNotes: string;
}

export const EMPTY_SPACE: SpaceData = {
  tech: [],
  toys: [],
  room: [],
  outfits: [],
  roomNotes: '',
};

export const TECH_PRESETS = [
  'Phone',
  'Laptop + Webcam',
  'Ring Light',
  'Softbox Lighting',
  'External HD Mic',
  'High-Speed Wi-Fi',
];

export const TOY_PRESETS = [
  'Lovense Lush',
  'Lovense Domi',
  'Lovense Nora',
  'Lovense Hush',
  'Lovense Ferri',
];

export const ROOM_PRESETS = [
  'Cozy Bedroom / Bed',
  'LED / Neon Wall',
  'Clean Minimal Backdrop',
  'Natural Daylight Window',
  'Shower / Bath Setup',
];

export const OUTFIT_PRESETS = [
  'Lace Lingerie Set',
  'Oversized Tee / Cozy Look',
  'Bodysuit / Teddy',
  'Cosplay / Roleplay Outfit',
  'Stockings & Heels',
  'Gym / Athleisure Set',
  'Bikini / Swimwear',
];

export function loadSpace(creatorId: string): SpaceData {
  return { ...EMPTY_SPACE, ...readJSON<Partial<SpaceData>>(storageKey(creatorId, 'space'), {}) };
}

export function saveSpace(creatorId: string, space: SpaceData): boolean {
  return writeJSON(storageKey(creatorId, 'space'), space);
}

/* ---------- Date & time helpers ---------- */

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function isoFromDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + d;
}

export function weekdayFromDate(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return WEEKDAYS[0];
  return WEEKDAYS[(new Date(y, m - 1, d).getDay() + 6) % 7];
}

export function nextDateForWeekday(weekday: string): string {
  const target = WEEKDAYS.indexOf(weekday);
  const next = new Date();
  const current = (next.getDay() + 6) % 7;
  let diff = target - current;
  if (diff <= 0) diff += 7;
  next.setDate(next.getDate() + diff);
  return isoFromDate(next);
}

export function fmtTime12(time: string): string {
  const [h, m] = time.split(':').map(Number);
  const hour = h || 0;
  const suffix = hour < 12 ? 'AM' : 'PM';
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return display + ':' + String(m || 0).padStart(2, '0') + ' ' + suffix;
}

export function fmtDate(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return dateIso;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function fmtDurationHours(start: string, end: string): string {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const minutes = (eh || 0) * 60 + (em || 0) - ((sh || 0) * 60 + (sm || 0));
  if (minutes <= 0) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (m === 0) return h + 'h';
  if (h === 0) return m + 'm';
  return h + 'h ' + m + 'm';
}

export function fmtBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}
