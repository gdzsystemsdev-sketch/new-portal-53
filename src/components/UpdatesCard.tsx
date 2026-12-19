import { useEffect, useState } from 'react';
import { Check, Megaphone, Pencil, Plus, X } from 'lucide-react';
import {
  addNote,
  deleteNote,
  formatNoteTimestamp,
  loadAllSections,
  updateNote,
  type UpdateNote,
  type UpdateSection,
} from '@/lib/modelUpdates';
import { safeTrim } from '@/lib/strings';
import { subscribe } from '@/lib/snapshotStore';

const PORTAL_SECTION: UpdateSection = 'Mini Cookies Portal';
const PER_MODEL_SECTIONS: UpdateSection[] = [
  'Streaming Platforms',
  'Off-Platforms',
  'Subscription Platforms',
  'Personal',
];

interface UpdatesCardProps {
  creatorId: string;
}

function SectionEditor({
  creatorId,
  section,
  notes,
  tagPlaceholder,
}: {
  creatorId: string;
  section: UpdateSection;
  notes: UpdateNote[];
  tagPlaceholder: string;
}) {
  const [tag, setTag] = useState('');
  const [text, setText] = useState('');
  const [editingId, setEditingId] = useState('');
  const [editTag, setEditTag] = useState('');
  const [editText, setEditText] = useState('');

  const submit = () => {
    if (!safeTrim(text)) return;
    addNote(creatorId, section, tag, text);
    setTag('');
    setText('');
  };

  const startEdit = (note: UpdateNote) => {
    setEditingId(note.id);
    setEditTag(note.tag);
    setEditText(note.text);
  };

  const commitEdit = () => {
    if (!safeTrim(editText)) return;
    updateNote(creatorId, section, editingId, editTag, editText);
    setEditingId('');
  };

  return (
    <div className="rounded-xl border border-white/5 bg-black/40 p-4">
      <p className="mb-3 text-xs font-medium uppercase tracking-wide text-[#FF1493]">{section}</p>

      {notes.length === 0 ? (
        <p className="mb-3 rounded-lg border border-white/5 bg-black/40 px-3 py-2 text-sm text-[#666666]">No updates yet</p>
      ) : (
        <div className="mb-3 space-y-2">
          {notes.map((note) =>
            editingId === note.id ? (
              <div key={note.id} className="rounded-lg border border-[#FF1493]/40 bg-[#FF1493]/5 p-3">
                <input
                  value={editTag}
                  onChange={(e) => setEditTag(e.target.value)}
                  placeholder={tagPlaceholder}
                  className="mb-2 w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
                />
                <textarea
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  rows={3}
                  className="w-full resize-none rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white outline-none transition-colors focus:border-[#FF1493]/60"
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
              <div key={note.id} className="rounded-lg bg-white/5 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-xs font-medium text-[#FF1493]">
                    {safeTrim(note.tag) || 'Update'}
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
                      onClick={() => deleteNote(creatorId, section, note.id)}
                      aria-label="Delete note"
                      className="rounded p-1 text-[#888888] transition-colors hover:text-red-400"
                    >
                      <X size={13} />
                    </button>
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-white">{note.text}</p>
                <p className="mt-1 text-xs text-[#666666]">{formatNoteTimestamp(note.updatedAt)}</p>
              </div>
            )
          )}
        </div>
      )}

      <div className="space-y-2">
        <input
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          placeholder={tagPlaceholder}
          className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
        />
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          placeholder="Write an update…"
          className="w-full resize-none rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
        />
        <button
          onClick={submit}
          disabled={!safeTrim(text)}
          className="flex items-center gap-1.5 rounded-lg bg-[#FF1493] px-3 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          <Plus size={13} /> Add Note
        </button>
      </div>
    </div>
  );
}

export default function UpdatesCard({ creatorId }: UpdatesCardProps) {
  const id = safeTrim(creatorId);
  const [sections, setSections] = useState<Record<UpdateSection, UpdateNote[]> | null>(null);
  const [portalSections, setPortalSections] = useState<Record<UpdateSection, UpdateNote[]> | null>(null);

  useEffect(() => {
    if (!id) {
      setSections(null);
      return;
    }
    const rebuild = () => {
      setSections(loadAllSections(id));
      setPortalSections(loadAllSections('portal'));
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

  return (
    <section
      id="updates"
      className="scroll-mt-24 rounded-2xl border border-white/10 bg-[#0A0A0A] p-6"
    >
      <div className="mb-5 flex items-center gap-3">
        <Megaphone size={18} style={{ color: '#FF1493' }} />
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-white">Updates & Briefings</h2>
          <p className="mt-0.5 text-xs text-[#888888]">
            Push notes to this model's Updates page — portal-wide notes reach every model.
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {PER_MODEL_SECTIONS.map((section) => (
          <SectionEditor
            key={section}
            creatorId={id}
            section={section}
            notes={sections?.[section] ?? []}
            tagPlaceholder="Tag (e.g. new fans, high spenders…)"
          />
        ))}
        <SectionEditor
          creatorId="portal"
          section={PORTAL_SECTION}
          notes={portalSections?.[PORTAL_SECTION] ?? []}
          tagPlaceholder="Tag (e.g. maintenance, announcement… )"
        />
      </div>
    </section>
  );
}
