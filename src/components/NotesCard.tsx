import { useEffect, useState } from 'react';
import { Check, Notebook, Pencil, Plus, X } from 'lucide-react';
import { loadNotes, saveNotes, type PageNote } from '@/lib/modelSubscriptions';
import { safeTrim } from '@/lib/strings';
import { subscribe } from '@/lib/snapshotStore';

interface NotesCardProps {
  creatorId: string;
}

const NOTE_CATEGORIES: string[] = ['My Boundaries & Limits', 'Outfit & Look Updates', 'General Notes'];
const NOTE_CUSTOM_CATEGORY = 'custom';

function NoteEditor({
  creatorId,
  category,
  heading,
  notes,
  showCustomTag,
}: {
  creatorId: string;
  category: string;
  heading: string;
  notes: PageNote[];
  showCustomTag: boolean;
}) {
  const [customTag, setCustomTag] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [editingId, setEditingId] = useState('');
  const [editCustomTag, setEditCustomTag] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');
  const [saveError, setSaveError] = useState(false);

  const submit = () => {
    if (!safeTrim(body)) return;
    const next: PageNote[] = [
      {
        id: `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
        category,
        customTag: showCustomTag ? safeTrim(customTag) : '',
        title: safeTrim(title),
        body: safeTrim(body),
        created_at: new Date().toISOString(),
      },
      ...notes,
    ];
    if (!saveNotes(creatorId, next)) {
      setSaveError(true);
      return;
    }
    setSaveError(false);
    setCustomTag('');
    setTitle('');
    setBody('');
  };

  const startEdit = (note: PageNote) => {
    setEditingId(note.id);
    setEditCustomTag(note.customTag);
    setEditTitle(note.title);
    setEditBody(note.body);
  };

  const commitEdit = () => {
    if (!safeTrim(editBody)) return;
    const next = notes.map((note) =>
      note.id === editingId
        ? { ...note, customTag: showCustomTag ? safeTrim(editCustomTag) : note.customTag, title: safeTrim(editTitle), body: safeTrim(editBody) }
        : note
    );
    if (!saveNotes(creatorId, next)) {
      setSaveError(true);
      return;
    }
    setSaveError(false);
    setEditingId('');
  };

  const remove = (noteId: string) => {
    if (!saveNotes(creatorId, notes.filter((note) => note.id !== noteId))) setSaveError(true);
  };

  return (
    <div className="rounded-xl border border-white/5 bg-black/40 p-4">
      <p className="mb-3 text-xs font-medium uppercase tracking-wide text-[#FF1493]">{heading}</p>

      {notes.length === 0 ? (
        <p className="mb-3 rounded-lg border border-white/5 bg-black/40 px-3 py-2 text-sm text-[#666666]">
          No notes added yet
        </p>
      ) : (
        <div className="mb-3 space-y-2">
          {notes.map((note) =>
            editingId === note.id ? (
              <div key={note.id} className="rounded-lg border border-[#FF1493]/40 bg-[#FF1493]/5 p-3">
                {showCustomTag && (
                  <input
                    value={editCustomTag}
                    onChange={(e) => setEditCustomTag(e.target.value)}
                    placeholder="Custom tag / category name"
                    className="mb-2 w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
                  />
                )}
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Title (optional)"
                  className="mb-2 w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
                />
                <textarea
                  value={editBody}
                  onChange={(e) => setEditBody(e.target.value)}
                  rows={3}
                  placeholder="Note text"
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
                    disabled={!safeTrim(editBody)}
                    className="rounded-lg bg-[#FF1493] px-2.5 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    <Check size={13} />
                  </button>
                </div>
              </div>
            ) : (
              <div key={note.id} className="rounded-lg bg-white/5 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-xs font-semibold text-white">
                    {safeTrim(note.title) || (showCustomTag ? safeTrim(note.customTag) || 'Note' : 'Note')}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => startEdit(note)}
                      aria-label="Edit note"
                      className="rounded p-1 text-[#888888] transition-colors hover:text-white"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      onClick={() => remove(note.id)}
                      aria-label="Delete note"
                      className="rounded p-1 text-[#888888] transition-colors hover:text-red-400"
                    >
                      <X size={13} />
                    </button>
                  </span>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-white">{note.body}</p>
                <p className="mt-1 text-xs text-[#666666]">{formatNoteStamp(note.created_at)}</p>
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
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          placeholder="Write a note or rule for this model…"
          className="w-full resize-none rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
        />
        <button
          onClick={submit}
          disabled={!safeTrim(body)}
          className="flex items-center gap-1.5 rounded-lg bg-[#FF1493] px-3 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          <Plus size={13} /> Add Note
        </button>
        {saveError && (
          <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
            Your device storage is full — this note could not be saved.
          </p>
        )}
      </div>
    </div>
  );
}

function formatNoteStamp(iso: string): string {
  const value = safeTrim(iso);
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function NotesCard({ creatorId }: NotesCardProps) {
  const id = safeTrim(creatorId);
  const [notes, setNotes] = useState<PageNote[] | null>(null);

  useEffect(() => {
    if (!id) {
      setNotes(null);
      return;
    }
    const rebuild = () => {
      setNotes(loadNotes(id));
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

  const list = notes ?? [];
  const customNotes = list.filter((note) => !NOTE_CATEGORIES.includes(note.category));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Notebook size={18} style={{ color: '#FF1493' }} />
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-white">Page Notes &amp; Rules</h3>
          <p className="mt-0.5 text-xs text-[#888888]">
            {list.length === 0
              ? 'Write page notes and rules — the model sees them read-only on her Page Notes & Rules page.'
              : list.length + (list.length === 1 ? ' note' : ' notes') + ' written for this model.'}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {NOTE_CATEGORIES.map((category) => (
          <NoteEditor
            key={category}
            creatorId={id}
            category={category}
            heading={category}
            notes={list.filter((note) => note.category === category)}
            showCustomTag={false}
          />
        ))}
        <NoteEditor
          creatorId={id}
          category={NOTE_CUSTOM_CATEGORY}
          heading="Custom / General Note"
          notes={customNotes}
          showCustomTag={true}
        />
      </div>
    </div>
  );
}
