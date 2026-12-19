import { LocalSupabaseClient } from '@/lib/localDb';

// Local-only build: every read and write goes to browser storage under
// minicookies_* keys. Swap this client for createClient() when connecting
// the hosted database later — nothing above this layer changes.
export const supabase = new LocalSupabaseClient();

export const isSupabaseConfigured = false;

export interface Creator {
  id: string;
  display_name: string;
  handle: string;
  email: string;
  onboarding_progress: number;
  stage: 'Pre-Onboarding' | 'Trial' | 'Active' | 'Paused';
  created_at: string;
}

export type CreatorStage = Creator['stage'];

export const STAGES: CreatorStage[] = ['Pre-Onboarding', 'Trial', 'Active', 'Paused'];

export const STAGE_DOT_CLASS: Record<CreatorStage, string> = {
  'Pre-Onboarding': 'bg-[#888888]',
  'Trial': 'bg-amber-400',
  'Active': 'bg-emerald-400',
  'Paused': 'bg-red-400',
};

export const STAGE_PILL_CLASS: Record<CreatorStage, string> = {
  'Pre-Onboarding': 'border-white/15 bg-white/5 text-[#888888]',
  'Trial': 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  'Active': 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  'Paused': 'border-red-400/30 bg-red-400/10 text-red-300',
};
