import { useEffect, useState } from 'react';
import { X, ExternalLink } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  STAGES,
  type Creator,
  type CreatorStage,
} from '@/lib/supabase';

interface CreatorDrawerProps {
  creator: Creator | null;
  onClose: () => void;
  onUpdate: (id: string, patch: { stage?: CreatorStage; onboarding_progress?: number }) => Promise<void>;
}

export default function CreatorDrawer({ creator, onClose, onUpdate }: CreatorDrawerProps) {
  const navigate = useNavigate();
  const [stage, setStage] = useState<CreatorStage>('Pre-Onboarding');
  const [progress, setProgress] = useState(0);
  const [savingStage, setSavingStage] = useState(false);

  useEffect(() => {
    if (creator) {
      setStage(creator.stage);
      setProgress(creator.onboarding_progress);
    }
  }, [creator]);

  if (!creator) return null;

  const commitProgress = async (value: number) => {
    setProgress(value);
    if (value !== creator.onboarding_progress) {
      await onUpdate(creator.id, { onboarding_progress: value });
    }
  };

  const commitStage = async (next: CreatorStage) => {
    setStage(next);
    setSavingStage(true);
    try {
      await onUpdate(creator.id, { stage: next });
    } finally {
      setSavingStage(false);
    }
  };

  const fieldClass =
    'w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white outline-none transition-colors focus:border-[#FF1493]/60';

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={creator.display_name + ' profile'}
        className="absolute right-0 top-0 flex h-full w-full max-w-lg flex-col border-l border-white/10 bg-[#0A0A0A] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#FF1493]/15 text-base font-semibold text-[#FF1493]">
              {creator.display_name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">{creator.display_name}</h2>
              <p className="text-xs text-[#888888]">{creator.handle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close profile"
            className="rounded-lg p-2 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          <section className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Email</label>
              <div className={fieldClass}>{creator.email}</div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Stage</label>
              <select
                value={stage}
                onChange={(e) => commitStage(e.target.value as CreatorStage)}
                className={fieldClass}
              >
                {STAGES.map((s) => (
                  <option key={s} value={s} className="bg-[#111111]">{s}</option>
                ))}
              </select>
              {savingStage && <p className="mt-1.5 text-xs text-[#666666]">Saving...</p>}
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
                  onChange={(e) => commitProgress(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-[#FF1493]"
                />
                <span className="w-12 shrink-0 text-right text-sm text-white">{progress}%</span>
              </div>
            </div>
          </section>
        </div>

        <div className="border-t border-white/10 p-6">
          <button
            onClick={() => {
              onClose();
              navigate('/model-overview/' + creator.id);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#FF1493] px-4 py-3 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            <ExternalLink size={15} />
            View Full Model Overview
          </button>
        </div>
      </aside>
    </div>
  );
}
