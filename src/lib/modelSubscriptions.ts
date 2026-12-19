import { readKV as readJSON, writeKV as writeJSON } from '@/lib/snapshotStore';
import { platformRosterForModel } from '@/lib/platformStore';

export type MediaKind = 'photo' | 'video' | 'audio';

export interface MediaReadResult {
  kind: MediaKind;
  name: string;
  size: number;
  src: string;
  dataUrl?: string;
  persisted: boolean;
}

export type SubscriptionFolderKey =
  | 'feed_posts'
  | 'welcome_teasers'
  | 'soft_lingerie'
  | 'explicit_solo'
  | 'themed_roleplay'
  | 'voice_dirty_talk'
  | 'vips'
  | 'vips_photos'
  | 'vips_videos'
  | 'vips_custom'
  | 'vips_voice'
  | 'whales'
  | 'whales_photos'
  | 'whales_videos'
  | 'whales_custom'
  | 'whales_voice';

export type FolderGroup = 'wall' | 'ppv' | 'audio' | 'tier' | 'photos' | 'videos';

export interface FolderDefinition {
  key: SubscriptionFolderKey;
  title: string;
  group: FolderGroup;
  fanRequired: boolean;
  children?: FolderDefinition[];
}

export interface FolderGuide {
  short: string;
  checklist: string[];
  detailed: string[];
}

export interface SubscriptionContentItem {
  id: string;
  platform: string;
  folder: SubscriptionFolderKey;
  kind: MediaKind;
  name: string;
  size: number;
  src: string;
  dataUrl?: string;
  persisted: boolean;
  description: string;
  fanName: string;
  created_at: string;
}

export interface CustomFanOrder {
  id: string;
  fanName: string;
  platform: string;
  tier: 'VIP' | 'Whale';
  request: string;
  price: string;
  tag: string;
  dueDate: string;
  completed: boolean;
  created_at: string;
}

export type NoteCategory = 'My Boundaries & Limits' | 'Outfit & Look Updates' | 'General Notes';

export interface PageNote {
  id: string;
  category: string;
  customTag: string;
  title: string;
  body: string;
  created_at: string;
}

const STORAGE_PREFIX = 'minicookies_subscriptions_';
const MAX_PERSIST_BYTES = 2.5 * 1024 * 1024;

const tierChildren = (prefix: 'vips' | 'whales'): FolderDefinition[] => [
  { key: `${prefix}_photos`, title: 'Photos', group: 'photos', fanRequired: true },
  { key: `${prefix}_videos`, title: 'Videos', group: 'videos', fanRequired: true },
  { key: `${prefix}_custom`, title: 'Custom Content', group: 'videos', fanRequired: true },
  { key: `${prefix}_voice`, title: 'Voice Notes', group: 'audio', fanRequired: true },
];

export const SUBSCRIPTION_FOLDER_DEFINITIONS: FolderDefinition[] = [
  { key: 'feed_posts', title: 'Feed Posts (SFW / Teasers)', group: 'wall', fanRequired: false },
  { key: 'welcome_teasers', title: 'Welcome & Mass DM Teasers', group: 'wall', fanRequired: false },
  { key: 'soft_lingerie', title: 'Soft / Lingerie PPV Sets', group: 'ppv', fanRequired: false },
  { key: 'explicit_solo', title: 'Explicit / Solo PPV Sets', group: 'ppv', fanRequired: false },
  { key: 'themed_roleplay', title: 'Themed / Roleplay PPV Sets', group: 'ppv', fanRequired: false },
  { key: 'voice_dirty_talk', title: 'Voice Notes & Dirty Talk Audio', group: 'audio', fanRequired: false },
  { key: 'vips', title: 'VIPs', group: 'tier', fanRequired: true, children: tierChildren('vips') },
  { key: 'whales', title: 'Whales', group: 'tier', fanRequired: true, children: tierChildren('whales') },
];

const standardGuide = (short: string, checklist: string[], detail: string): FolderGuide => ({
  short,
  checklist,
  detailed: [
    detail,
    'Build the set in visible steps: start clothed, add a styling or outfit change, then move toward the promised final tier. Clear progression gives chatters several natural moments to sell.',
    'Higher-priced unlocks work best when the fan understands what is different about the next step. Keep the description specific, the delivery personal, and every boundary explicit.',
  ],
});

const tierGuide = (title: string): FolderGuide => standardGuide(
  `${title} content is private, labelled, and never resold to the wrong fan. Keep each file tied to the exact request and agreed boundary.`,
  ['Use the fan name or username on every upload', 'Keep a clear outfit and escalation note for the chatter', 'Record steady framing, clean audio, and a deliberate ending'],
  `A ${title.toLowerCase()} folder protects the value of one-to-one attention. When a fan unlocks a higher tier, they are buying specificity, privacy, and reliable follow-through rather than only a file.`,
);

export const FOLDER_GUIDES: Record<SubscriptionFolderKey, FolderGuide> = {
  feed_posts: standardGuide('A welcoming public-facing vault for SFW feed posts and light teasers that start conversations.', ['Lead with a clean, bright frame and one clear hook', 'Keep outfits SFW or suggestive without giving away the paid set', 'Use 8–20 second clips when motion adds context'], 'Free content should create curiosity, not complete the story. A consistent teaser rhythm gives chatters a reason to start a conversation and a clear bridge into the first paid step.'),
  welcome_teasers: standardGuide('Save first-impression images, welcome clips, and mass-DM teasers that feel personal at scale.', ['Use an open expression and direct eye contact', 'Show the first outfit step before the premium reveal', 'Keep video teasers under 30 seconds with a clear call to reply'], 'Welcome content is the first rung of the buying ladder. A short, specific teaser makes the next paid message feel like a natural invitation instead of a sudden sales pitch.'),
  soft_lingerie: standardGuide('Soft, polished PPV sets with a clear lingerie progression and an easy first unlock.', ['Shoot 5–8 frames from clothed to lingerie to a confident final pose', 'Change one visual detail at each step so the set feels progressive', 'Keep teaser clips 30–90 seconds and full set clips focused'], 'Soft sets convert well as an approachable first paid tier. The fan can see the journey, understand what the next unlock contains, and choose to continue without feeling rushed.'),
  explicit_solo: standardGuide('Full solo PPV sets where the paid value is obvious, organized, and intentionally paced.', ['Plan 6–10 photos or clips with a visible outfit escalation', 'Use consistent framing before changing the final scene or pose', 'Keep longer videos around 2–5 minutes with a strong opening'], 'A structured solo set creates multiple purchase moments. Each step answers the fan’s curiosity while preserving a meaningful reason to unlock the next, higher-priced tier.'),
  themed_roleplay: standardGuide('Story-led PPV sets that use a character, outfit, or scenario to make the full bundle memorable.', ['Start with a clothed character introduction and prop detail', 'Escalate wardrobe and mood in three or more clear stages', 'Use 2–6 minute clips when the story needs room to breathe'], 'Theme gives the fan a reason to buy the whole sequence, not just one image. Narrative continuity makes a larger bundle feel intentional and gives chatters language for each upsell.'),
  voice_dirty_talk: standardGuide('Personal voice notes and dirty-talk audio with clear pacing, tone, and a natural finish.', ['Record a warm opener before moving into the requested mood', 'Use a quiet room and keep the phone close enough for clean sound', 'Aim for 30 seconds to 3 minutes unless the request says otherwise'], 'Audio feels highly personal because the fan hears timing and tone directly. A short preview can open the conversation, while a more tailored recording justifies a higher unlock.'),
  vips: tierGuide('VIP'),
  vips_photos: tierGuide('VIP photo'),
  vips_videos: tierGuide('VIP video'),
  vips_custom: tierGuide('VIP custom'),
  vips_voice: tierGuide('VIP voice'),
  whales: tierGuide('Whale'),
  whales_photos: tierGuide('Whale photo'),
  whales_videos: tierGuide('Whale video'),
  whales_custom: tierGuide('Whale custom'),
  whales_voice: tierGuide('Whale voice'),
};

function storageKey(creatorId: string, name: string): string {
  return `${STORAGE_PREFIX}${creatorId}_${name}`;
}

function restoreObjectUrl(dataUrl: string): string {
  const [meta, body] = dataUrl.split(',', 2);
  const mime = meta.match(/data:([^;]+)/)?.[1] ?? 'application/octet-stream';
  const binary = atob(body ?? '');
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type: mime }));
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `id-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

export function readMediaFile(file: File): Promise<MediaReadResult> {
  const kind: MediaKind = file.type.startsWith('video') ? 'video' : file.type.startsWith('audio') ? 'audio' : 'photo';
  return new Promise((resolve) => {
    const sessionUrl = URL.createObjectURL(file);
    if (file.size > MAX_PERSIST_BYTES) {
      resolve({ kind, name: file.name, size: file.size, src: sessionUrl, persisted: false });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      resolve({ kind, name: file.name, size: file.size, src: restoreObjectUrl(dataUrl), dataUrl, persisted: true });
      URL.revokeObjectURL(sessionUrl);
    };
    reader.onerror = () => resolve({ kind, name: file.name, size: file.size, src: sessionUrl, persisted: false });
    reader.readAsDataURL(file);
  });
}

export function loadSubscriptionPlatforms(creatorId: string): string[] {
  return platformRosterForModel(creatorId, 'subscription');
}

function restoreMediaRecords<T extends { src?: string; dataUrl?: string }>(records: T[]): T[] {
  return records.map((record) => ({ ...record, src: record.dataUrl ? restoreObjectUrl(record.dataUrl) : record.src }));
}

export function loadContent(creatorId: string): SubscriptionContentItem[] {
  const saved = readJSON<SubscriptionContentItem[]>(storageKey(creatorId, 'content'), []);
  return restoreMediaRecords(saved.filter((item) => item.dataUrl || item.src));
}

export function saveContent(creatorId: string, items: SubscriptionContentItem[]): boolean {
  return writeJSON(storageKey(creatorId, 'content'), items.map((item) => {
    const { src, ...savedItem } = item;
    void src;
    return savedItem;
  }));
}

export function loadOrders(creatorId: string): CustomFanOrder[] {
  return readJSON<CustomFanOrder[]>(storageKey(creatorId, 'orders'), []);
}

export function saveOrders(creatorId: string, orders: CustomFanOrder[]): boolean {
  return writeJSON(storageKey(creatorId, 'orders'), orders);
}

export function loadNotes(creatorId: string): PageNote[] {
  return readJSON<PageNote[]>(storageKey(creatorId, 'notes'), []);
}

export function saveNotes(creatorId: string, notes: PageNote[]): boolean {
  return writeJSON(storageKey(creatorId, 'notes'), notes);
}

export function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
