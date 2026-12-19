import { useEffect, useState } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { CONTACT_PREF_OPTIONS, type StreamingInfo } from '@/lib/modelStreaming';

interface InfoViewProps {
  info: StreamingInfo;
  onSave: (info: StreamingInfo) => boolean;
  onBack: () => void;
}

const FIELD_CLASS =
  'min-h-[52px] w-full rounded-xl border border-white/10 bg-[#111111] px-4 text-base text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]';

export default function InfoView({ info, onSave, onBack }: InfoViewProps) {
  const [draft, setDraft] = useState<StreamingInfo>(info);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(info);
  }, [info]);

  const save = () => {
    setError(null);
    const ok = onSave({
      stageName: draft.stageName.trim(),
      timezone: draft.timezone.trim(),
      languages: draft.languages.trim(),
      vibeTags: draft.vibeTags.trim(),
      contactPref: draft.contactPref.trim(),
    });
    if (ok) {
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2000);
    } else {
      setError('Could not save — your device storage may be full.');
    }
  };

  return (
    <div className="w-full space-y-6">
      <button
        onClick={onBack}
        className="flex min-h-[48px] items-center gap-2 rounded-xl px-1 text-base font-semibold text-[#FF1493] transition-colors hover:text-white"
      >
        <ArrowLeft size={20} /> Back to Live Streaming Hub
      </button>
      <div>
        <h1 className="text-[25px] font-bold leading-tight text-white">My Info</h1>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-[#888888]">
          Stage name, timezone, languages &amp; contact preferences
        </p>
      </div>

      {info.stageName === '' && draft.stageName === '' && (
        <div className="rounded-2xl border border-dashed border-white/10 bg-[#0A0A0A] p-5 text-center">
          <p className="text-base leading-relaxed text-[#888888]">
            This is empty right now — fill in whatever you already know and save. You can update it any
            time.
          </p>
        </div>
      )}

      <section className="space-y-5 rounded-2xl border border-white/10 bg-[#0A0A0A] p-5 sm:p-6">
        <div>
          <label className="mb-2 block text-base font-semibold text-white">Stage Name</label>
          <input
            className={FIELD_CLASS}
            placeholder="e.g. Sara"
            value={draft.stageName}
            onChange={(e) => setDraft({ ...draft, stageName: e.target.value })}
          />
        </div>

        <div>
          <label className="mb-2 block text-base font-semibold text-white">Timezone</label>
          <input
            className={FIELD_CLASS}
            placeholder="e.g. CET (Europe/Berlin)"
            value={draft.timezone}
            onChange={(e) => setDraft({ ...draft, timezone: e.target.value })}
          />
          <button
            onClick={() =>
              setDraft({ ...draft, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || draft.timezone })
            }
            className="mt-2 text-sm text-[#FF1493] hover:underline"
          >
            Use my device timezone
          </button>
        </div>

        <div>
          <label className="mb-2 block text-base font-semibold text-white">Languages Spoken</label>
          <input
            className={FIELD_CLASS}
            placeholder="e.g. English, Spanish"
            value={draft.languages}
            onChange={(e) => setDraft({ ...draft, languages: e.target.value })}
          />
        </div>

        <div>
          <label className="mb-2 block text-base font-semibold text-white">Bio / Vibe Tags</label>
          <textarea
            className={FIELD_CLASS + ' min-h-[90px] resize-none py-3'}
            placeholder="e.g. cozy, playful, gamer girl, late-night chats"
            value={draft.vibeTags}
            onChange={(e) => setDraft({ ...draft, vibeTags: e.target.value })}
          />
          <p className="mt-2 text-sm text-[#666666]">Short words that describe your energy on stream.</p>
        </div>

        <div>
          <label className="mb-2 block text-base font-semibold text-white">
            Emergency / Manager Contact Preference
          </label>
          <div className="grid grid-cols-2 gap-2">
            {CONTACT_PREF_OPTIONS.map((option) => {
              const active = draft.contactPref === option;
              return (
                <button
                  key={option}
                  onClick={() => setDraft({ ...draft, contactPref: active ? '' : option })}
                  className={
                    'min-h-[48px] rounded-xl border px-3 text-sm font-semibold transition-colors ' +
                    (active
                      ? 'border-[#FF1493] bg-[#FF1493]/15 text-[#FF1493]'
                      : 'border-white/10 bg-[#111111] text-[#888888] hover:border-white/25 hover:text-white')
                  }
                >
                  {option}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-sm text-[#666666]">
            How your manager should reach you if a stream goes down.
          </p>
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <button
          onClick={save}
          className={
            'flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl px-6 text-base font-semibold text-white transition-opacity hover:opacity-90 ' +
            (saved ? 'bg-emerald-500' : 'bg-[#FF1493]')
          }
        >
          {saved && <Check size={18} />}
          {saved ? 'Saved' : 'Save My Info'}
        </button>
      </section>
    </div>
  );
}
