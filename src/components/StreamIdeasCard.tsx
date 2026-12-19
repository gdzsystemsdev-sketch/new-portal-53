import { useEffect, useState } from 'react';
import { Check, Lightbulb, Pencil, Plus, X } from 'lucide-react';
import { IDEA_CATEGORIES, loadIdeas, type IdeaCategory, type StreamIdea } from '@/lib/modelStreaming';
import {
  addAgencyIdea,
  deleteAgencyIdea,
  formatIdeaStamp,
  loadAllAgencyIdeas,
  updateAgencyIdea,
} from '@/lib/streamIdeas';
import { safeTrim } from '@/lib/strings';
import { subscribe } from '@/lib/snapshotStore';

interface StreamIdeasCardProps {
  creatorId: string;
}

function CategoryEditor({
  creatorId,
  category,
  label,
  agencyIdeas,
  modelIdeas,
}: {
  creatorId: string;
  category: IdeaCategory;
  label: string;
  agencyIdeas: StreamIdea[];
  modelIdeas: StreamIdea[];
}) {
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [editingId, setEditingId] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editDetails, setEditDetails] = useState('');
  const [saveError, setSaveError] = useState(false);

  const submit = () => {
    if (!safeTrim(details)) return;
    if (!addAgencyIdea(creatorId, category, title, details)) {
      setSaveError(true);
      return;
    }
    setSaveError(false);
    setTitle('');
    setDetails('');
  };

  const startEdit = (idea: StreamIdea) => {
    setEditingId(idea.id);
    setEditTitle(idea.title);
    setEditDetails(idea.details);
  };

  const commitEdit = () => {
    if (!safeTrim(editDetails)) return;
    if (!updateAgencyIdea(creatorId, category, editingId, editTitle, editDetails)) {
      setSaveError(true);
      return;
    }
    setSaveError(false);
    setEditingId('');
  };

  const remove = (ideaId: string) => {
    if (!deleteAgencyIdea(creatorId, category, ideaId)) setSaveError(true);
  };

  return (
    <div className="rounded-xl border border-white/5 bg-black/40 p-4">
      <p className="mb-3 text-xs font-medium uppercase tracking-wide text-[#FF1493]">{label}</p>

      {agencyIdeas.length === 0 ? (
        <p className="mb-3 rounded-lg border border-white/5 bg-black/40 px-3 py-2 text-sm text-[#666666]">
          No agency ideas yet
        </p>
      ) : (
        <div className="mb-3 space-y-2">
          {agencyIdeas.map((idea) =>
            editingId === idea.id ? (
              <div key={idea.id} className="rounded-lg border border-[#FF1493]/40 bg-[#FF1493]/5 p-3">
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Title (optional)"
                  className="mb-2 w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
                />
                <textarea
                  value={editDetails}
                  onChange={(e) => setEditDetails(e.target.value)}
                  rows={3}
                  placeholder="Idea text"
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
                    disabled={!safeTrim(editDetails)}
                    className="rounded-lg bg-[#FF1493] px-2.5 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    <Check size={13} />
                  </button>
                </div>
              </div>
            ) : (
              <div key={idea.id} className="rounded-lg bg-white/5 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-xs font-semibold text-white">
                    {safeTrim(idea.title) || 'Agency Idea'}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => startEdit(idea)}
                      aria-label="Edit idea"
                      className="rounded p-1 text-[#888888] transition-colors hover:text-white"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      onClick={() => remove(idea.id)}
                      aria-label="Delete idea"
                      className="rounded p-1 text-[#888888] transition-colors hover:text-red-400"
                    >
                      <X size={13} />
                    </button>
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-white">{idea.details}</p>
                <p className="mt-1 text-xs text-[#666666]">{formatIdeaStamp(idea.updatedAt || idea.createdAt || '')}</p>
              </div>
            )
          )}
        </div>
      )}

      {modelIdeas.length > 0 && (
        <div className="mb-3 space-y-2">
          <p className="text-xs text-[#888888]">Sent by the model (read-only)</p>
          {modelIdeas.map((idea) => (
            <div key={idea.id} className="rounded-lg border border-white/5 bg-black/40 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate text-xs font-semibold text-white">
                  {safeTrim(idea.title) || 'Model Idea'}
                </span>
                <span className="shrink-0 rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] text-[#888888]">
                  Model Idea
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-[#CCCCCC]">{idea.details}</p>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title (optional)"
          className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
        />
        <textarea
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          rows={2}
          placeholder="Write an idea to send to this model…"
          className="w-full resize-none rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
        />
        <button
          onClick={submit}
          disabled={!safeTrim(details)}
          className="flex items-center gap-1.5 rounded-lg bg-[#FF1493] px-3 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          <Plus size={13} /> Add Idea
        </button>
        {saveError && (
          <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
            Your device storage is full — this idea could not be saved.
          </p>
        )}
      </div>
    </div>
  );
}

export default function StreamIdeasCard({ creatorId }: StreamIdeasCardProps) {
  const id = safeTrim(creatorId);
  const [agency, setAgency] = useState<Record<IdeaCategory, StreamIdea[]> | null>(null);
  const [model, setModel] = useState<StreamIdea[]>([]);

  useEffect(() => {
    if (!id) {
      setAgency(null);
      setModel([]);
      return;
    }
    const rebuild = () => {
      setAgency(loadAllAgencyIdeas(id));
      setModel(loadIdeas(id));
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
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Lightbulb size={18} style={{ color: '#FF1493' }} />
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-white">Stream Ideas</h2>
          <p className="mt-0.5 text-xs text-[#888888]">
            Send ideas straight to this model's Stream Ideas page — agency ideas are read-only for her.
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {IDEA_CATEGORIES.map((cat) => (
          <CategoryEditor
            key={cat.key}
            creatorId={id}
            category={cat.key}
            label={cat.label}
            agencyIdeas={agency?.[cat.key] ?? []}
            modelIdeas={model.filter((idea) => idea.category === cat.key)}
          />
        ))}
      </div>
    </div>
  );
}
