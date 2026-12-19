export type MediaKind = 'photo' | 'video' | 'audio';

export interface MediaReadResult {
  kind: MediaKind;
  name: string;
  size: number;
  src: string;
  dataUrl?: string;
  persisted: boolean;
}

export interface OffPlatformContentItem {
  id: string;
  platform: string;
  folder: OffPlatformFolderKey;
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

export interface LiveUpdate {
  id: string;
  text: string;
  src?: string;
  dataUrl?: string;
  created_at: string;
}

export interface ChatterNote {
  id: string;
  title: string;
  body: string;
  created_at: string;
}

export interface OffPlatformCall {
  id: string;
  fanName: string;
  platform: string;
  date: string;
  time: string;
  duration: string;
  notes: string;
  completed: boolean;
  created_at: string;
}

export interface PersonalIdea {
  id: string;
  title: string;
  body: string;
  kind: 'Photo' | 'Video' | 'Voice note' | 'Other';
  created_at: string;
}

export interface FolderGuide {
  short: string;
  checklist: string[];
  detailed: string[];
}

export interface FolderDefinition {
  key: OffPlatformFolderKey;
  title: string;
  group: 'photos' | 'videos' | 'audio' | 'tier';
  fanRequired: boolean;
  children?: FolderDefinition[];
}

export const OFF_PLATFORM_FOLDER_DEFINITIONS: FolderDefinition[] = [
  { key: 'morning_photos', title: 'Morning Selfies / Photos', group: 'photos', fanRequired: false },
  { key: 'daily_photos', title: 'Daily Selfies / Photos', group: 'photos', fanRequired: false },
  { key: 'night_photos', title: 'Night Time Selfies / Photos', group: 'photos', fanRequired: false },
  { key: 'lifestyle_photos', title: 'Lifestyle Photos', group: 'photos', fanRequired: false },
  { key: 'morning_videos', title: 'Morning Selfies / Videos', group: 'videos', fanRequired: false },
  { key: 'daily_videos', title: 'Daily Selfies / Videos', group: 'videos', fanRequired: false },
  { key: 'night_videos', title: 'Night Time Selfies / Videos', group: 'videos', fanRequired: false },
  { key: 'lifestyle_videos', title: 'Lifestyle Videos', group: 'videos', fanRequired: false },
  { key: 'voice_notes', title: 'Voice Notes', group: 'audio', fanRequired: false },
  {
    key: 'vips',
    title: 'VIPs',
    group: 'tier',
    fanRequired: true,
    children: [
      { key: 'vips_photos', title: 'Photos', group: 'photos', fanRequired: true },
      { key: 'vips_videos', title: 'Videos', group: 'videos', fanRequired: true },
      { key: 'vips_custom', title: 'Custom Content', group: 'videos', fanRequired: true },
      { key: 'vips_voice_notes', title: 'Voice Notes', group: 'audio', fanRequired: true },
    ],
  },
  {
    key: 'whales',
    title: 'Whales',
    group: 'tier',
    fanRequired: true,
    children: [
      { key: 'whales_photos', title: 'Photos', group: 'photos', fanRequired: true },
      { key: 'whales_videos', title: 'Videos', group: 'videos', fanRequired: true },
      { key: 'whales_custom', title: 'Custom Content', group: 'videos', fanRequired: true },
      { key: 'whales_voice_notes', title: 'Voice Notes', group: 'audio', fanRequired: true },
    ],
  },
];

export type OffPlatformFolderKey =
  | 'morning_photos'
  | 'daily_photos'
  | 'night_photos'
  | 'lifestyle_photos'
  | 'morning_videos'
  | 'daily_videos'
  | 'night_videos'
  | 'lifestyle_videos'
  | 'voice_notes'
  | 'vips'
  | 'vips_photos'
  | 'vips_videos'
  | 'vips_custom'
  | 'vips_voice_notes'
  | 'whales'
  | 'whales_photos'
  | 'whales_videos'
  | 'whales_custom'
  | 'whales_voice_notes';

const GUIDE_BASE: FolderGuide = {
  short: 'Keep this content natural, warm, and easy to send in a one-to-one chat.',
  checklist: [
    'Use natural framing and a relaxed, phone-camera point of view',
    'Face a window or soft lamp so your face and details are easy to see',
    'Keep the background tidy but lived-in so it feels personal',
    'Choose a clear, authentic moment instead of an overly polished pose',
  ],
  detailed: [
    'Why this works: off-platform content feels like a private check-in rather than a public post, so small everyday moments create closeness.',
    'How it fits the funnel: use a light, personal preview to start conversation, then follow up with a more specific piece that matches what the chatter has shown interest in.',
    'Why fans buy it: fans pay for attention that feels made for them. A clear description helps you remember the moment and makes the next message feel intentional.',
  ],
};

function guide(short: string, detailed: string[]): FolderGuide {
  return { ...GUIDE_BASE, short, detailed };
}

export const FOLDER_GUIDES: Record<OffPlatformFolderKey, FolderGuide> = {
  morning_photos: guide('Soft, just-woke-up photos that open the day with warmth and personality.', [
    'Why this works: a morning image gives chatters a simple reason to say good morning and makes the relationship feel part of your daily routine.',
    'How it fits the funnel: send a casual preview first, ask about their morning, and let their reply guide whether you offer a more personal set.',
    'Why fans buy it: fans value access to an unhurried, private moment more than perfect production. Authenticity makes the content feel exclusive.',
  ]),
  daily_photos: guide('Frequent everyday selfies that keep a conversation active between larger content drops.', [
    'Why this works: a steady rhythm keeps your name familiar without making every message feel like a sales pitch.',
    'How it fits the funnel: use a daily photo as a conversation opener, then mirror the chatter\'s energy before offering anything paid.',
    'Why fans buy it: consistent attention builds trust. Fans are more likely to unlock a set when the free interaction already feels personal.',
  ]),
  night_photos: guide('Low-key evening photos with cozy lighting, relaxed expressions, and a clear sense of mood.', [
    'Why this works: night-time content naturally creates a slower, more intimate conversation window.',
    'How it fits the funnel: pair the mood with a question or goodnight prompt, then keep premium content clearly separate and consensual.',
    'Why fans buy it: an evening moment feels scarce and time-specific, which gives a thoughtful set a stronger sense of occasion.',
  ]),
  lifestyle_photos: guide('Outfit, coffee, errands, hobbies, and other real-life snapshots that show your personality.', [
    'Why this works: lifestyle details give fans genuine topics to remember and bring up later.',
    'How it fits the funnel: mention the setting in your caption, invite a response, and save the strongest visual details for a themed set.',
    'Why fans buy it: fans pay to feel closer to the person behind the profile. Personal context makes content more memorable than a generic image.',
  ]),
  morning_videos: guide('Short morning clips with a calm greeting, a stretch, or a small part of your routine.', [
    'Why this works: movement and voice make a morning check-in feel more present than a still image.',
    'How it fits the funnel: start with a short, friendly clip and use the reply to decide whether a longer custom message makes sense.',
    'Why fans buy it: a brief video feels one-to-one when it includes a natural greeting and a detail that could only happen in that moment.',
  ]),
  daily_videos: guide('Quick daily clips that capture energy, errands, outfits, or a spontaneous thought.', [
    'Why this works: short clips are easy to watch and give chatters something concrete to react to.',
    'How it fits the funnel: lead with the hook in the first seconds, then keep the call to action conversational rather than pushy.',
    'Why fans buy it: fans like seeing personality in motion. A focused clip feels more personal than a long, unfocused upload.',
  ]),
  night_videos: guide('Cozy night clips with softer light, quieter energy, and a clear beginning and end.', [
    'Why this works: a calm night clip can close a conversation while leaving room for a natural follow-up the next day.',
    'How it fits the funnel: use a warm sign-off, then reserve longer or more tailored clips for a clear paid request.',
    'Why fans buy it: the time-specific mood creates a private feeling without needing a complicated setup.',
  ]),
  lifestyle_videos: guide('Simple clips from hobbies, getting ready, cooking, walks, or other personality-led moments.', [
    'Why this works: lifestyle motion gives fans a safe, easy topic to discuss and helps them learn what makes you unique.',
    'How it fits the funnel: keep the public-facing clip short, then offer a themed or custom follow-up only when the conversation supports it.',
    'Why fans buy it: a personal hobby or routine gives custom content a story, making it feel designed for a real person rather than a catalogue.',
  ]),
  voice_notes: guide('Warm, clear voice notes that sound like a real message rather than a recorded announcement.', [
    'Why this works: voice carries tone, timing, and personality in a way text cannot, which is powerful for building trust.',
    'How it fits the funnel: open with the chatter\'s name or a detail from the conversation, then keep the note focused and easy to replay.',
    'Why fans buy it: a voice note feels directly addressed to one person. That attention is the product, so clarity and sincerity matter most.',
  ]),
  vips: guide('A dedicated home for VIP content, with every item labelled so it is easy to match to the right chatter.', [
    'Use a clear fan name or username on every upload',
    'Keep the tone personal, intentional, and within the boundary you agreed',
    'Use natural lighting and phone-camera authenticity even for premium content',
  ]),
  vips_photos: guide('Personal photo requests and curated sets for VIP chatters.', [
    'Name the fan or username before saving the upload',
    'Use a clean background, flattering light, and a deliberate but natural frame',
    'Describe the context so the next message can reference it accurately',
  ]),
  vips_videos: guide('Short or longer VIP video requests with a clear, personal purpose.', [
    'Name the fan or username before saving the upload',
    'Check sound, focus, and the first few seconds before keeping the file',
    'Keep one idea per clip so the request feels thoughtfully made',
  ]),
  vips_custom: guide('Custom VIP work that is tracked separately from everyday content.', [
    'Name the fan or username and describe the agreed request',
    'Keep the file easy to identify without putting private details in the filename',
    'Only create content that fits your own boundaries and the agreed brief',
  ]),
  vips_voice_notes: guide('One-to-one voice notes for VIP chatters who value direct attention.', [
    'Name the fan or username before saving the recording',
    'Record somewhere quiet with your phone close enough for clear audio',
    'Include the detail that makes the note feel made for that person',
  ]),
  whales: guide('A carefully labelled space for the highest-touch chatter relationships and custom requests.', [
    'Use a clear fan name or username on every upload',
    'Keep boundaries and the agreed content brief visible in your notes',
    'Prioritize authentic delivery, clean files, and reliable follow-through',
  ]),
  whales_photos: guide('Highly personal photo sets for whale chatters, organized for fast, thoughtful follow-up.', [
    'Name the fan or username before saving the upload',
    'Use a consistent visual style so a set feels intentional',
    'Describe the mood or request in plain language for future context',
  ]),
  whales_videos: guide('Custom whale video content with clear context and easy-to-find metadata.', [
    'Name the fan or username before saving the upload',
    'Use steady framing and good audio so the file feels considered',
    'Keep the description specific enough to prevent mix-ups',
  ]),
  whales_custom: guide('The private workspace for high-touch custom content requests.', [
    'Name the fan or username and the request before uploading',
    'Keep the content aligned with your boundaries and the agreed brief',
    'Use one clear description per file so delivery stays organized',
  ]),
  whales_voice_notes: guide('Direct voice notes that make high-value chatters feel personally remembered.', [
    'Name the fan or username before saving the recording',
    'Record in a quiet space and speak naturally at a comfortable pace',
    'Describe the topic or promise made in the note for future continuity',
  ]),
};

export interface AgencyIdea {
  id: string;
  category: 'Morning' | 'Afternoon' | 'Night' | 'VIP / Whale Upsells';
  title: string;
  kind: 'Photo' | 'Video' | 'Voice note';
  body: string;
}

export const AGENCY_IDEAS: AgencyIdea[] = [
  { id: 'morning-1', category: 'Morning', title: 'Good morning check-in', kind: 'Voice note', body: 'Send a warm 15-second greeting with one real detail from your morning.' },
  { id: 'morning-2', category: 'Morning', title: 'Bedhead and coffee', kind: 'Photo', body: 'Pair a natural coffee or breakfast photo with a question about their day.' },
  { id: 'afternoon-1', category: 'Afternoon', title: 'What I am wearing today', kind: 'Video', body: 'Film a quick outfit reveal and ask which detail they noticed first.' },
  { id: 'afternoon-2', category: 'Afternoon', title: 'Tiny behind-the-scenes moment', kind: 'Photo', body: 'Share a hobby, errand, or snack and let the chatter choose the next small detail.' },
  { id: 'night-1', category: 'Night', title: 'Soft goodnight note', kind: 'Voice note', body: 'Record a quiet sign-off that references something they told you earlier.' },
  { id: 'night-2', category: 'Night', title: 'Cozy wind-down', kind: 'Video', body: 'Capture a short, relaxed end-of-day clip with one easy conversation hook.' },
  { id: 'tier-1', category: 'VIP / Whale Upsells', title: 'Personalized mini-set', kind: 'Photo', body: 'Offer a small themed set based on the chatter\'s stated favorite outfit or color.' },
  { id: 'tier-2', category: 'VIP / Whale Upsells', title: 'Custom voice reply', kind: 'Voice note', body: 'Invite a specific question and offer a direct voice answer with their username.' },
];

import { readKV as readJSON, writeKV as writeJSON } from '@/lib/snapshotStore';
import { platformRosterForModel } from '@/lib/platformStore';

const MAX_PERSIST_BYTES = 2.5 * 1024 * 1024;
const STORAGE_PREFIX = 'minicookies_offplatform_';

function storageKey(creatorId: string, name: string): string {
  return STORAGE_PREFIX + creatorId + '_' + name;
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
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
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

export function loadOffPlatformPlatforms(creatorId: string): string[] {
  return platformRosterForModel(creatorId, 'off_platform');
}

export function loadContent(creatorId: string): OffPlatformContentItem[] {
  return readJSON<OffPlatformContentItem[]>(storageKey(creatorId, 'content'), []).map((item) => ({
    ...item,
    src: item.dataUrl ? restoreObjectUrl(item.dataUrl) : item.src,
  }));
}

export function saveContent(creatorId: string, items: OffPlatformContentItem[]): boolean {
  return writeJSON(storageKey(creatorId, 'content'), items.map(({ src: _src, ...item }) => item));
}

function restoreMediaRecords<T extends { src?: string; dataUrl?: string }>(records: T[]): T[] {
  return records.map((record) => ({ ...record, src: record.dataUrl ? restoreObjectUrl(record.dataUrl) : record.src }));
}

export function loadLiveUpdates(creatorId: string): LiveUpdate[] {
  return restoreMediaRecords(readJSON<LiveUpdate[]>(storageKey(creatorId, 'live_updates'), []));
}

export function saveLiveUpdates(creatorId: string, updates: LiveUpdate[]): boolean {
  return writeJSON(storageKey(creatorId, 'live_updates'), updates.map(({ src: _src, ...update }) => update));
}

export function loadNotes(creatorId: string): ChatterNote[] {
  return readJSON<ChatterNote[]>(storageKey(creatorId, 'notes'), []);
}

export function saveNotes(creatorId: string, notes: ChatterNote[]): boolean {
  return writeJSON(storageKey(creatorId, 'notes'), notes);
}

export function loadCalls(creatorId: string): OffPlatformCall[] {
  return readJSON<OffPlatformCall[]>(storageKey(creatorId, 'calls'), []);
}

export function saveCalls(creatorId: string, calls: OffPlatformCall[]): boolean {
  return writeJSON(storageKey(creatorId, 'calls'), calls);
}

export function loadPersonalIdeas(creatorId: string): PersonalIdea[] {
  return readJSON<PersonalIdea[]>(storageKey(creatorId, 'personal_ideas'), []);
}

export function savePersonalIdeas(creatorId: string, ideas: PersonalIdea[]): boolean {
  return writeJSON(storageKey(creatorId, 'personal_ideas'), ideas);
}

export function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function formatDate(value: string): string {
  const date = new Date(value + 'T12:00:00');
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
