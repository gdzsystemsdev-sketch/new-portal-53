import { useEffect, useState } from 'react';
import { Check, Lightbulb, Pencil, Plus, X } from 'lucide-react';
import {
  PROMO_IDEA_TAGS,
  PROMO_IDEAS_CUSTOM_TAG,
  addPromoIdea,
  deletePromoIdea,
  formatPromoStamp,
  loadPromoIdeas,
  updatePromoIdea,
  type PromoIdeaEntry,
} from '@/lib/promoIdeas';
import { safeTrim } from '@/lib/strings';
import { subscribe } from '@/lib/snapshotStore';

interface PromoIdeasCardProps {
  creatorId: string;
}

function TagEditor({
  creatorId,
  tag,
  heading,
  ideas,
  showCustomTag,
}: {
  creatorId: string;
  tag: string;
  heading: string;
  ideas: PromoIdeaEntry[];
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
    if (!addPromoIdea(creatorId, tag, customTag, title, text)) {
      setSaveError(true);
      return;
    }
    setSaveError(false);
    setCustomTag('');
    setTitle('');
    setText('');
  };

  const startEdit = (idea: PromoIdeaEntry) => {
    setEditingId(idea.id);
    setEditCustomTag(idea.customTag);
    setEditTitle(idea.title);
    setEditText(idea.text);
  };

  const commitEdit = () => {
    if (!safeTrim(editText)) return;
    if (!updatePromoIdea(creatorId, editingId, tag, editCustomTag, editTitle, editText)) {
      setSaveError(true);
      return;
    }
    setSaveError(false);
    setEditingId('');
  };

  const remove = (ideaId: string) => {
    if (!deletePromoIdea(creatorId, ideaId)) setSaveError(true);
  };

  return (
    <div className="rounded-xl border border-white/5 bg-black/40 p-4">
      <p className="mb-3 text-xs font-medium uppercase tracking-wide text-[#FF1493]">{heading}</p>

      {ideas.length === 0 ? (
        <p className="mb-3 rounded-lg border border-white/5 bg-black/40 px-3 py-2 text-sm text-[#666666]">
          No ideas added yet
        </p>
      ) : (
        <div className="mb-3 space-y-2">
          {ideas.map((idea) =>
            editingId === idea.id ? (
              <div key={idea.id} className="rounded-lg border border-[#FF1493]/40 bg-[#FF1493]/5 p-3">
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
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  rows={3}
                  placeholder="Promo idea text"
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
              <div key={idea.id} className="rounded-lg bg-white/5 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-xs font-semibold text-white">
                    {safeTrim(idea.title) || 'Promo Idea'}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => startEdit(idea)}
                      aria-label="Edit promo idea"
                      className="rounded p-1 text-[#888888] transition-colors hover:text-white"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      onClick={() => remove(idea.id)}
                      aria-label="Delete promo idea"
                      className="rounded p-1 text-[#888888] transition-colors hover:text-red-400"
                    >
                      <X size={13} />
                    </button>
                  </span>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-white">{idea.text}</p>
                <p className="mt-1 text-xs text-[#666666]">{formatPromoStamp(idea.updatedAt || idea.createdAt || '')}</p>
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
          placeholder="Write a promo idea for this model…"
          className="w-full resize-none rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
        />
        <button
          onClick={submit}
          disabled={!safeTrim(text)}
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

export default function PromoIdeasCard({ creatorId }: PromoIdeasCardProps) {
  const id = safeTrim(creatorId);
  const [ideas, setIdeas] = useState<PromoIdeaEntry[] | null>(null);

  useEffect(() => {
    if (!id) {
      setIdeas(null);
      return;
    }
    const rebuild = () => {
      setIdeas(loadPromoIdeas(id));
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

  const list = ideas ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Lightbulb size={18} style={{ color: '#FF1493' }} />
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-white">Feed &amp; Promo Ideas</h3>
          <p className="mt-0.5 text-xs text-[#888888]">
            {list.length === 0
              ? 'Write promo prompts per tag — the model sees them read-only on her Feed & Promo Ideas page.'
              : list.length + (list.length === 1 ? ' idea' : ' ideas') + ' written for this model.'}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {PROMO_IDEA_TAGS.map((tag) => (
          <TagEditor
            key={tag}
            creatorId={id}
            tag={tag}
            heading={tag}
            ideas={list.filter((idea) => idea.tag === tag)}
            showCustomTag={false}
          />
        ))}
        <TagEditor
          creatorId={id}
          tag={PROMO_IDEAS_CUSTOM_TAG}
          heading="Custom / General Note"
          ideas={list.filter((idea) => idea.tag === PROMO_IDEAS_CUSTOM_TAG)}
          showCustomTag={true}
        />
      </div>
    </div>
  );
}
