import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Loader as Loader2, Trash2 } from 'lucide-react';
import { supabase, STAGE_PILL_CLASS, type Creator, type CreatorStage } from '@/lib/supabase';
import { deleteModel, insertCreator, loadCreators as loadCreatorsFromStore, updateCreator as updateCreatorRecord } from '@/lib/creatorStore';
import AddCreatorModal from '@/components/AddCreatorModal';
import CreatorDrawer from '@/components/CreatorDrawer';
import DeleteModelModal from '@/components/DeleteModelModal';

export default function Dashboard() {
  const [creators, setCreators] = useState<Creator[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Creator | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadCreators = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    const { creators: roster } = await loadCreatorsFromStore();
    setCreators(roster);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadCreators();
  }, [loadCreators]);

  const addCreator = async (input: {
    display_name: string;
    handle: string;
    email: string;
    onboarding_progress: number;
    stage: CreatorStage;
  }) => {
    const saved = await insertCreator(input);
    if (!saved) throw new Error('Could not save the creator.');
    setCreators((prev) => [...prev, saved]);
  };

  const updateCreator = async (id: string, patch: { stage?: CreatorStage; onboarding_progress?: number }) => {
    setCreators((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    await updateCreatorRecord(id, patch);
  };

  const selectedCreator = useMemo(() => creators.find((c) => c.id === selectedId) ?? null, [creators, selectedId]);

  const handleDelete = useCallback(async (target: Creator) => {
    setDeleteBusy(true);
    try {
      await deleteModel(target.id);
      setCreators((prev) => prev.filter((c) => c.id !== target.id));
      setSelectedId((prev) => (prev === target.id ? null : prev));
      setDeleteTarget(null);
    } finally {
      setDeleteBusy(false);
    }
  }, []);

  const activeCount = creators.filter((c) => c.stage === 'Active').length;
  const trialCount = creators.filter((c) => c.stage === 'Trial').length;
  const onboardingCount = creators.filter((c) => c.stage === 'Pre-Onboarding' || c.stage === 'Trial').length;

  return (
    <div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'ACTIVE MODELS', value: String(activeCount), subtitle: 'Active on roster' },
          { label: 'TRIAL MODELS', value: String(trialCount), subtitle: 'In trial period' },
          { label: 'ONBOARDING PROGRESS', value: String(onboardingCount), subtitle: 'In setup pipeline' },
          { label: 'WEEKLY STREAMING HOURS', value: '0h', subtitle: 'Logged this week' },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-6">
            <p className="text-xs tracking-wide text-[#888888]">{kpi.label}</p>
            <p className="mt-3 text-4xl font-semibold text-white">{kpi.value}</p>
            <p className="mt-2 text-xs text-[#666666]">{kpi.subtitle}</p>
          </div>
        ))}
      </div>

      <section className="mt-10">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-white">ALL MODELS</h2>
            <p className="mt-1 text-xs text-[#888888]">Manage every creator on the roster.</p>
          </div>
          <button
            onClick={() => setAddOpen(true)}
            className="flex items-center gap-2 rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            <Plus size={16} />
            Add Creator
          </button>
        </div>

        {loading ? (
          <div className="flex min-h-[200px] items-center justify-center rounded-2xl border border-white/10 bg-[#0A0A0A] text-[#888888]">
            <Loader2 size={20} className="animate-spin" />
          </div>
        ) : loadError ? (
          <div className="flex min-h-[200px] items-center justify-center rounded-2xl border border-white/10 bg-[#0A0A0A]">
            <p className="text-sm text-[#888888]">Could not load the roster. Please try again.</p>
          </div>
        ) : creators.length === 0 ? (
          <div className="flex min-h-[200px] items-center justify-center rounded-2xl border border-white/10 bg-[#0A0A0A]">
            <p className="text-sm text-[#888888]">No creators added yet</p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {creators.map((creator) => {
              const initial = creator.display_name.charAt(0).toUpperCase();
              const progress = creator.onboarding_progress;
              return (
                <div
                  key={creator.id}
                  className="group relative rounded-2xl border border-white/10 bg-[#0A0A0A] p-5 transition-colors hover:border-white/25"
                >
                  <button
                    onClick={() => setSelectedId(creator.id)}
                    className="w-full text-left"
                  >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#FF1493]/15 text-base font-semibold text-[#FF1493]">
                        {initial}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white">{creator.display_name}</p>
                        <p className="text-xs text-[#888888]">{creator.handle}</p>
                      </div>
                    </div>
                    <span
                      className={
                        'h-2 w-2 rounded-full ' +
                        (creator.stage === 'Active'
                          ? 'bg-emerald-400'
                          : creator.stage === 'Trial'
                            ? 'bg-amber-400'
                            : creator.stage === 'Paused'
                              ? 'bg-red-400'
                              : 'bg-[#888888]')
                      }
                    />
                  </div>

                  <p className="mt-4 truncate text-xs text-[#888888]">{creator.email}</p>

                  <div className="mt-3 flex items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full bg-[#FF1493] transition-all" style={{ width: progress + '%' }} />
                    </div>
                    <span className="w-9 shrink-0 text-right text-xs text-[#888888]">{progress}%</span>
                  </div>

                  <div className="mt-4">
                    <span className={'inline-block rounded-full border px-3 py-1 text-xs ' + STAGE_PILL_CLASS[creator.stage]}>
                      {creator.stage}
                    </span>
                  </div>
                  </button>
                  <button
                    onClick={() => setDeleteTarget(creator)}
                    aria-label={'Delete ' + creator.display_name}
                    title="Delete model"
                    className="absolute right-3 top-3 rounded-lg p-2 text-[#666666] opacity-0 transition-all hover:bg-red-500/10 hover:text-red-400 focus:opacity-100 group-hover:opacity-100 sm:opacity-100"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <AddCreatorModal open={addOpen} onClose={() => setAddOpen(false)} onAdd={addCreator} />
      <CreatorDrawer
        creator={selectedCreator}
        onClose={() => setSelectedId(null)}
        onUpdate={updateCreator}
      />
      {deleteTarget && (
        <DeleteModelModal
          modelName={deleteTarget.display_name}
          busy={deleteBusy}
          onConfirm={() => handleDelete(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
