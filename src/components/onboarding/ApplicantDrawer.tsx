import { useEffect, useState } from 'react';
import { X, Loader as Loader2, Trash2, CircleCheck as CheckCircle2 } from 'lucide-react';
import {
  APPLICANT_STAGES,
  DISCOVERY_STATUSES,
  PATH_PILL_CLASS,
  PATH_TITLE,
  STAGE_PILL_CLASS,
  checklistKeysFor,
  checklistProgress,
  type Applicant,
  type ApplicantStage,
  type DiscoveryStatus,
} from '@/lib/onboarding';
import { deleteApplicant, updateApplicant } from '@/lib/onboarding';

interface ApplicantDrawerProps {
  applicant: Applicant;
  onClose: () => void;
  onUpdate: (id: string, patch: Parameters<typeof updateApplicant>[1]) => Promise<boolean>;
  onActivate: (applicant: Applicant) => Promise<boolean>;
}

const AUDIT_GROUPS: { key: 'hardware' | 'toys' | 'wardrobe' | 'environments'; title: string; options: string[] }[] = [
  {
    key: 'hardware',
    title: 'Hardware & Devices',
    options: ['Smartphones', 'Laptops/PCs', 'Webcams', 'Ring Lights', 'Microphones'],
  },
  {
    key: 'toys',
    title: 'Interactive Toys',
    options: ['Lovense Lush 3', 'Domi', 'Max/Nora', 'Hush', 'Other'],
  },
  {
    key: 'wardrobe',
    title: 'Wardrobe & Styling Outfits',
    options: ['Lingerie', 'Casual', 'Swimwear', 'Costumes/Roleplay'],
  },
  {
    key: 'environments',
    title: 'Verified Streaming Environments',
    options: ['Bedroom', 'Living Room', 'Shower/Bathroom', 'Outdoors', 'Pool Area', 'House Yard', 'Custom'],
  },
];

export default function ApplicantDrawer({ applicant, onClose, onUpdate, onActivate }: ApplicantDrawerProps) {
  const [checklist, setChecklist] = useState<Record<string, boolean>>(applicant.checklist);
  const [audits, setAudits] = useState({
    hardware: applicant.hardware,
    toys: applicant.toys,
    wardrobe: applicant.wardrobe,
    environments: applicant.environments,
  });
  const [requests, setRequests] = useState(applicant.equipment_requests);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setChecklist(applicant.checklist);
    setAudits({
      hardware: applicant.hardware,
      toys: applicant.toys,
      wardrobe: applicant.wardrobe,
      environments: applicant.environments,
    });
    setRequests(applicant.equipment_requests);
  }, [applicant]);

  const keys = checklistKeysFor(applicant.path);
  const progress = checklistProgress({ path: applicant.path, checklist });

  const handleChecklistToggle = async (key: string) => {
    const next = { ...checklist, [key]: !checklist[key] };
    setChecklist(next);
    setSavingKey(key);
    const ok = await onUpdate(applicant.id, { checklist: next });
    if (!ok) setChecklist(checklist);
    setSavingKey(null);
  };

  const handleAuditToggle = async (group: keyof typeof audits, option: string) => {
    const list = audits[group];
    const nextList = list.includes(option) ? list.filter((o) => o !== option) : [...list, option];
    const next = { ...audits, [group]: nextList };
    setAudits(next);
    setSavingKey(group + option);
    const ok = await onUpdate(applicant.id, { [group]: nextList });
    if (!ok) setAudits(audits);
    setSavingKey(null);
  };

  const handleRequestsSave = async () => {
    setSavingKey('requests');
    const ok = await onUpdate(applicant.id, { equipment_requests: requests.trim() });
    if (!ok) setError('Could not save the upgrade request.');
    setSavingKey(null);
  };

  const handleDiscoveryChange = async (next: DiscoveryStatus) => {
    setSavingKey('discovery');
    const ok = await onUpdate(applicant.id, { discovery_status: next });
    if (!ok) setError('Could not update the discovery call status.');
    setSavingKey(null);
  };

  const handleStageChange = async (next: ApplicantStage) => {
    setSavingKey('stage');
    const ok = await onUpdate(applicant.id, { stage: next });
    if (!ok) setError('Could not advance the stage.');
    setSavingKey(null);
  };

  const handleApprove = async () => {
    if (approving) return;
    setApproving(true);
    setError(null);
    const ok = await onUpdate(applicant.id, { activated: true });
    if (ok) {
      const activated = await onActivate(applicant);
      if (!activated) {
        await onUpdate(applicant.id, { activated: false });
        setError('Could not approve the applicant onto the roster. Please try again.');
      } else {
        onClose();
      }
    } else {
      setError('Could not approve the applicant onto the roster. Please try again.');
    }
    setApproving(false);
  };

  const handleDelete = async () => {
    const ok = await deleteApplicant(applicant.id);
    if (ok) onClose();
  };

  const chipClass = (active: boolean) =>
    'rounded-full border px-3 py-1.5 text-xs transition-colors ' +
    (active
      ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
      : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white');

  const fieldClass =
    'w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]/60';

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={'Applicant review for ' + applicant.name}
        className="absolute right-0 top-0 flex h-full w-full max-w-xl flex-col border-l border-white/10 bg-[#0A0A0A] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#FF1493]/15 text-base font-semibold text-[#FF1493]">
              {applicant.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">{applicant.name}</h2>
              <p className="text-xs text-[#888888]">{applicant.handle}</p>
            </div>
            <span
              className={
                'ml-2 inline-block rounded-full border px-3 py-1 text-[10px] ' + PATH_PILL_CLASS[applicant.path]
              }
            >
              {PATH_TITLE[applicant.path]}
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close review drawer"
            className="rounded-lg p-2 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-8 overflow-y-auto p-6">
          <div className="flex flex-wrap gap-3 text-xs text-[#888888]">
            <span>
              Email <span className="text-white">{applicant.email || '—'}</span>
            </span>
            <span>
              Contact <span className="text-white">{applicant.contact || '—'}</span>
            </span>
          </div>

          <section>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-white">Verification &amp; Account Setup Checklist</h3>
              <span className="text-xs text-[#FF1493]">{progress}%</span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[#FF1493] transition-all" style={{ width: progress + '%' }} />
            </div>
            <div className="mt-4 space-y-2">
              {keys.map((item) => {
                const checked = !!checklist[item.key];
                return (
                  <button
                    key={item.key}
                    onClick={() => handleChecklistToggle(item.key)}
                    disabled={savingKey === item.key}
                    className={
                      'flex w-full items-center justify-between rounded-xl border px-4 py-3 text-sm transition-colors ' +
                      (checked
                        ? 'border-emerald-400/30 bg-emerald-400/5 text-white'
                        : 'border-white/10 bg-[#111111] text-[#888888] hover:border-white/25')
                    }
                  >
                    <span>{item.label}</span>
                    {checked ? (
                      <CheckCircle2 size={16} className="text-emerald-400" />
                    ) : (
                      <span className="h-4 w-4 rounded-full border border-white/20" />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <h3 className="text-sm font-medium text-white">Hardware, Toys &amp; Streaming Spaces Audit</h3>
            <p className="mt-1 text-xs text-[#888888]">Submitted equipment and verified spaces.</p>
            <div className="mt-4 space-y-4">
              {AUDIT_GROUPS.map((group) => (
                <div key={group.key} className="rounded-xl border border-white/10 bg-[#111111] p-4">
                  <h4 className="text-xs font-medium text-white">{group.title}</h4>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {group.options.map((option) => (
                      <button
                        key={option}
                        onClick={() => handleAuditToggle(group.key, option)}
                        disabled={savingKey === group.key + option}
                        className={chipClass(audits[group.key].includes(option))}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <div className="rounded-xl border border-white/10 bg-[#111111] p-4">
                <h4 className="text-xs font-medium text-white">Equipment Upgrade Requests</h4>
                <textarea
                  className={fieldClass + ' mt-3 min-h-[70px] resize-y'}
                  placeholder="Requested gear or upgrades"
                  value={requests}
                  onChange={(e) => setRequests(e.target.value)}
                  onBlur={handleRequestsSave}
                />
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="text-sm font-medium text-white">Admin Decision Controls</h3>
            <div className="rounded-xl border border-white/10 bg-[#111111] p-4">
              <h4 className="text-xs font-medium text-white">Discovery Call Status</h4>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {DISCOVERY_STATUSES.map((s) => (
                  <button
                    key={s}
                    onClick={() => handleDiscoveryChange(s)}
                    className={
                      'rounded-lg border px-2 py-2 text-xs transition-colors ' +
                      (applicant.discovery_status === s
                        ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                        : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                    }
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#111111] p-4">
              <h4 className="text-xs font-medium text-white">Pipeline Stage</h4>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {APPLICANT_STAGES.map((s, index) => (
                  <button
                    key={s}
                    onClick={() => handleStageChange(s)}
                    className={
                      'flex items-center gap-1.5 rounded-lg border px-2 py-2 text-xs transition-colors ' +
                      (applicant.stage === s
                        ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                        : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                    }
                  >
                    <span className="text-[10px] text-[#666666]">{index + 1}</span>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-white/10 px-6 py-4">
          <button
            onClick={handleDelete}
            className="flex items-center gap-1.5 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2.5 text-sm text-red-300 transition-colors hover:border-red-400/60"
          >
            <Trash2 size={14} />
            Delete Applicant
          </button>
          {applicant.activated ? (
            <span className="flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-4 py-2.5 text-sm text-emerald-300">
              <CheckCircle2 size={15} />
              Activated on Roster
            </span>
          ) : (
            <button
              onClick={handleApprove}
              disabled={approving}
              className="flex items-center gap-2 rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {approving && <Loader2 size={14} className="animate-spin" />}
              {approving ? 'Activating...' : 'Approve & Activate on Roster'}
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
