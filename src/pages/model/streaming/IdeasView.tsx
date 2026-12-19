import { useState } from 'react';
import { ArrowLeft, Lightbulb, Plus, Target, Coins, Sparkles, Trash2, Pencil, Check, X } from 'lucide-react';
import { IDEA_CATEGORIES, type IdeaCategory, type StreamIdea } from '@/lib/modelStreaming';
import { formatIdeaStamp } from '@/lib/streamIdeas';
import { safeTrim } from '@/lib/strings';

interface IdeasViewProps {
  ideas: StreamIdea[];
  onAdd: (idea: Omit<StreamIdea, 'id'>) => boolean;
  onUpdate: (id: string, title: string, details: string) => boolean;
  onRemove: (id: string) => void;
  onBack: () => void;
}

const CATEGORY_ICON: Record<IdeaCategory, typeof Lightbulb> = {
  themes: Lightbulb,
  goals: Target,
  toys: Sparkles,
};

const FIELD_CLASS =
  'w-full rounded-xl border border-white/10 bg-[#111111] px-4 py-3.5 text-base text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]';

export default function IdeasView({ ideas, onAdd, onUpdate, onRemove, onBack }: IdeasViewProps) {
  const [tab, setTab] = useState<IdeaCategory>('themes');
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editDetails, setEditDetails] = useState('');

  const isAgency = (idea: StreamIdea) => idea.source === 'agency';
  const list = ideas.filter((i) => i.category === tab);
  const agencyCount = list.filter(isAgency).length;

  const save = () => {
    if (!safeTrim(details)) {
      setError('Write your idea first.');
      return;
    }
    const ok = onAdd({ category: tab, title: title.trim(), details: details.trim(), source: 'model' });
    if (!ok) {
      setError('Could not save — your device storage may be full.');
      return;
    }
    setFormOpen(false);
    setTitle('');
    setDetails('');
    setError(null);
  };

  const startEdit = (idea: StreamIdea) => {
    setEditingId(idea.id);
    setEditTitle(idea.title);
    setEditDetails(idea.details);
  };

  const commitEdit = () => {
    if (!safeTrim(editDetails)) return;
    if (!onUpdate(editingId, editTitle.trim(), editDetails.trim())) {
      setError('Could not save — your device storage may be full.');
      return;
    }
    setEditingId('');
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
        <h1 className="text-[25px] font-bold leading-tight text-white">Stream Ideas</h1>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-[#888888]">
          Agency stream themes, room goals &amp; tip menu prompts
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {IDEA_CATEGORIES.map((cat) => {
          const Icon = CATEGORY_ICON[cat.key];
          const active = tab === cat.key;
          return (
            <button
              key={cat.key}
              onClick={() => setTab(cat.key)}
              className={
                'flex min-h-[48px] items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors ' +
                (active
                  ? 'border-[#FF1493] bg-[#FF1493]/15 text-[#FF1493]'
                  : 'border-white/10 bg-[#111111] text-[#888888] hover:text-white')
              }
            >
              <Icon size={15} /> {cat.label}
            </button>
          );
        })}
      </div>

      {!formOpen ? (
        <button
          onClick={() => {
            setFormOpen(true);
            setError(null);
          }}
          className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl bg-[#FF1493] px-6 text-base font-semibold text-white transition-opacity hover:opacity-90"
        >
          <Plus size={18} /> Add My Own Idea
        </button>
      ) : (
        <div className="rounded-2xl border border-[#FF1493]/40 bg-[#111111] p-5">
          <h3 className="text-base font-semibold text-white">New Idea — {IDEA_CATEGORIES.find((c) => c.key === tab)?.label}</h3>
          <div className="mt-4 space-y-3">
            <input
              className={FIELD_CLASS}
              placeholder="Idea title (optional)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <textarea
              className={FIELD_CLASS + ' min-h-[90px] resize-y'}
              placeholder="Details — what happens on stream? Goals, menu ideas, toy prompts..."
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
          </div>
          {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
          <div className="mt-4 flex gap-3">
            <button
              onClick={() => setFormOpen(false)}
              className="min-h-[52px] flex-1 rounded-xl border border-white/10 bg-black/40 px-4 text-sm font-semibold text-[#888888] transition-colors hover:text-white"
            >
              Cancel
            </button>
            <button
              onClick={save}
              className="min-h-[52px] flex-1 rounded-xl bg-[#FF1493] px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            >
              Save Idea
            </button>
          </div>
        </div>
      )}

      {list.length === 0 ? (
        <div className="flex min-h-[200px] flex-col items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#0A0A0A] p-10 text-center">
          <Lightbulb size={22} className="text-[#666666]" />
          <p className="max-w-sm text-base leading-relaxed text-[#888888]">
            No ideas in this category yet — add your own above.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {agencyCount > 0 && (
            <p className="px-1 text-xs uppercase tracking-wide text-[#666666]">
              {agencyCount} agency {agencyCount === 1 ? 'idea' : 'ideas'} sent to you
            </p>
          )}
          {list.map((idea) =>
            isAgency(idea) ? (
              <div key={idea.id} className="rounded-2xl border border-[#FF1493]/30 bg-[#0A0A0A] p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-base font-bold text-white">{safeTrim(idea.title) || 'Agency Idea'}</h3>
                  <span className="shrink-0 rounded-full border border-[#FF1493]/50 bg-[#FF1493]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#FF1493]">
                    Agency
                  </span>
                </div>
                <p className="mt-2 flex items-start gap-2 text-base leading-relaxed text-[#888888]">
                  <Coins size={15} className="mt-1 shrink-0 text-[#FF1493]" />
                  {idea.details}
                </p>
                <p className="mt-2 text-xs text-[#666666]">{formatIdeaStamp(idea.updatedAt || idea.createdAt || '')}</p>
              </div>
            ) : editingId === idea.id ? (
              <div key={idea.id} className="rounded-2xl border border-[#FF1493]/40 bg-[#111111] p-5">
                <div className="space-y-3">
                  <input
                    className={FIELD_CLASS}
                    placeholder="Idea title (optional)"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                  />
                  <textarea
                    className={FIELD_CLASS + ' min-h-[90px] resize-y'}
                    placeholder="Details"
                    value={editDetails}
                    onChange={(e) => setEditDetails(e.target.value)}
                  />
                </div>
                <div className="mt-3 flex gap-3">
                  <button
                    onClick={() => setEditingId('')}
                    className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/40 px-4 text-sm font-semibold text-[#888888] transition-colors hover:text-white"
                  >
                    <X size={15} /> Cancel
                  </button>
                  <button
                    onClick={commitEdit}
                    disabled={!safeTrim(editDetails)}
                    className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#FF1493] px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    <Check size={15} /> Save
                  </button>
                </div>
              </div>
            ) : (
              <div key={idea.id} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-base font-bold text-white">{safeTrim(idea.title) || 'My Idea'}</h3>
                  <span className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => startEdit(idea)}
                      aria-label={'Edit ' + (safeTrim(idea.title) || 'idea')}
                      className="rounded-lg p-1.5 text-[#666666] transition-colors hover:bg-white/5 hover:text-white"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => onRemove(idea.id)}
                      aria-label={'Remove ' + (safeTrim(idea.title) || 'idea')}
                      className="rounded-lg p-1.5 text-[#666666] transition-colors hover:bg-white/5 hover:text-red-400"
                    >
                      <Trash2 size={14} />
                    </button>
                  </span>
                </div>
                <p className="mt-2 flex items-start gap-2 text-base leading-relaxed text-[#888888]">
                  <Coins size={15} className="mt-1 shrink-0 text-[#FF1493]" />
                  {idea.details}
                </p>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
