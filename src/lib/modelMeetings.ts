/* Local-only data layer for the Model Meetings page.
   Persists scheduled meetings under minicookies_meetings_* keys, scoped per
   active creator. Zero network, zero Supabase calls. */

import { readKV, writeKV } from '@/lib/snapshotStore';

export const MEETING_TYPES = [
  'Onboarding Walkthrough',
  'Streaming Strategy Call',
  'Off-Platform & PPV Review',
  'Payout / Account Check-In',
  'Urgent Support',
] as const;
export type MeetingType = (typeof MEETING_TYPES)[number];

export const MEETING_PLATFORMS = [
  'Telegram Call',
  'WhatsApp Call',
  'Google Meet / Zoom',
  'Text Chat Check-In',
] as const;
export type MeetingPlatform = (typeof MEETING_PLATFORMS)[number];

export const MEETING_STATUSES = ['Upcoming', 'Completed', 'Cancelled'] as const;
export type MeetingStatus = (typeof MEETING_STATUSES)[number];

export interface ModelMeeting {
  id: string;
  type: MeetingType;
  platform: MeetingPlatform;
  date: string;
  time: string;
  topic: string;
  status: MeetingStatus;
  created_at: string;
  updated_at: string;
}

export interface NewMeetingInput {
  type: MeetingType;
  platform: MeetingPlatform;
  date: string;
  time: string;
  topic: string;
}

const MEETING_PREFIX = 'minicookies_meetings_';

function storageKey(creatorId: string): string {
  return MEETING_PREFIX + creatorId + '_meetings';
}

function readMeetings(creatorId: string): ModelMeeting[] {
  const parsed = readKV<unknown>(storageKey(creatorId), null);
  if (!Array.isArray(parsed)) return [];
  return (parsed as ModelMeeting[]).filter((m) => m && typeof m.id === 'string');
}

function writeMeetings(creatorId: string, meetings: ModelMeeting[]): boolean {
  return writeKV(storageKey(creatorId), meetings);
}

export function loadMeetings(creatorId: string): ModelMeeting[] {
  return readMeetings(creatorId).sort(
    (a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)
  );
}

export function addMeeting(creatorId: string, input: NewMeetingInput): ModelMeeting[] | null {
  const now = new Date().toISOString();
  const next: ModelMeeting = {
    id: newId(),
    ...input,
    topic: input.topic.trim(),
    status: 'Upcoming',
    created_at: now,
    updated_at: now,
  };
  const ok = writeMeetings(creatorId, [next, ...readMeetings(creatorId)]);
  return ok ? loadMeetings(creatorId) : null;
}

export function updateMeeting(
  creatorId: string,
  id: string,
  patch: Partial<Omit<ModelMeeting, 'id' | 'created_at'>>
): ModelMeeting[] | null {
  const next = readMeetings(creatorId).map((m) =>
    m.id === id ? { ...m, ...patch, updated_at: new Date().toISOString() } : m
  );
  return writeMeetings(creatorId, next) ? loadMeetings(creatorId) : null;
}

export function deleteMeeting(creatorId: string, id: string): ModelMeeting[] | null {
  const next = readMeetings(creatorId).filter((m) => m.id !== id);
  return writeMeetings(creatorId, next) ? loadMeetings(creatorId) : null;
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
    return crypto.randomUUID();
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function fmtMeetingDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return date;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function fmtMeetingTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  const hour = h || 0;
  const suffix = hour < 12 ? 'AM' : 'PM';
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return display + ':' + String(m || 0).padStart(2, '0') + ' ' + suffix;
}
