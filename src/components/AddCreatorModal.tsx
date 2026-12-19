import { useState } from 'react';
import { X } from 'lucide-react';
import { STAGES, type CreatorStage } from '@/lib/supabase';

interface AddCreatorModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (input: { display_name: string; handle: string; email: string; onboarding_progress: number; stage: CreatorStage }) => Promise<void>;
}

export default function AddCreatorModal({ open, onClose, onAdd }: AddCreatorModalProps) {
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<CreatorStage>('Pre-Onboarding');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const valid = displayName.trim() !== '' && handle.trim() !== '' && email.trim() !== '';

  const handleSubmit = async () => {
    if (!valid || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onAdd({
        display_name: displayName.trim(),
        handle: handle.trim().startsWith('@') ? handle.trim() : '@' + handle.trim(),
        email: email.trim(),
        onboarding_progress: progress,
        stage,
      });
      setDisplayName('');
      setHandle('');
      setEmail('');
      setProgress(0);
      setStage('Pre-Onboarding');
      onClose();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Could not save the creator. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const fieldClass =
    'w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]/60';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Add creator"
        className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#0A0A0A] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">Add Creator</h3>
            <p className="mt-1 text-xs text-[#888888]">Add a new creator to the roster.</p>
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
            <input className={fieldClass} placeholder="Jessica" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Handle</label>
            <input className={fieldClass} placeholder="@jessica" value={handle} onChange={(e) => setHandle(e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Email</label>
            <input className={fieldClass} type="email" placeholder="jessica@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Onboarding Progress</label>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-[#FF1493]"
              />
              <span className="w-12 shrink-0 text-right text-sm text-white">{progress}%</span>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Stage</label>
            <div className="grid grid-cols-2 gap-2">
              {STAGES.map((s) => (
                <button
                  key={s}
                  onClick={() => setStage(s)}
                  className={
                    'rounded-lg border px-3 py-2 text-sm transition-colors ' +
                    (stage === s
                      ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                      : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                  }
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {error && <p className="mt-4 text-xs text-red-400">{error}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2.5 text-sm text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!valid || saving}
            className="rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? 'Saving...' : 'Add Creator'}
          </button>
        </div>
      </div>
    </div>
  );
}
