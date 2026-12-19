import { supabase } from '@/lib/supabase';

export const METRIC_TYPES = [
  'Total Tokens',
  'Gross Revenue (USD)',
  'Streaming Hours',
  'Consistent Shifts',
] as const;
export type MetricType = (typeof METRIC_TYPES)[number];

export const REWARD_TIERS = [
  'Luxury Interactive Device',
  'Sponsored Spa Day',
  'Luxury Weekend Hotel Getaway',
] as const;
export type RewardTier = (typeof REWARD_TIERS)[number];

export const COMPETITION_STATUSES = ['Active', 'Upcoming', 'Completed'] as const;
export type CompetitionStatus = (typeof COMPETITION_STATUSES)[number];

export interface Competition {
  id: string;
  title: string;
  metric_type: MetricType | string;
  target_value: number;
  start_date: string;
  end_date: string;
  reward_tier: string;
  eligible_creators: string[];
  status: CompetitionStatus | string;
  created_at: string;
  updated_at: string;
}

export interface CompetitionProgress {
  id: string;
  competition_id: string;
  creator_id: string;
  progress_value: number;
  reward_claimed: boolean;
  updated_at: string;
}

export interface NewCompetitionInput {
  title: string;
  metric_type: string;
  target_value: number;
  start_date: string;
  end_date: string;
  reward_tier: string;
  eligible_creators: string[];
  status: string;
}

export async function loadCompetitions(): Promise<Competition[]> {
  const { data, error } = await supabase
    .from('competitions')
    .select('*')
    .order('created_at', { ascending: true });
  if (error || !data) return [];
  return data as Competition[];
}

export async function loadCompetitionProgress(): Promise<CompetitionProgress[]> {
  const { data, error } = await supabase
    .from('competition_progress')
    .select('*')
    .order('created_at', { ascending: true });
  if (error || !data) return [];
  return data as CompetitionProgress[];
}

export async function insertCompetition(input: NewCompetitionInput): Promise<Competition | null> {
  const { data, error } = await supabase.from('competitions').insert(input).select().single();
  if (error || !data) return null;
  return data as Competition;
}

export async function updateCompetition(
  id: string,
  patch: Partial<NewCompetitionInput>
): Promise<Competition | null> {
  const { data, error } = await supabase
    .from('competitions')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error || !data) return null;
  return data as Competition;
}

export async function deleteCompetition(id: string): Promise<boolean> {
  const { error } = await supabase.from('competitions').delete().eq('id', id);
  return !error;
}

export async function upsertProgress(
  competitionId: string,
  creatorId: string,
  progressValue: number,
  rewardClaimed: boolean
): Promise<CompetitionProgress | null> {
  const { data, error } = await supabase
    .from('competition_progress')
    .upsert(
      {
        competition_id: competitionId,
        creator_id: creatorId,
        progress_value: progressValue,
        reward_claimed: rewardClaimed,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'competition_id,creator_id' }
    )
    .select()
    .single();
  if (error || !data) return null;
  return data as CompetitionProgress;
}

export function fmtDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return date;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function fmtMetricValue(value: number, metricType: string): string {
  if (metricType === 'Total Tokens') {
    return value.toLocaleString('en-US', { maximumFractionDigits: 0 });
  }
  if (metricType === 'Gross Revenue (USD)') {
    return '$' + value.toLocaleString('en-US', { maximumFractionDigits: 0 });
  }
  if (metricType === 'Streaming Hours') {
    return value.toLocaleString('en-US', { maximumFractionDigits: 1 }) + ' hrs';
  }
  return value.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' shifts';
}

export const METRIC_PILL_CLASS: Record<string, string> = {
  'Total Tokens': 'border-sky-400/30 bg-sky-400/10 text-sky-300',
  'Gross Revenue (USD)': 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  'Streaming Hours': 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  'Consistent Shifts': 'border-white/15 bg-white/5 text-[#cccccc]',
};
