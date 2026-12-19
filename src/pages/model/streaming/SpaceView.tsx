import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Plus, X } from 'lucide-react';
import {
  OUTFIT_PRESETS,
  ROOM_PRESETS,
  TECH_PRESETS,
  TOY_PRESETS,
  newId,
  type SpaceCategoryKey,
  type SpaceData,
  type SpaceItem,
} from '@/lib/modelStreaming';

interface SpaceViewProps {
  space: SpaceData;
  onSave: (space: SpaceData) => boolean;
  onBack: () => void;
}

const TABS: { key: SpaceCategoryKey; label: string }[] = [
  { key: 'tech', label: 'Tech & Camera' },
  { key: 'toys', label: 'Interactive Toys' },
  { key: 'room', label: 'Streaming Space' },
  { key: 'outfits', label: 'Outfits & Wardrobe' },
];

const PRESETS: Record<SpaceCategoryKey, string[]> = {
  tech: TECH_PRESETS,
  toys: TOY_PRESETS,
  room: ROOM_PRESETS,
  outfits: OUTFIT_PRESETS,
};

const ADD_HINT: Record<SpaceCategoryKey, string> = {
  tech: '+ Add custom tech/equipment item',
  toys: '+ Add custom toy',
  room: '+ Add custom space detail',
  outfits: '+ Add custom outfit / wardrobe item',
};

export default function SpaceView({ space, onSave, onBack }: SpaceViewProps) {
  const [draft, setDraft] = useState<SpaceData>(space);
  const [tab, setTab] = useState<SpaceCategoryKey>('tech');
  const [customInput, setCustomInput] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(space);
  }, [space]);

  const items = draft[tab];

  const setItems = (next: SpaceItem[]) => setDraft({ ...draft, [tab]: next });

  const togglePreset = (label: string) => {
    const existing = items.find((i) => i.label === label);
    if (existing) {
      setItems(items.filter((i) => i.label !== label));
      return;
    }
    setItems([...items, { id: newId(), label, status: 'ready' }]);
  };

  const addCustom = () => {
    const label = customInput.trim();
    if (!label) return;
    if (items.some((i) => i.label.toLowerCase() === label.toLowerCase())) {
      setCustomInput('');
      return;
    }
    setItems([...items, { id: newId(), label, status: 'ready' }]);
    setCustomInput('');
  };

  const toggleStatus = (id: string) => {
    setItems(
      items.map((i) => (i.id === id ? { ...i, status: i.status === 'ready' ? 'setup' : 'ready' } : i))
    );
  };

  const removeItem = (id: string) => setItems(items.filter((i) => i.id !== id));

  const save = () => {
    setError(null);
    const cleaned: SpaceData = {
      tech: draft.tech.map(({ id, label, status }) => ({ id, label, status })),
      toys: draft.toys.map(({ id, label, status }) => ({ id, label, status })),
      room: draft.room.map(({ id, label, status }) => ({ id, label, status })),
      outfits: draft.outfits.map(({ id, label, status }) => ({ id, label, status })),
      roomNotes: draft.roomNotes.trim(),
    };
    const ok = onSave(cleaned);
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
        <h1 className="text-[25px] font-bold leading-tight text-white">My Space &amp; Outfits</h1>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-[#888888]">
          Selectable tech, toys, room setup &amp; wardrobe items
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const active = tab === t.key;
          const count = draft[t.key].length;
          return (
            <button
              key={t.key}
              onClick={() => {
                setTab(t.key);
                setCustomInput('');
              }}
              className={
                'flex min-h-[48px] items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors ' +
                (active
                  ? 'border-[#FF1493] bg-[#FF1493]/15 text-[#FF1493]'
                  : 'border-white/10 bg-[#111111] text-[#888888] hover:text-white')
              }
            >
              {t.label}
              {count > 0 && (
                <span className="rounded-full bg-black/40 px-2 py-0.5 text-xs">{count}</span>
              )}
            </button>
          );
        })}
      </div>

      <section className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5 sm:p-6">
        <p className="text-base font-semibold text-white">
          {TABS.find((t) => t.key === tab)?.label}
        </p>
        <p className="mt-1 text-sm text-[#888888]">
          Tap an item to select it{tab === 'toys' ? ' — tap again on a selected toy to flip its status' : ''}.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {PRESETS[tab].map((preset) => {
            const active = items.some((i) => i.label === preset);
            return (
              <button
                key={preset}
                onClick={() => togglePreset(preset)}
                className={
                  'flex min-h-[48px] items-center rounded-xl border px-4 text-sm font-semibold transition-colors ' +
                  (active
                    ? 'border-[#FF1493] bg-[#FF1493]/15 text-[#FF1493]'
                    : 'border-white/10 bg-[#111111] text-[#888888] hover:border-white/25 hover:text-white')
                }
              >
                {active && <Check size={15} className="mr-1.5" />}
                {preset}
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex gap-2">
          <input
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustom();
              }
            }}
            placeholder={ADD_HINT[tab]}
            className="min-h-[52px] w-full rounded-xl border border-white/10 bg-[#111111] px-4 text-base text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]"
          />
          <button
            onClick={addCustom}
            disabled={!customInput.trim()}
            aria-label="Add custom item"
            className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl bg-[#FF1493] text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus size={20} />
          </button>
        </div>

        {items.length > 0 && (
          <div className="mt-5 space-y-2">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#111111] px-4 py-3"
              >
                <button
                  onClick={() => tab === 'toys' && toggleStatus(item.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="block truncate text-base font-semibold text-white">{item.label}</span>
                  {tab === 'toys' && (
                    <span
                      className={
                        'mt-0.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ' +
                        (item.status === 'ready'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-amber-500/15 text-amber-400')
                      }
                    >
                      {item.status === 'ready' ? 'Ready' : 'Needs Setup'}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => removeItem(item.id)}
                  aria-label={'Remove ' + item.label}
                  className="shrink-0 rounded-lg p-2 text-[#666666] transition-colors hover:bg-white/5 hover:text-red-400"
                >
                  <X size={16} />
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === 'room' && (
          <div className="mt-5">
            <label className="mb-2 block text-base font-semibold text-white">Quick Room Notes</label>
            <textarea
              value={draft.roomNotes}
              onChange={(e) => setDraft({ ...draft, roomNotes: e.target.value })}
              rows={3}
              placeholder="e.g. Tripod needs a new clamp — book daytime slots until fixed"
              className="min-h-[96px] w-full resize-none rounded-xl border border-white/10 bg-[#111111] px-4 py-3 text-base text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]"
            />
          </div>
        )}
      </section>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <button
        onClick={save}
        className={
          'flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl px-6 text-base font-semibold text-white transition-opacity hover:opacity-90 ' +
          (saved ? 'bg-emerald-500' : 'bg-[#FF1493]')
        }
      >
        {saved && <Check size={18} />}
        {saved ? 'Saved' : 'Save Space & Outfits'}
      </button>
    </div>
  );
}
