import { supabase } from '@/lib/supabase';

export const APPLICANT_STAGES = [
  'Application Review',
  'Discovery Call',
  'Verification & Media',
  'Initial Shift Booking',
  'Ready to Activate',
] as const;
export type ApplicantStage = (typeof APPLICANT_STAGES)[number];

export const DISCOVERY_STATUSES = ['Not Scheduled', 'Scheduled', 'Completed'] as const;
export type DiscoveryStatus = (typeof DISCOVERY_STATUSES)[number];

export const ONBOARDING_PATHS = ['path_a', 'path_b', 'path_c'] as const;
export type OnboardingPath = (typeof ONBOARDING_PATHS)[number];

export const PATH_TITLE: Record<OnboardingPath, string> = {
  path_a: 'Path A: New Accounts',
  path_b: 'Path B: Existing Accounts',
  path_c: 'Path C: Hybrid',
};

export const PATH_PILL_CLASS: Record<OnboardingPath, string> = {
  path_a: 'border-sky-400/30 bg-sky-400/10 text-sky-300',
  path_b: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  path_c: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
};

export const DISCOVERY_PILL_CLASS: Record<DiscoveryStatus, string> = {
  'Not Scheduled': 'border-white/15 bg-white/5 text-[#888888]',
  'Scheduled': 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  'Completed': 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
};

export const STAGE_PILL_CLASS: Record<ApplicantStage, string> = {
  'Application Review': 'border-white/15 bg-white/5 text-[#888888]',
  'Discovery Call': 'border-sky-400/30 bg-sky-400/10 text-sky-300',
  'Verification & Media': 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  'Initial Shift Booking': 'border-[#FF1493]/30 bg-[#FF1493]/10 text-[#FF1493]',
  'Ready to Activate': 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
};

export interface Applicant {
  id: string;
  name: string;
  handle: string;
  email: string;
  contact: string;
  path: OnboardingPath;
  discovery_status: DiscoveryStatus;
  stage: ApplicantStage;
  checklist: Record<string, boolean>;
  hardware: string[];
  toys: string[];
  wardrobe: string[];
  environments: string[];
  equipment_requests: string;
  activated: boolean;
  created_at: string;
  updated_at: string;
}

export interface NewApplicantInput {
  name: string;
  handle: string;
  email: string;
  contact: string;
  path: OnboardingPath;
  discovery_status: DiscoveryStatus;
  stage: ApplicantStage;
}

export function checklistKeysFor(path: OnboardingPath): { key: string; label: string }[] {
  const base: { key: string; label: string }[] = [
    { key: 'preferred_username', label: 'Preferred Username' },
    { key: 'geo_blocking', label: 'Geo-Blocking Configured' },
  ];
  if (path === 'path_a' || path === 'path_c') {
    base.push({ key: 'id_verification', label: 'ID/Passport & Verification Selfie' });
  }
  if (path === 'path_b' || path === 'path_c') {
    base.push({ key: 'existing_handles', label: 'Existing Handles & Emails' });
  }
  base.push(
    { key: 'platform_photos', label: 'Platform Photos (10–15/platform)' },
    { key: 'platform_videos', label: 'Platform & NSFW Videos' },
    { key: 'of_scripts', label: 'Custom OnlyFans Scripts' },
    { key: 'initial_shift', label: 'Mandatory Initial Shift Booked' }
  );
  return base;
}

export function checklistProgress(applicant: Pick<Applicant, 'path' | 'checklist'>): number {
  const keys = checklistKeysFor(applicant.path);
  const done = keys.filter((k) => applicant.checklist[k.key]).length;
  return keys.length === 0 ? 0 : Math.round((done / keys.length) * 100);
}

export async function loadApplicants(): Promise<Applicant[]> {
  const { data, error } = await supabase
    .from('onboarding_applicants')
    .select('*')
    .order('created_at', { ascending: true });
  if (error || !data) return [];
  return data as Applicant[];
}

export async function insertApplicant(input: NewApplicantInput): Promise<Applicant | null> {
  const { data, error } = await supabase.from('onboarding_applicants').insert(input).select().single();
  if (error || !data) return null;
  return data as Applicant;
}

export async function updateApplicant(
  id: string,
  patch: Partial<NewApplicantInput & Pick<Applicant, 'checklist' | 'hardware' | 'toys' | 'wardrobe' | 'environments' | 'equipment_requests' | 'activated'>>
): Promise<Applicant | null> {
  const { data, error } = await supabase
    .from('onboarding_applicants')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error || !data) return null;
  return data as Applicant;
}

export async function deleteApplicant(id: string): Promise<boolean> {
  const { error } = await supabase.from('onboarding_applicants').delete().eq('id', id);
  return !error;
}
