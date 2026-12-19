import { useEffect, useMemo, useState } from 'react';
import { Loader as Loader2, PencilLine, Plus, Trophy } from 'lucide-react';
import { supabase, type Creator } from '@/lib/supabase';
import {
  COMPETITION_STATUSES,
  deleteCompetition,
  fmtDate,
  fmtMetricValue,
  insertCompetition,
  loadCompetitions,
  loadCompetitionProgress,
  METRIC_PILL_CLASS,
  updateCompetition,
  upsertProgress,
  type Competition,
  type CompetitionProgress,
  type CompetitionStatus,
  type NewCompetitionInput,
} from '@/lib/competitions';
import CompetitionModal from '@/components/competitions/CompetitionModal';

type Filter = 'all' | CompetitionStatus;

const STATUS_PILL_CLASS: Record<string, string> = {
  Active: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  Upcoming: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  Completed: 'border-white/15 bg-white/5 text-[#888888]',
};

export default function Competitions() {
  const [creators, setCreators] = useState<Creator[]>([]);
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [progressRows, setProgressRows] = useState<CompetitionProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [filter, setFilter] = useState<Filter>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Competition | null>(null);

  // Per-creator inline progress editing: "competitionId:creatorId"
  const [draftKey, setDraftKey] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const [savingKey, setSavingKey] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [creatorsRes, compsRes, progressRes] = await Promise.all([
        supabase.from('creators').select('*').order('created_at', { ascending: true }),
        loadCompetitions(),
        loadCompetitionProgress(),
      ]);
      if (cancelled) return;
      setCreators(creatorsRes.data ?? []);
      setCompetitions(compsRes);
      setProgressRows(progressRes);
      setLoadError(false);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const creatorName = (id: string) => creators.find((c) => c.id === id)?.display_name ?? 'Unknown';

  const progressFor = (competitionId: string, creatorId: string) =>
    progressRows.find((p) => p.competition_id === competitionId && p.creator_id === creatorId);

  const filtered = useMemo(
    () => (filter === 'all' ? competitions : competitions.filter((c) => c.status === filter)),
    [competitions, filter]
  );

  const activeCount = competitions.filter((c) => c.status === 'Active').length;
  const upcomingCount = competitions.filter((c) => c.status === 'Upcoming').length;
  const completedCount = competitions.filter((c) => c.status === 'Completed').length;

  const participatingModels = useMemo(
    () =>
      new Set(
        competitions
          .filter((c) => c.status === 'Active')
          .flatMap((c) => c.eligible_creators)
      ).size,
    [competitions]
  );

  const rewardsUnlocked = useMemo(
    () =>
      progressRows.filter((p) => {
        const comp = competitions.find((c) => c.id === p.competition_id);
        return comp ? p.progress_value >= comp.target_value : false;
      }).length,
    [progressRows, competitions]
  );

  const openCreate = () => {
    setEditTarget(null);
    setModalOpen(true);
  };

  const openEdit = (comp: Competition) => {
    setEditTarget(comp);
    setModalOpen(true);
  };

  const handleCreate = async (input: NewCompetitionInput) => {
    const saved = await insertCompetition(input);
    if (!saved) return false;
    setCompetitions((prev) => [...prev, saved]);
    return true;
  };

  const handleUpdate = async (id: string, patch: Partial<NewCompetitionInput>) => {
    const saved = await updateCompetition(id, patch);
    if (!saved) return false;
    setCompetitions((prev) => prev.map((c) => (c.id === id ? saved : c)));
    return true;
  };

  const handleDelete = async (id: string) => {
    const ok = await deleteCompetition(id);
    if (ok) {
      setCompetitions((prev) => prev.filter((c) => c.id !== id));
      setProgressRows((prev) => prev.filter((p) => p.competition_id !== id));
    }
  };

  const startEdit = (competitionId: string, creatorId: string, current: number) => {
    setDraftKey(competitionId + ':' + creatorId);
    setDraftValue(String(current));
  };

  const saveProgress = async (competitionId: string, creatorId: string) => {
    const key = competitionId + ':' + creatorId;
    const value = Number(draftValue);
    if (Number.isNaN(value) || value < 0) {
      setDraftKey(null);
      return;
    }
    setSavingKey(key);
    const existingRow = progressFor(competitionId, creatorId);
    const claimed = existingRow?.reward_claimed ?? false;
    const saved = await upsertProgress(competitionId, creatorId, value, claimed);
    if (saved) {
      setProgressRows((prev) => {
        const rest = prev.filter((p) => !(p.competition_id === competitionId && p.creator_id === creatorId));
        return [...rest, saved];
      });
    }
    setSavingKey(null);
    setDraftKey(null);
  };

  const toggleClaimed = async (competitionId: string, creatorId: string) => {
    const key = competitionId + ':' + creatorId;
    const existingRow = progressFor(competitionId, creatorId);
    if (!existingRow) return;
    setSavingKey(key);
    const saved = await upsertProgress(
      competitionId,
      creatorId,
      existingRow.progress_value,
      !existingRow.reward_claimed
    );
    if (saved) {
      setProgressRows((prev) =>
        prev.map((p) => (p.competition_id === competitionId && p.creator_id === creatorId ? saved : p))
      );
    }
    setSavingKey(null);
  };

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center rounded-2xl border border-white/10 bg-[#0A0A0A]">
        <Loader2 size={20} className="animate-spin text-[#888888]" />
      </div>
    );
  }

  const kpis = [
    { label: 'ACTIVE CHALLENGES', value: String(activeCount), subtitle: 'Currently running' },
    { label: 'PARTICIPATING MODELS', value: String(participatingModels), subtitle: 'Competing on roster' },
    { label: 'REWARDS UNLOCKED', value: String(rewardsUnlocked), subtitle: 'Milestones reached' },
  ];

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">Incentive Competitions</h1>
          <p className="mt-2 text-sm text-[#888888]">
            Performance challenges, milestones, and luxury creator rewards.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          <Plus size={15} />
          Create Competition
        </button>
      </div>

      {loadError && (
        <div className="mb-6 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-300">
          Could not load competition data. Please refresh the page.
        </div>
      )}

      <div className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="mr-1 text-xs font-medium uppercase tracking-wide text-[#888888]">Status</h3>
          {(['all', ...COMPETITION_STATUSES] as const).map((s) => {
            const count = s === 'all' ? competitions.length : s === 'Active' ? activeCount : s === 'Upcoming' ? upcomingCount : completedCount;
            return (
              <button
                key={s}
                onClick={() => setFilter(s)}
                className={
                  'rounded-full border px-4 py-1.5 text-xs transition-colors ' +
                  (filter === s
                    ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                    : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                }
              >
                {s === 'all' ? 'All Competitions' : s} ({count})
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-6">
            <p className="text-[11px] tracking-wide text-[#888888]">{kpi.label}</p>
            <p className="mt-3 text-3xl font-semibold text-white">{kpi.value}</p>
            <p className="mt-2 text-xs text-[#666666]">{kpi.subtitle}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 rounded-2xl border border-white/10 bg-[#0A0A0A]">
        <div className="border-b border-white/10 px-6 py-4">
          <h2 className="text-lg font-semibold tracking-tight text-white">
            ACTIVE CHALLENGES &amp; LIVE LEADERBOARD
          </h2>
          <p className="mt-1 text-xs text-[#888888]">
            Ranked progress toward each milestone, synced with the creator roster
          </p>
        </div>

        {competitions.length === 0 ? (
          <div className="flex min-h-[160px] items-center justify-center">
            <p className="text-sm text-[#666666]">
              No active competitions yet — click + Create Competition to launch a challenge
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex min-h-[160px] items-center justify-center">
            <p className="text-sm text-[#666666]">No competitions match the selected filter</p>
          </div>
        ) : (
          <div className="space-y-6 p-6">
            {filtered.map((comp) => {
              const rows = comp.eligible_creators
                .map((creatorId) => {
                  const progress = progressFor(comp.id, creatorId);
                  return { creatorId, value: progress?.progress_value ?? 0, claimed: progress?.reward_claimed ?? false };
                })
                .sort((a, b) => b.value - a.value);

              return (
                <div key={comp.id} className="rounded-xl border border-white/10 bg-[#111111] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-white">{comp.title}</h3>
                        <span
                          className={
                            'inline-block rounded-full border px-3 py-0.5 text-[10px] ' +
                            (STATUS_PILL_CLASS[comp.status] ?? STATUS_PILL_CLASS.Completed)
                          }
                        >
                          {comp.status}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-[#888888]">
                        {fmtDate(comp.start_date)} – {fmtDate(comp.end_date)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={
                          'inline-block rounded-full border px-3 py-1 text-[10px] ' +
                          (METRIC_PILL_CLASS[comp.metric_type] ?? METRIC_PILL_CLASS['Consistent Shifts'])
                        }
                      >
                        {comp.metric_type}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF1493]/40 bg-[#FF1493]/10 px-3 py-1 text-[10px] text-[#FF1493]">
                        <Trophy size={11} />
                        {comp.reward_tier}
                      </span>
                      <span className="inline-block rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] text-[#888888]">
                        Uniform Split Applied
                      </span>
                      <button
                        onClick={() => openEdit(comp)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-[#888888] transition-colors hover:border-[#FF1493]/50 hover:text-white"
                      >
                        <PencilLine size={12} />
                        Edit
                      </button>
                    </div>
                  </div>

                  <div className="mt-5">
                    {comp.eligible_creators.length === 0 ? (
                      <p className="py-3 text-xs text-[#666666]">No eligible creators selected for this challenge</p>
                    ) : (
                      <div className="space-y-3">
                        {rows.map((row, idx) => {
                          const pct = comp.target_value > 0
                            ? Math.min(100, (row.value / comp.target_value) * 100)
                            : 0;
                          const key = comp.id + ':' + row.creatorId;
                          const editing = draftKey === key;
                          return (
                            <div
                              key={row.creatorId}
                              className="rounded-lg border border-white/5 bg-black/40 px-4 py-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                  <span
                                    className={
                                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ' +
                                      (idx === 0 && row.value > 0
                                        ? 'bg-[#FF1493]/15 text-[#FF1493]'
                                        : 'bg-white/5 text-[#888888]')
                                    }
                                  >
                                    {idx + 1}
                                  </span>
                                  <span className="text-sm font-medium text-white">
                                    {creatorName(row.creatorId)}
                                  </span>
                                  {row.claimed && (
                                    <span className="inline-block rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-0.5 text-[10px] text-emerald-300">
                                      Claimed / Fulfilled
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-3">
                                  <span className="text-xs text-[#888888]">
                                    <span className="text-white">{fmtMetricValue(row.value, comp.metric_type)}</span>
                                    {' / '}{fmtMetricValue(comp.target_value, comp.metric_type)}
                                  </span>
                                  {editing ? (
                                    <span className="flex items-center gap-1.5">
                                      <input
                                        type="number"
                                        min="0"
                                        autoFocus
                                        className="w-28 rounded-lg border border-[#FF1493]/60 bg-black/50 px-2.5 py-1.5 text-xs text-white outline-none"
                                        value={draftValue}
                                        onChange={(e) => setDraftValue(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') saveProgress(comp.id, row.creatorId);
                                          if (e.key === 'Escape') setDraftKey(null);
                                        }}
                                      />
                                      <button
                                        onClick={() => saveProgress(comp.id, row.creatorId)}
                                        disabled={savingKey === key}
                                        className="rounded-lg bg-[#FF1493] px-2.5 py-1.5 text-xs text-white transition-opacity hover:opacity-90 disabled:opacity-40"
                                      >
                                        {savingKey === key ? '...' : 'Save'}
                                      </button>
                                    </span>
                                  ) : (
                                    <span className="flex items-center gap-1.5">
                                      <button
                                        onClick={() => startEdit(comp.id, row.creatorId, row.value)}
                                        className="rounded-lg border border-white/10 bg-[#111111] px-2.5 py-1.5 text-xs text-[#888888] transition-colors hover:border-[#FF1493]/50 hover:text-white"
                                      >
                                        Update Progress
                                      </button>
                                      <button
                                        onClick={() => toggleClaimed(comp.id, row.creatorId)}
                                        disabled={savingKey === key}
                                        className="rounded-lg border border-white/10 bg-[#111111] px-2.5 py-1.5 text-xs text-[#888888] transition-colors hover:border-emerald-400/50 hover:text-emerald-300 disabled:opacity-40"
                                      >
                                        {row.claimed ? 'Unmark Claim' : 'Mark Claimed'}
                                      </button>
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/5">
                                <div
                                  className="h-full rounded-full bg-[#FF1493] transition-all duration-500"
                                  style={{ width: pct + '%' }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {modalOpen && (
        <CompetitionModal
          open
          creators={creators}
          existing={editTarget}
          onClose={() => setModalOpen(false)}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}
