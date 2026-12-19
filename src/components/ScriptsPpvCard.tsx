import { useEffect, useState } from 'react';
import { Check, CirclePlay, Pencil, Plus, X } from 'lucide-react';
import {
  SCRIPT_PPV_CATEGORIES,
  SCRIPT_PPV_CUSTOM_CATEGORY,
  addScript,
  deleteScript,
  formatScriptStamp,
  loadAllScripts,
  updateScript,
  type ScriptPpvCategory,
  type ScriptPpvEntry,
} from '@/lib/scriptsPpv';
import { safeTrim } from '@/lib/strings';
import { subscribe } from '@/lib/snapshotStore';

interface ScriptsPpvCardProps {
  creatorId: string;
}

function ScriptEditor({
  creatorId,
  category,
  heading,
  entries,
  showCustomTag,
}: {
  creatorId: string;
  category: ScriptPpvCategory | typeof SCRIPT_PPV_CUSTOM_CATEGORY;
  heading: string;
  entries: ScriptPpvEntry[];
  showCustomTag: boolean;
}) {
  const [customTag, setCustomTag] = useState('');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [editingId, setEditingId] = useState('');
  const [editCustomTag, setEditCustomTag] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editText, setEditText] = useState('');
  const [saveError, setSaveError] = useState(false);

  const submit = () => {
    if (!safeTrim(text)) return;
    if (!addScript(creatorId, category, customTag, title, text)) {
      setSaveError(true);
      return;
    }
    setSaveError(false);
    setCustomTag('');
    setTitle('');
    setText('');
  };

  const startEdit = (entry: ScriptPpvEntry) => {
    setEditingId(entry.id);
    setEditCustomTag(entry.customTag);
    setEditTitle(entry.title);
    setEditText(entry.text);
  };

  const commitEdit = () => {
    if (!safeTrim(editText)) return;
    if (!updateScript(creatorId, category, editingId, editCustomTag, editTitle, editText)) {
      setSaveError(true);
      return;
    }
    setSaveError(false);
    setEditingId('');
  };

  const remove = (entryId: string) => {
    if (!deleteScript(creatorId, category, entryId)) setSaveError(true);
  };

  return (
    <div className="rounded-xl border border-white/5 bg-black/40 p-4">
      <p className="mb-3 text-xs font-medium uppercase tracking-wide text-[#FF1493]">{heading}</p>

      {entries.length === 0 ? (
        <p className="mb-3 rounded-lg border border-white/5 bg-black/40 px-3 py-2 text-sm text-[#666666]">
          No scripts added yet
        </p>
      ) : (
        <div className="mb-3 space-y-2">
          {entries.map((entry) =>
            editingId === entry.id ? (
              <div key={entry.id} className="rounded-lg border border-[#FF1493]/40 bg-[#FF1493]/5 p-3">
                <div className="mb-2 grid gap-2 sm:grid-cols-2">
                  {showCustomTag && (
                    <input
                      value={editCustomTag}
                      onChange={(e) => setEditCustomTag(e.target.value)}
                      placeholder="Custom tag / category name"
                      className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
                    />
                  )}
                  <input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="Title (optional)"
                    className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
                  />
                </div>
                <textarea
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  rows={4}
                  placeholder="Script / shot sequence text"
                  className="w-full resize-none rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
                />
                <div className="mt-2 flex justify-end gap-2">
                  <button
                    onClick={() => setEditingId('')}
                    className="rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-[#CCCCCC] transition-colors hover:border-white/25 hover:text-white"
                  >
                    <X size={13} />
                  </button>
                  <button
                    onClick={commitEdit}
                    disabled={!safeTrim(editText)}
                    className="rounded-lg bg-[#FF1493] px-2.5 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    <Check size={13} />
                  </button>
                </div>
              </div>
            ) : (
              <div key={entry.id} className="rounded-lg bg-white/5 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-xs font-semibold text-white">
                    {safeTrim(entry.title) || (showCustomTag ? safeTrim(entry.customTag) || 'Script' : 'Script')}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => startEdit(entry)}
                      aria-label="Edit script"
                      className="rounded p-1 text-[#888888] transition-colors hover:text-white"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      onClick={() => remove(entry.id)}
                      aria-label="Delete script"
                      className="rounded p-1 text-[#888888] transition-colors hover:text-red-400"
                    >
                      <X size={13} />
                    </button>
                  </span>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-white">{entry.text}</p>
                <p className="mt-1 text-xs text-[#666666]">{formatScriptStamp(entry.updatedAt || entry.createdAt || '')}</p>
              </div>
            )
          )}
        </div>
      )}

      <div className="space-y-2">
        {showCustomTag && (
          <input
            value={customTag}
            onChange={(e) => setCustomTag(e.target.value)}
            placeholder="Custom tag / category name"
            className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
          />
        )}
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title (optional)"
          className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
        />
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          placeholder="Write a script or shot sequence for this model…"
          className="w-full resize-none rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
        />
        <button
          onClick={submit}
          disabled={!safeTrim(text)}
          className="flex items-center gap-1.5 rounded-lg bg-[#FF1493] px-3 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          <Plus size={13} /> Add Script
        </button>
        {saveError && (
          <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
            Your device storage is full — this script could not be saved.
          </p>
        )}
      </div>
    </div>
  );
}

export default function ScriptsPpvCard({ creatorId }: ScriptsPpvCardProps) {
  const id = safeTrim(creatorId);
  const [entries, setEntries] = useState<ScriptPpvEntry[] | null>(null);

  useEffect(() => {
    if (!id) {
      setEntries(null);
      return;
    }
    const rebuild = () => {
      setEntries(loadAllScripts(id));
    };
    rebuild();
    const unsubscribe = subscribe(rebuild);
    const onStorage = (event: StorageEvent) => {
      if (event.key && event.key.startsWith('minicookies_')) rebuild();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      unsubscribe();
      window.removeEventListener('storage', onStorage);
    };
  }, [id]);

  if (!id) return null;

  const list = entries ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <CirclePlay size={18} style={{ color: '#FF1493' }} />
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-white">Scripts &amp; PPV Flows</h3>
          <p className="mt-0.5 text-xs text-[#888888]">
            {list.length === 0
              ? 'Write scripts and shot sequences per category — the model sees them read-only on her Scripts & PPV Flows page.'
              : list.length + (list.length === 1 ? ' script' : ' scripts') + ' written for this model.'}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {SCRIPT_PPV_CATEGORIES.map((category) => (
          <ScriptEditor
            key={category}
            creatorId={id}
            category={category}
            heading={category}
            entries={list.filter((entry) => entry.category === category)}
            showCustomTag={false}
          />
        ))}
        <ScriptEditor
          creatorId={id}
          category={SCRIPT_PPV_CUSTOM_CATEGORY}
          heading="Custom / General Note"
          entries={list.filter((entry) => entry.category === SCRIPT_PPV_CUSTOM_CATEGORY)}
          showCustomTag={true}
        />
      </div>
    </div>
  );
}
