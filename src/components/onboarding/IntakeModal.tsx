import { useEffect, useState } from 'react';
import { X, Loader as Loader2 } from 'lucide-react';
import {
  APPLICANT_STAGES,
  DISCOVERY_STATUSES,
  ONBOARDING_PATHS,
  PATH_TITLE,
  type ApplicantStage,
  type DiscoveryStatus,
  type NewApplicantInput,
  type OnboardingPath,
} from '@/lib/onboarding';

interface IntakeModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (input: NewApplicantInput) => Promise<boolean>;
}

export default function IntakeModal({ open, onClose, onCreate }: IntakeModalProps) {
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [contact, setContact] = useState('');
  const [path, setPath] = useState<OnboardingPath>('path_a');
  const [discovery, setDiscovery] = useState<DiscoveryStatus>('Not Scheduled');
  const [stage, setStage] = useState<ApplicantStage>('Application Review');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setHandle('');
    setEmail('');
    setContact('');
    setPath('path_a');
    setDiscovery('Not Scheduled');
    setStage('Application Review');
    setError(null);
  }, [open]);

  if (!open) return null;

  const fieldClass =
    'w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]/60';

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    const ok = await onCreate({
      name: name.trim(),
      handle: handle.trim().startsWith('@') ? handle.trim() : '@' + handle.trim(),
      email: email.trim(),
      contact: contact.trim(),
      path,
      discovery_status: discovery,
      stage,
    });
    setSaving(false);
    if (ok) {
      onClose();
    } else {
      setError('Could not save the applicant. Please try again.');
    }
  };

  const valid = name.trim() !== '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Add applicant"
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#0A0A0A] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">Add Applicant / Intake</h3>
            <p className="mt-1 text-xs text-[#888888]">Log a prospective creator into the intake pipeline.</p>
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Name</label>
              <input className={fieldClass} placeholder="Jessica" value={name} onChange={(e) => setName(e.target.value)} />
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
              <label className="mb-1.5 block text-xs text-[#888888]">WhatsApp / Contact</label>
              <input className={fieldClass} placeholder="+1 555 000 0000" value={contact} onChange={(e) => setContact(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Onboarding Path</label>
            <div className="grid grid-cols-3 gap-2">
              {ONBOARDING_PATHS.map((p) => (
                <button
                  key={p}
                  onClick={() => setPath(p)}
                  className={
                    'rounded-lg border px-2 py-2 text-xs transition-colors ' +
                    (path === p
                      ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                      : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                  }
                >
                  {PATH_TITLE[p]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Discovery Call Status</label>
            <div className="grid grid-cols-3 gap-2">
              {DISCOVERY_STATUSES.map((s) => (
                <button
                  key={s}
                  onClick={() => setDiscovery(s)}
                  className={
                    'rounded-lg border px-3 py-2 text-xs transition-colors ' +
                    (discovery === s
                      ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                      : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                  }
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Initial Stage</label>
            <div className="grid grid-cols-2 gap-2">
              {APPLICANT_STAGES.map((s) => (
                <button
                  key={s}
                  onClick={() => setStage(s)}
                  className={
                    'rounded-lg border px-3 py-2 text-xs transition-colors ' +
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
            onClick={handleSave}
            disabled={!valid || saving}
            className="flex items-center gap-2 rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving && <Loader2 size={14} className="animate-spin" />}
            {saving ? 'Saving...' : 'Add Applicant'}
          </button>
        </div>
      </div>
    </div>
  );
}
