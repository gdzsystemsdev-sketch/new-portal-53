import { useEffect, useState } from 'react';
import { X, Loader as Loader2, Trash2 } from 'lucide-react';
import { type Creator } from '@/lib/supabase';
import { CATEGORIES, type CategoryKey } from '@/lib/statistics';
import { SHIFT_STATUSES, type NewShiftInput, type Shift, type ShiftStatus } from '@/lib/schedule';
import { platformNamesForCategory } from '@/lib/platformStore';

interface ShiftModalProps {
  open: boolean;
  creators: Creator[];
  date: string;
  existing: Shift | null;
  onClose: () => void;
  onCreate: (input: NewShiftInput) => Promise<boolean>;
  onUpdate: (id: string, patch: Partial<NewShiftInput>) => Promise<boolean>;
  onDelete: (id: string) => Promise<void>;
}

export default function ShiftModal({
  open,
  creators,
  date,
  existing,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}: ShiftModalProps) {
  const [creatorId, setCreatorId] = useState('');
  const [shiftDate, setShiftDate] = useState(date);
  const [startTime, setStartTime] = useState('20:00');
  const [endTime, setEndTime] = useState('02:00');
  const [category, setCategory] = useState<CategoryKey>('streaming');
  const [platform, setPlatform] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<ShiftStatus>('Scheduled');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (existing) {
      setCreatorId(existing.creator_id);
      setShiftDate(existing.shift_date);
      setStartTime(existing.start_time);
      setEndTime(existing.end_time);
      setCategory(existing.category);
      setPlatform(existing.platform);
      setNotes(existing.notes);
      setStatus(existing.status);
    } else {
      setCreatorId(creators[0]?.id ?? '');
      setShiftDate(date);
      setStartTime('20:00');
      setEndTime('02:00');
      setCategory('streaming');
      setPlatform(platformNamesForCategory('streaming')[0] ?? '');
      setNotes('');
      setStatus('Scheduled');
    }
    setError(null);
  }, [open, existing, date, creators]);

  if (!open) return null;

  const platforms = platformNamesForCategory(category);
  const validPlatform = platforms.includes(platform) ? platform : platforms[0];

  const fieldClass =
    'w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]/60';

  const handleCategoryChange = (next: CategoryKey) => {
    setCategory(next);
    setPlatform(platformNamesForCategory(next)[0] ?? '');
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    const payload: NewShiftInput = {
      creator_id: creatorId,
      shift_date: shiftDate,
      start_time: startTime,
      end_time: endTime,
      category,
      platform: validPlatform,
      notes: notes.trim(),
      status,
    };
    const ok = existing ? await onUpdate(existing.id, payload) : await onCreate(payload);
    setSaving(false);
    if (ok) {
      onClose();
    } else {
      setError('Could not save the shift. Please try again.');
    }
  };

  const handleDelete = async () => {
    if (!existing || deleting) return;
    setDeleting(true);
    await onDelete(existing.id);
    setDeleting(false);
    onClose();
  };

  const valid = creatorId !== '' && shiftDate !== '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={existing ? 'Edit shift' : 'Assign shift'}
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#0A0A0A] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">{existing ? 'Edit Shift' : 'Assign Shift'}</h3>
            <p className="mt-1 text-xs text-[#888888]">
              {existing ? 'Adjust times, reassign, or change the status.' : 'Book a shift block for a creator on the roster.'}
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
            <label className="mb-1.5 block text-xs text-[#888888]">Model</label>
            <select
              className={fieldClass}
              value={creatorId}
              onChange={(e) => setCreatorId(e.target.value)}
            >
              {creators.map((creator) => (
                <option key={creator.id} value={creator.id} className="bg-[#111111]">
                  {creator.display_name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Date</label>
              <input
                type="date"
                className={fieldClass}
                value={shiftDate}
                onChange={(e) => setShiftDate(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Start Time</label>
              <input
                type="time"
                className={fieldClass}
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">End Time</label>
              <input
                type="time"
                className={fieldClass}
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Platform Category</label>
            <div className="grid grid-cols-3 gap-2">
              {CATEGORIES.map(({ key, title }) => (
                <button
                  key={key}
                  onClick={() => handleCategoryChange(key)}
                  className={
                    'rounded-lg border px-3 py-2 text-xs transition-colors ' +
                    (category === key
                      ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                      : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                  }
                >
                  {title}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Platform / Channel</label>
            <select
              className={fieldClass}
              value={validPlatform}
              onChange={(e) => setPlatform(e.target.value)}
            >
              {platforms.map((p) => (
                <option key={p} value={p} className="bg-[#111111]">
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Notes (optional)</label>
            <textarea
              className={fieldClass + ' min-h-[70px] resize-y'}
              placeholder="Anything worth flagging for this shift"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {existing && (
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Status</label>
              <div className="grid grid-cols-3 gap-2">
                {SHIFT_STATUSES.map((s) => (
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
              {deleting ? 'Removing...' : 'Remove Shift'}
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
              {saving ? 'Saving...' : existing ? 'Save Changes' : 'Book Shift'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
