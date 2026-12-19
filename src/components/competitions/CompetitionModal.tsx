import { useEffect, useState } from 'react';
import { X, Loader as Loader2, Trash2 } from 'lucide-react';
import type { Creator } from '@/lib/supabase';
import {
  METRIC_TYPES,
  REWARD_TIERS,
  type Competition,
  type NewCompetitionInput,
} from '@/lib/competitions';

interface CompetitionModalProps {
  open: boolean;
  creators: Creator[];
  existing: Competition | null;
  onClose: () => void;
  onCreate: (input: NewCompetitionInput) => Promise<boolean>;
  onUpdate: (id: string, patch: Partial<NewCompetitionInput>) => Promise<boolean>;
  onDelete: (id: string) => Promise<void>;
}

export default function CompetitionModal({
  open,
  creators,
  existing,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}: CompetitionModalProps) {
  const [title, setTitle] = useState('');
  const [metricType, setMetricType] = useState<string>(METRIC_TYPES[0]);
  const [targetValue, setTargetValue] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [rewardTier, setRewardTier] = useState<string>(REWARD_TIERS[0]);
  const [customReward, setCustomReward] = useState('');
  const [creatorIds, setCreatorIds] = useState<string[]>([]);
  const [status, setStatus] = useState<string>('Active');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (existing) {
      setTitle(existing.title);
      setMetricType(existing.metric_type);
      setTargetValue(String(existing.target_value));
      setStartDate(existing.start_date);
      setEndDate(existing.end_date);
      if ((REWARD_TIERS as readonly string[]).includes(existing.reward_tier)) {
        setRewardTier(existing.reward_tier);
        setCustomReward('');
      } else {
        setRewardTier('custom');
        setCustomReward(existing.reward_tier);
      }
      setCreatorIds(existing.eligible_creators);
      setStatus(existing.status);
    } else {
      setTitle('');
      setMetricType(METRIC_TYPES[0]);
      setTargetValue('');
      setStartDate('');
      setEndDate('');
      setRewardTier(REWARD_TIERS[0]);
      setCustomReward('');
      setCreatorIds([]);
      setStatus('Active');
    }
    setError(null);
  }, [open, existing]);

  if (!open) return null;

  const fieldClass =
    'w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]/60';

  const toggleCreator = (id: string) =>
    setCreatorIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const valid =
    title.trim() !== '' &&
    targetValue !== '' &&
    Number(targetValue) > 0 &&
    startDate !== '' &&
    endDate !== '' &&
    startDate <= endDate &&
    (rewardTier !== 'custom' || customReward.trim() !== '');

  const handleSave = async () => {
    if (saving || !valid) return;
    setSaving(true);
    setError(null);
    const payload: NewCompetitionInput = {
      title: title.trim(),
      metric_type: metricType,
      target_value: Number(targetValue),
      start_date: startDate,
      end_date: endDate,
      reward_tier: rewardTier === 'custom' ? customReward.trim() : rewardTier,
      eligible_creators: creatorIds,
      status,
    };
    const ok = existing ? await onUpdate(existing.id, payload) : await onCreate(payload);
    setSaving(false);
    if (ok) {
      onClose();
    } else {
      setError('Could not save the competition. Please try again.');
    }
  };

  const handleDelete = async () => {
    if (!existing || deleting) return;
    setDeleting(true);
    await onDelete(existing.id);
    setDeleting(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={existing ? 'Edit competition' : 'Create competition'}
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#0A0A0A] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">
              {existing ? 'Edit Competition' : 'Create Competition'}
            </h3>
            <p className="mt-1 text-xs text-[#888888]">
              {existing
                ? 'Update the challenge, reward, or eligible roster.'
                : 'Launch a performance challenge for the roster.'}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-2 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Title</label>
            <input
              className={fieldClass}
              placeholder="e.g. October Token Sprint"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Metric Type</label>
            <div className="grid grid-cols-2 gap-2">
              {METRIC_TYPES.map((m) => (
                <button
                  key={m}
                  onClick={() => setMetricType(m)}
                  className={
                    'rounded-lg border px-3 py-2 text-xs transition-colors ' +
                    (metricType === m
                      ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                      : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                  }
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Target Milestone</label>
              <input
                type="number"
                min="1"
                className={fieldClass}
                placeholder="e.g. 500000"
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Start Date</label>
              <input
                type="date"
                className={fieldClass}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">End Date</label>
              <input
                type="date"
                className={fieldClass}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Reward Tier</label>
            <div className="grid grid-cols-3 gap-2">
              {REWARD_TIERS.map((r) => (
                <button
                  key={r}
                  onClick={() => setRewardTier(r)}
                  className={
                    'rounded-lg border px-3 py-2 text-xs transition-colors ' +
                    (rewardTier === r
                      ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                      : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                  }
                >
                  {r}
                </button>
              ))}
            </div>
            <input
              className={fieldClass + ' mt-2'}
              placeholder="Or enter a custom reward..."
              value={rewardTier === 'custom' ? customReward : ''}
              onChange={(e) => {
                setRewardTier('custom');
                setCustomReward(e.target.value);
              }}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Eligible Creators</label>
            {creators.length === 0 ? (
              <div className="flex min-h-[64px] items-center justify-center rounded-xl border border-white/5 bg-[#111111]">
                <p className="text-xs text-[#666666]">Add creators on the Dashboard first</p>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {creators.map((creator) => {
                  const activeChip = creatorIds.includes(creator.id);
                  return (
                    <button
                      key={creator.id}
                      onClick={() => toggleCreator(creator.id)}
                      className={
                        'rounded-full border px-3 py-1.5 text-xs transition-colors ' +
                        (activeChip
                          ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                          : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                      }
                    >
                      {creator.display_name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {existing && (
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Status</label>
              <div className="grid grid-cols-3 gap-2">
                {(['Active', 'Upcoming', 'Completed'] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setStatus(s)}
                    className={
                      'rounded-lg border px-3 py-2 text-xs transition-colors ' +
                      (status === s
                        ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                        : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                    }
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {error && <p className="mt-4 text-xs text-red-400">{error}</p>}

        <div className="mt-6 flex items-center justify-between gap-3">
          {existing ? (
            <button
              onClick={handleDelete}
              disabled={deleting || saving}
              className="flex items-center gap-1.5 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2.5 text-sm text-red-300 transition-colors hover:border-red-400/60 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 size={14} />
              {deleting ? 'Removing...' : 'Remove Competition'}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="rounded-lg px-4 py-2.5 text-sm text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={!valid || saving}
              className="flex items-center gap-2 rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {saving && <Loader2 size={14} className="animate-spin" />}
              {saving ? 'Saving...' : existing ? 'Save Changes' : 'Create Competition'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
