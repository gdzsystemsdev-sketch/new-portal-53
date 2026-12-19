import { useEffect, useState } from 'react';
import { X, Loader as Loader2, Trash2 } from 'lucide-react';
import type { Creator } from '@/lib/supabase';
import { platformsForCategory, CATEGORIES, type PlatformConfig } from '@/lib/statistics';
import { STAFF_ROLES, type NewStaffInput, type StaffMember, type StaffRole } from '@/lib/staff';

interface StaffModalProps {
  open: boolean;
  creators: Creator[];
  platformConfig: PlatformConfig;
  existing: StaffMember | null;
  onClose: () => void;
  onCreate: (input: NewStaffInput) => Promise<boolean>;
  onUpdate: (id: string, patch: Partial<NewStaffInput>) => Promise<boolean>;
  onDelete: (id: string) => Promise<void>;
}

export default function StaffModal({
  open,
  creators,
  platformConfig,
  existing,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}: StaffModalProps) {
  const [name, setName] = useState('');
  const [role, setRole] = useState<StaffRole>('Chatter');
  const [creatorIds, setCreatorIds] = useState<string[]>([]);
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [shiftStart, setShiftStart] = useState('18:00');
  const [shiftEnd, setShiftEnd] = useState('02:00');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (existing) {
      setName(existing.name);
      setRole(existing.role);
      setCreatorIds(existing.assigned_creators.filter((id) => creators.some((c) => c.id === id)));
      setPlatforms(existing.dedicated_platforms);
      setShiftStart(existing.shift_start);
      setShiftEnd(existing.shift_end);
      setActive(existing.active);
    } else {
      setName('');
      setRole('Chatter');
      setCreatorIds([]);
      setPlatforms([]);
      setShiftStart('18:00');
      setShiftEnd('02:00');
      setActive(true);
    }
    setError(null);
  }, [open, existing, creators]);

  if (!open) return null;

  const fieldClass =
    'w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]/60';

  const toggleCreator = (id: string) =>
    setCreatorIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const togglePlatform = (platform: string) =>
    setPlatforms((prev) =>
      prev.includes(platform) ? prev.filter((x) => x !== platform) : [...prev, platform]
    );

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    const payload: NewStaffInput = {
      name: name.trim(),
      role,
      assigned_creators: creatorIds,
      dedicated_platforms: platforms,
      shift_start: shiftStart,
      shift_end: shiftEnd,
      active,
    };
    const ok = existing ? await onUpdate(existing.id, payload) : await onCreate(payload);
    setSaving(false);
    if (ok) {
      onClose();
    } else {
      setError('Could not save the staff member. Please try again.');
    }
  };

  const handleDelete = async () => {
    if (!existing || deleting) return;
    setDeleting(true);
    await onDelete(existing.id);
    setDeleting(false);
    onClose();
  };

  const valid = name.trim() !== '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={existing ? 'Edit staff member' : 'Add staff member'}
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#0A0A0A] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">{existing ? 'Edit Staff Member' : 'Add Staff Member'}</h3>
            <p className="mt-1 text-xs text-[#888888]">
              {existing ? 'Update assignments, platforms, or status.' : 'Add a team member and map them to the roster.'}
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
            <label className="mb-1.5 block text-xs text-[#888888]">Name</label>
            <input
              className={fieldClass}
              placeholder="e.g. Jordan"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Role</label>
            <div className="grid grid-cols-3 gap-2">
              {STAFF_ROLES.map((r) => (
                <button
                  key={r}
                  onClick={() => setRole(r)}
                  className={
                    'rounded-lg border px-3 py-2 text-xs transition-colors ' +
                    (role === r
                      ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                      : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                  }
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Assigned Creators</label>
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

          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Dedicated Platforms / Channels</label>
            {CATEGORIES.map(({ key, title }) => (
              <div key={key} className="mt-2">
                <p className="text-[10px] uppercase tracking-wide text-[#666666]">{title}</p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {platformsForCategory(key, platformConfig).map((platform) => {
                    const activeChip = platforms.includes(platform);
                    return (
                      <button
                        key={key + platform}
                        onClick={() => togglePlatform(platform)}
                        className={
                          'rounded-full border px-3 py-1.5 text-xs transition-colors ' +
                          (activeChip
                            ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                            : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                        }
                      >
                        {platform}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Shift Start</label>
              <input
                type="time"
                className={fieldClass}
                value={shiftStart}
                onChange={(e) => setShiftStart(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Shift End</label>
              <input
                type="time"
                className={fieldClass}
                value={shiftEnd}
                onChange={(e) => setShiftEnd(e.target.value)}
              />
            </div>
          </div>

          <button
            onClick={() => setActive((prev) => !prev)}
            className={
              'flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm transition-colors ' +
              (active
                ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
                : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
            }
          >
            {active ? 'Active' : 'Inactive'}
          </button>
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
              {deleting ? 'Removing...' : 'Remove Member'}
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
              {saving ? 'Saving...' : existing ? 'Save Changes' : 'Add Member'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
