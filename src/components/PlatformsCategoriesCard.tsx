import { Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import {
  loadAssignments,
  assignToModel,
  createAndAssign,
  unassignFromModel,
  platformNamesForCategory,
  type PlatformCategoryKey,
} from '@/lib/platformStore';
import { usePlatformMetrics, type ActivityStatus } from '@/components/ActivityStatusPill';
import ActivityStatusPill from '@/components/ActivityStatusPill';
import TypeToConfirmModal from '@/components/TypeToConfirmModal';

const ACCENT = '#FF1493';

export const CATEGORY_LABELS: Record<PlatformCategoryKey, string> = {
  streaming: 'Streaming',
  off_platform: 'Off-Platform',
  subscription: 'Subscriptions',
};

export interface OverviewPlatformRow {
  category: PlatformCategoryKey;
  name: string;
  optional: boolean;
}

/* Stock platforms plus this model's assigned optionals, per category. */
export function visiblePlatformRows(creatorId: string): OverviewPlatformRow[] {
  const assignments = loadAssignments(creatorId);
  const categories: PlatformCategoryKey[] = ['streaming', 'off_platform', 'subscription'];
  return categories.flatMap((category) => {
    const stock = platformNamesForCategory(category).slice(0, category === 'subscription' ? 2 : 3);
    return [
      ...stock.map((name) => ({ category, name, optional: false })),
      ...assignments[category].map((name) => ({ category, name, optional: true })),
    ];
  });
}

function AssignControl({ creatorId, category }: { creatorId: string; category: PlatformCategoryKey }) {
  const [mode, setMode] = useState<'idle' | 'pick' | 'create'>('idle');
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const assigned = loadAssignments(creatorId)[category];
  const all = platformNamesForCategory(category);
  const available = all.filter((entry) => !assigned.includes(entry));

  const pick = (entry: string) => {
    assignToModel(creatorId, category, entry);
    setMode('idle');
  };

  const create = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (all.some((entry) => entry.toLowerCase() === trimmed.toLowerCase())) {
      setError('That platform already exists — pick it from the list instead.');
      return;
    }
    createAndAssign(creatorId, category, trimmed);
    setName('');
    setMode('idle');
  };

  if (mode === 'idle') {
    return (
      <button
        onClick={() => {
          setMode('pick');
          setError('');
        }}
        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#FF1493]/40 bg-[#FF1493]/10 px-3 py-2.5 text-xs font-medium text-[#FF1493] transition-opacity hover:opacity-85"
      >
        <Plus size={13} /> Add / Assign Optional Platform
      </button>
    );
  }

  return (
    <div className="mt-3 space-y-2 rounded-lg border border-white/10 bg-black/50 p-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-white">
          {mode === 'pick' ? 'Assign an existing optional platform' : 'New optional platform'}
        </p>
        <button
          onClick={() => {
            setMode('idle');
            setName('');
            setError('');
          }}
          aria-label="Cancel"
          className="rounded p-1 text-[#888888] transition-colors hover:text-white"
        >
          <X size={13} />
        </button>
      </div>

      {mode === 'pick' ? (
        available.length === 0 ? (
          <p className="text-xs text-[#666666]">
            No unassigned optional platforms in this category yet — create one instead.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {available.map((entry) => (
              <button
                key={entry}
                onClick={() => pick(entry)}
                className="rounded-full border border-white/15 bg-black/40 px-3 py-1.5 text-xs text-[#CCCCCC] transition-colors hover:border-[#FF1493]/50 hover:text-white"
              >
                {entry}
              </button>
            ))}
          </div>
        )
      ) : (
        <div className="flex items-center gap-2">
          <input
            autoFocus
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') create();
            }}
            placeholder="Platform name (e.g. Bonga)"
            className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]/60"
          />
          <button
            onClick={create}
            disabled={!name.trim()}
            className="shrink-0 rounded-lg bg-[#FF1493] px-3 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Create
          </button>
        </div>
      )}

      {mode === 'pick' && (
        <button
          onClick={() => {
            setMode('create');
            setError('');
          }}
          className="flex items-center gap-1 text-xs text-[#888888] transition-colors hover:text-[#FF1493]"
        >
          <Plus size={12} /> Create a new platform instead
        </button>
      )}

      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}

export default function PlatformsCategoriesCard({ creatorId }: { creatorId: string }) {
  const { byPlatform } = usePlatformMetrics(creatorId);
  const rows = visiblePlatformRows(creatorId);
  const categories: PlatformCategoryKey[] = ['streaming', 'off_platform', 'subscription'];
  const [pendingUnassign, setPendingUnassign] = useState<{ category: PlatformCategoryKey; name: string } | null>(null);

  const confirmUnassign = () => {
    if (!pendingUnassign) return;
    unassignFromModel(creatorId, pendingUnassign.category, pendingUnassign.name);
    setPendingUnassign(null);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {categories.map((category) => {
        const groupRows = rows.filter((row) => row.category === category);
        return (
          <div key={category} className="rounded-xl border border-white/5 bg-black/40 p-4">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide" style={{ color: ACCENT }}>
              {CATEGORY_LABELS[category]}
            </p>
            {groupRows.length === 0 ? (
              <p className="text-sm text-[#666666]">0 platforms</p>
            ) : (
              <div className="space-y-1.5">
                {groupRows.map((row) => {
                  const status: ActivityStatus = byPlatform[row.name] ?? 'No activity';
                  return (
                    <div key={category + row.name} className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-sm text-white">{row.name}</span>
                        {row.optional && (
                          <span className="shrink-0 rounded-full border border-[#FF1493]/40 bg-[#FF1493]/10 px-1.5 py-0.5 text-[10px] text-[#FF1493]">
                            Optional
                          </span>
                        )}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <ActivityStatusPill creatorId={creatorId} platform={row.name} status={status} interactive />
                        {row.optional && (
                          <button
                            onClick={() => setPendingUnassign({ category, name: row.name })}
                            aria-label={'Unassign ' + row.name}
                            data-skip-delete-confirm
                            className="rounded p-1 text-[#666666] transition-colors hover:text-red-400"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            <AssignControl creatorId={creatorId} category={category} />
          </div>
        );
      })}

      {pendingUnassign && (
        <TypeToConfirmModal
          heading={'Unassign ' + pendingUnassign.name + '?'}
          description="This removes the custom platform from this model's list across her portal pages. The platform itself stays available to assign again."
          confirmWord={pendingUnassign.name}
          confirmPrompt={'Type "' + pendingUnassign.name + '" to confirm'}
          confirmLabel="Confirm Unassign"
          busy={false}
          onConfirm={confirmUnassign}
          onClose={() => setPendingUnassign(null)}
        />
      )}
    </div>
  );
}
