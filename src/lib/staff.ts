import { supabase } from '@/lib/supabase';
import { FIXED_PLATFORMS, type CategoryKey, type PlatformConfig } from '@/lib/statistics';

export const STAFF_ROLES = ['Chatter', 'Manager', 'Ops'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  assigned_creators: string[];
  dedicated_platforms: string[];
  shift_start: string;
  shift_end: string;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface NewStaffInput {
  name: string;
  role: StaffRole;
  assigned_creators: string[];
  dedicated_platforms: string[];
  shift_start: string;
  shift_end: string;
  active: boolean;
}

export async function loadStaff(): Promise<StaffMember[]> {
  const { data, error } = await supabase
    .from('staff')
    .select('*')
    .order('created_at', { ascending: true });
  if (error || !data) return [];
  return data as StaffMember[];
}

export async function insertStaff(input: NewStaffInput): Promise<StaffMember | null> {
  const { data, error } = await supabase.from('staff').insert(input).select().single();
  if (error || !data) return null;
  return data as StaffMember;
}

export async function updateStaff(id: string, patch: Partial<NewStaffInput>): Promise<StaffMember | null> {
  const { data, error } = await supabase
    .from('staff')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error || !data) return null;
  return data as StaffMember;
}

export async function deleteStaff(id: string): Promise<boolean> {
  const { error } = await supabase.from('staff').delete().eq('id', id);
  return !error;
}

export function categoryOfPlatform(platform: string, config: PlatformConfig): CategoryKey {
  const lower = platform.toLowerCase();
  for (const category of ['streaming', 'off_platform', 'subscription'] as CategoryKey[]) {
    const names = [...FIXED_PLATFORMS[category], ...config[category].map((s) => s.label)];
    if (names.some((n) => n.toLowerCase() === lower)) return category;
  }
  return 'streaming';
}

export function fmtShiftWindow(start: string, end: string): string {
  const fmt = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    const hour = h || 0;
    const suffix = hour < 12 ? 'AM' : 'PM';
    const display = hour % 12 === 0 ? 12 : hour % 12;
    return display + ':' + String(m || 0).padStart(2, '0') + ' ' + suffix;
  };
  return fmt(start) + ' – ' + fmt(end);
}

export const ROLE_PILL_CLASS: Record<StaffRole, string> = {
  Chatter: 'border-[#FF1493]/30 bg-[#FF1493]/10 text-[#FF1493]',
  Manager: 'border-sky-400/30 bg-sky-400/10 text-sky-300',
  Ops: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
};
