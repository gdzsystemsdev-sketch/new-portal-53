import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { CATEGORIES, type CategoryKey, type PlatformConfig } from '@/lib/statistics';
import TypeToConfirmModal from '@/components/TypeToConfirmModal';
import { FIXED_PLATFORMS, type PlatformCategoryKey } from '@/lib/platformStore';
import { safeTrim } from '@/lib/strings';

interface OptionalPlatformsModalProps {
  open: boolean;
  config: PlatformConfig;
  onClose: () => void;
  onSave: (category: CategoryKey, slot: number, label: string) => Promise<void>;
  onDelete: (category: CategoryKey, slot: number) => Promise<void>;
}

export default function OptionalPlatformsModal({
  open,
  config,
  onClose,
  onSave,
  onDelete,
}: OptionalPlatformsModalProps) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{ category: CategoryKey; slot: number; label: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    const next: Record<string, string> = {};
    CATEGORIES.forEach(({ key }) => {
      config[key].forEach((slot) => {
        next[key + ':' + slot.slot] = slot.label;
      });
    });
    setDrafts(next);
  }, [open, config]);

  if (!open) return null;

  const fieldClass =
    'w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]/60';

  const commit = async (category: CategoryKey, slot: number) => {
    const draftKey = category + ':' + slot;
    const current = config[category].find((s) => s.slot === slot)?.label ?? '';
    const value = (drafts[draftKey] ?? '').trim();
    if (value && value !== current) await onSave(category, slot, value);
    if (!value && current) await onDelete(category, slot);
  };

  const handleAdd = async (category: CategoryKey) => {
    const draftKey = category + ':new';
    const value = (drafts[draftKey] ?? '').trim();
    if (!value) return;
    setBusy(true);
    try {
      await onSave(category, -1, value);
      setDrafts((prev) => ({ ...prev, [draftKey]: '' }));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (category: CategoryKey, slot: number) => {
    setBusy(true);
    try {
      await onDelete(category, slot);
      setPendingDelete(null);
    } finally {
      setBusy(false);
    }
  };

  const requestDelete = (category: CategoryKey, slot: number) => {
    const label = safeTrim(config[category].find((s) => s.slot === slot)?.label);
    if (!label) return;
    // Defensive: default platforms never get a delete affordance or a path.
    if (FIXED_PLATFORMS[category as PlatformCategoryKey].some((n) => n.toLowerCase() === label.toLowerCase())) return;
    setPendingDelete({ category, slot, label });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Edit optional platforms"
        className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#0A0A0A] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">Edit Optional Platforms</h3>
            <p className="mt-1 text-xs text-[#888888]">
              Rename or delete optional platforms, or add new ones. These appear across Statistics, Payouts, Staff, and the model portals.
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

        <div className="mt-6 space-y-5">
          {CATEGORIES.map(({ key, title }) => {
            const slots = config[key];
            const newDraft = drafts[key + ':new'] ?? '';
            return (
              <div key={key} className="rounded-xl border border-white/10 bg-[#111111] p-4">
                <h4 className="text-sm font-medium text-white">{title}</h4>
                <div className="mt-3 space-y-2">
                  {slots.length === 0 && (
                    <p className="text-xs text-[#666666]">No optional platforms yet — add one below.</p>
                  )}
                  {slots.map((slot) => {
                    const draftKey = key + ':' + slot.slot;
                    return (
                      <div key={slot.slot} className="flex items-center gap-2">
                        <input
                          className={fieldClass}
                          placeholder={'Optional ' + slot.slot}
                          value={drafts[draftKey] ?? slot.label}
                          onChange={(e) => setDrafts((prev) => ({ ...prev, [draftKey]: e.target.value }))}
                          onBlur={() => commit(key, slot.slot)}
                        />
                        <button
                          onClick={() => requestDelete(key, slot.slot)}
                          disabled={busy}
                          data-skip-delete-confirm
                          aria-label={'Delete ' + slot.label}
                          className="shrink-0 rounded-lg border border-red-400/30 bg-red-400/10 p-2.5 text-red-300 transition-colors hover:border-red-400/60 disabled:opacity-40"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <input
                    className={fieldClass}
                    placeholder={'Optional ' + (slots.length + 1) + ' — new platform name'}
                    value={newDraft}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [key + ':new']: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAdd(key);
                    }}
                  />
                  <button
                    onClick={() => handleAdd(key)}
                    disabled={busy || !newDraft.trim()}
                    aria-label={'Add optional platform to ' + title}
                    className="flex shrink-0 items-center gap-1.5 rounded-lg bg-[#FF1493] px-3 py-2.5 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus size={13} /> Add
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            Done
          </button>
        </div>
      </div>

      {pendingDelete && (
        <TypeToConfirmModal
          heading={'Delete "' + pendingDelete.label + '"?'}
          description="This removes the custom platform from the agency lists and every model it is assigned to. This cannot be undone."
          confirmWord={pendingDelete.label}
          busy={busy}
          onConfirm={() => handleDelete(pendingDelete.category, pendingDelete.slot)}
          onClose={() => setPendingDelete(null)}
        />
      )}
    </div>
  );
}
