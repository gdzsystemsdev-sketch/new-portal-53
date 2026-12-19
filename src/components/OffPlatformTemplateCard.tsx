/* Single Off-Platform template for the admin Model Overview: one section with
   three categories (Custom Requests / Scripts / App Promo Content). Admin picks
   the target platform per entry instead of repeating a grid per app. Persisted
   through the shared playbook store under (modelId, platformId, category).
   Zero Supabase, zero network. */

import { useEffect, useState } from 'react';
import { Check, Pencil, Plus, X } from 'lucide-react';
import { safeArr, safeObj, safeTrim } from '@/lib/strings';
import { subscribe } from '@/lib/snapshotStore';
import { platformRosterForModel } from '@/lib/platformStore';
import {
  addPlaybookEntry,
  deletePlaybookEntry,
  formatPlaybookStamp,
  loadPlaybookEntries,
  migrateLegacyBriefs,
  updatePlaybookEntry,
  type PlaybookEntry,
  type PlaybookKind,
} from '@/lib/offPlatformPlaybook';

type TemplateEntry = PlaybookEntry & { platformName: string };

const ACCENT = '#FF1493';

interface TemplateSection {
  kind: PlaybookKind;
  title: string;
  description: string;
  categories: string[];
  addLabel: string;
  noun: string;
  placeholder: string;
}

const TEMPLATE_SECTIONS: TemplateSection[] = [
  {
    kind: 'orders',
    title: 'Custom Requests',
    description: 'Custom fan orders and content requests for a specific app',
    categories: ['Photo Sets', 'Videos', 'Voice Notes', 'Sexting / Chat Sessions'],
    addLabel: 'Add Request',
    noun: 'Request',
    placeholder: 'Describe the custom content request…',
  },
  {
    kind: 'scripts',
    title: 'Scripts',
    description: 'Scripts and chat flows written for a specific app',
    categories: [
      'Welcome & Warmup',
      'Shower / Getting Ready',
      'Outfit Try-On',
      'Late Night / Bedtime',
      'Custom & Whale Upsells',
    ],
    addLabel: 'Add Script',
    noun: 'Script',
    placeholder: 'Write a script or shot sequence…',
  },
  {
    kind: 'promo',
    title: 'App Promo Content',
    description: 'Promo ideas and hooks for a specific app',
    categories: ['Wall Posts', 'Stories & Polls', 'Mass DM Hooks', 'PPV Bundle Themes'],
    addLabel: 'Add Promo',
    noun: 'Promo',
    placeholder: 'Write a promo idea for this app…',
  },
];

interface EntryRowProps {
  creatorId: string;
  entry: TemplateEntry;
  noun: string;
  onChanged: () => void;
}

function EntryRow({ creatorId, entry, noun, onChanged }: EntryRowProps) {
  const platform = safeTrim(entry.platformName);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editText, setEditText] = useState('');
  const [error, setError] = useState(false);

  const startEdit = () => {
    setEditTitle(entry.title);
    setEditText(entry.text);
    setEditing(true);
  };

  const commitEdit = () => {
    if (!safeTrim(editText) || !platform) return;
    const ok = updatePlaybookEntry(
      creatorId,
      platform,
      entry.kind,
      entry.id,
      entry.category,
      entry.customTag,
      editTitle,
      editText
    );
    if (!ok) {
      setError(true);
      return;
    }
    setError(false);
    setEditing(false);
    onChanged();
  };

  const remove = () => {
    if (!platform || !deletePlaybookEntry(creatorId, platform, entry.kind, entry.id)) setError(true);
  };

  if (editing) {
    return (
      <div className="rounded-lg border border-[#FF1493]/40 bg-[#FF1493]/5 p-3">
        <input
          value={editTitle}
          onChange={(e) => setEditTitle(e.target.value)}
          placeholder="Title (optional)"
          className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
        />
        <textarea
          value={editText}
          onChange={(e) => setEditText(e.target.value)}
          rows={4}
          className="mt-2 w-full resize-none rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
        />
        <div className="mt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setEditing(false)}
            aria-label="Cancel edit"
            className="rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-[#CCCCCC] transition-colors hover:border-white/25 hover:text-white"
          >
            <X size={13} />
          </button>
          <button
            type="button"
            onClick={commitEdit}
            disabled={!safeTrim(editText)}
            className="rounded-lg bg-[#FF1493] px-2.5 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <Check size={13} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg bg-white/5 px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex min-w-0 flex-wrap items-center gap-2">
          <span
            className="shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium"
            style={{ borderColor: ACCENT + '66', backgroundColor: ACCENT + '1A', color: ACCENT }}
          >
            {platform}
          </span>
          <span className="min-w-0 truncate text-sm font-semibold text-white">
            {safeTrim(entry.title) || noun}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={startEdit}
            aria-label="Edit entry"
            className="rounded p-1 text-[#888888] transition-colors hover:text-white"
          >
            <Pencil size={12} />
          </button>
          <button
            type="button"
            onClick={remove}
            aria-label="Delete entry"
            className="rounded p-1 text-[#888888] transition-colors hover:text-red-400"
          >
            <X size={13} />
          </button>
        </span>
      </div>
      <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-white">{entry.text}</p>
      <p className="mt-1 text-xs text-[#666666]">
        {safeTrim(entry.category) || 'General'} · {formatPlaybookStamp(entry.updatedAt || entry.createdAt || '')}
      </p>
      {error && (
        <p className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
          Your device storage is full — the change could not be saved.
        </p>
      )}
    </div>
  );
}

interface CategoryBlockProps {
  creatorId: string;
  section: TemplateSection;
  platforms: string[];
  entries: TemplateEntry[];
  onChanged: () => void;
}

function CategoryBlock({ creatorId, section, platforms, entries, onChanged }: CategoryBlockProps) {
  const [platform, setPlatform] = useState('');
  const [category, setCategory] = useState(section.categories[0] ?? '');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!platforms.includes(platform)) setPlatform(safeTrim(platforms[0]) || '');
  }, [platforms, platform]);

  const add = () => {
    if (!safeTrim(text) || !safeTrim(platform)) return;
    const ok = addPlaybookEntry(creatorId, platform, section.kind, category, '', title, text);
    if (!ok) {
      setError(true);
      return;
    }
    setError(false);
    setTitle('');
    setText('');
    onChanged();
  };

  const fieldClass =
    'w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60';

  return (
    <div className="rounded-xl border border-white/5 bg-[#111111] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-base font-bold text-white">{section.title}</h4>
          <p className="mt-0.5 text-xs text-[#888888]">{section.description}</p>
        </div>
        <span
          className="shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium"
          style={{ borderColor: ACCENT + '66', backgroundColor: ACCENT + '1A', color: ACCENT }}
        >
          {entries.length + (entries.length === 1 ? ' item' : ' items')}
        </span>
      </div>

      <div className="mt-4 space-y-2">
        <p className="text-xs font-medium uppercase tracking-wide" style={{ color: ACCENT }}>
          Platform
        </p>
        <div className="flex flex-wrap gap-2">
          {platforms.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setPlatform(name)}
              className={
                'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ' +
                (platform === name
                  ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                  : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
              }
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={fieldClass}
          aria-label={'Type of ' + section.noun}
        >
          {section.categories.map((option) => (
            <option key={option} value={option} className="bg-[#111111]">
              {option}
            </option>
          ))}
        </select>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title (optional)"
          className={fieldClass}
        />
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        placeholder={section.placeholder}
        className="mt-2 w-full resize-none rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
      />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={add}
          disabled={!safeTrim(text) || !safeTrim(platform)}
          className="flex items-center gap-1.5 rounded-lg bg-[#FF1493] px-3 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          <Plus size={13} /> {section.addLabel}
        </button>
        {error && (
          <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
            Your device storage is full — this entry could not be saved.
          </p>
        )}
      </div>

      <div className="mt-4 border-t border-white/5 pt-3">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[#888888]">
          Saved {section.title} ({entries.length})
        </p>
        {entries.length === 0 ? (
          <p className="rounded-lg border border-white/5 bg-black/40 px-3 py-2 text-sm text-[#666666]">
            No entries added yet
          </p>
        ) : (
          <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {entries.map((entry) => (
              <EntryRow
                key={entry.id}
                creatorId={creatorId}
                entry={entry}
                noun={section.noun}
                onChanged={onChanged}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function OffPlatformTemplateCard({ creatorId }: { creatorId: string }) {
  const id = safeTrim(creatorId);
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [entries, setEntries] = useState<TemplateEntry[]>([]);

  const rebuild = () => {
    const roster = platformRosterForModel(id, 'off_platform');
    setPlatforms(roster);
    const flat: TemplateEntry[] = TEMPLATE_SECTIONS.flatMap((section) =>
      roster.flatMap((platform) =>
        safeArr(loadPlaybookEntries(id, platform, section.kind), (raw) => {
          const source = safeObj(raw);
          return { ...source, platformName: platform } as TemplateEntry;
        })
      )
    );
    flat.sort((a, b) => (safeTrim(b.updatedAt) || safeTrim(b.createdAt) || '').localeCompare(safeTrim(a.updatedAt) || safeTrim(a.createdAt) || ''));
    setEntries(flat);
  };

  useEffect(() => {
    if (!id) return;
    migrateLegacyBriefs(id, platformRosterForModel(id, 'off_platform'));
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!id) return null;

  if (platforms.length === 0) {
    return (
      <p className="rounded-xl border border-white/5 bg-[#111111] px-4 py-6 text-center text-sm text-[#666666]">
        No off-platform apps are assigned to this model yet. Assign apps under Platforms &amp; Categories first.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {TEMPLATE_SECTIONS.map((section) => (
        <CategoryBlock
          key={section.kind}
          creatorId={id}
          section={section}
          platforms={platforms}
          entries={entries.filter((entry) => entry.kind === section.kind)}
          onChanged={rebuild}
        />
      ))}
    </div>
  );
}
