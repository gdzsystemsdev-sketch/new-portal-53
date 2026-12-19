import { supabase } from '@/lib/supabase';

export const MEETING_TYPES = ['Discovery Call', '1-on-1 Strategy', 'Team Sync'] as const;
export type MeetingType = (typeof MEETING_TYPES)[number];

export const MEETING_STATUSES = ['Upcoming', 'Completed'] as const;
export type MeetingStatus = (typeof MEETING_STATUSES)[number];

export const MEETING_TYPE_PILL_CLASS: Record<MeetingType, string> = {
  'Discovery Call': 'border-sky-400/30 bg-sky-400/10 text-sky-300',
  '1-on-1 Strategy': 'border-[#FF1493]/30 bg-[#FF1493]/10 text-[#FF1493]',
  'Team Sync': 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
};

export interface Meeting {
  id: string;
  title: string;
  participant_creator_id: string | null;
  participant_staff_id: string | null;
  participant_label: string;
  meeting_type: MeetingType;
  meeting_date: string;
  meeting_time: string;
  link: string;
  notes: string;
  status: MeetingStatus;
  created_at: string;
  updated_at: string;
}

export interface NewMeetingInput {
  title: string;
  participant_creator_id: string | null;
  participant_staff_id: string | null;
  participant_label: string;
  meeting_type: MeetingType;
  meeting_date: string;
  meeting_time: string;
  link: string;
  notes: string;
  status: MeetingStatus;
}

export async function loadMeetings(): Promise<Meeting[]> {
  const { data, error } = await supabase
    .from('meetings')
    .select('*')
    .order('meeting_date', { ascending: true })
    .order('meeting_time', { ascending: true });
  if (error || !data) return [];
  return data as Meeting[];
}

export async function insertMeeting(input: NewMeetingInput): Promise<Meeting | null> {
  const { data, error } = await supabase.from('meetings').insert(input).select().single();
  if (error || !data) return null;
  return data as Meeting;
}

export async function updateMeeting(
  id: string,
  patch: Partial<NewMeetingInput>
): Promise<Meeting | null> {
  const { data, error } = await supabase
    .from('meetings')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error || !data) return null;
  return data as Meeting;
}

export async function deleteMeeting(id: string): Promise<boolean> {
  const { error } = await supabase.from('meetings').delete().eq('id', id);
  return !error;
}

export function fmtMeetingTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  const hour = h || 0;
  const suffix = hour < 12 ? 'AM' : 'PM';
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return display + ':' + String(m || 0).padStart(2, '0') + ' ' + suffix;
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

export function meetingSortKey(meeting: Pick<Meeting, 'meeting_date' | 'meeting_time'>): string {
  return meeting.meeting_date + ' ' + meeting.meeting_time.padEnd(5, '0');
}
