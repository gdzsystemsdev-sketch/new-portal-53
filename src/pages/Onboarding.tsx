import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Loader as Loader2, Plus } from 'lucide-react';
import { supabase, type Creator } from '@/lib/supabase';
import {
  APPLICANT_STAGES,
  DISCOVERY_PILL_CLASS,
  PATH_PILL_CLASS,
  PATH_TITLE,
  STAGE_PILL_CLASS,
  checklistProgress,
  deleteApplicant,
  insertApplicant,
  loadApplicants,
  updateApplicant,
  type Applicant,
  type ApplicantStage,
  type NewApplicantInput,
} from '@/lib/onboarding';
import IntakeModal from '@/components/onboarding/IntakeModal';
import ApplicantDrawer from '@/components/onboarding/ApplicantDrawer';

const STAGE_FILTERS = ['all', ...APPLICANT_STAGES] as const;

export default function Onboarding() {
  const [creators, setCreators] = useState<Creator[]>([]);
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [stageFilter, setStageFilter] = useState<(typeof STAGE_FILTERS)[number]>('all');

  const [intakeOpen, setIntakeOpen] = useState(false);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [promotingId, setPromotingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [creatorsRes, applicantsRes] = await Promise.all([
        supabase.from('creators').select('*').order('created_at', { ascending: true }),
        loadApplicants(),
      ]);
      if (cancelled) return;
      setCreators(creatorsRes.data ?? []);
      setApplicants(applicantsRes);
      setLoadError(false);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(
    () => (stageFilter === 'all' ? applicants : applicants.filter((a) => a.stage === stageFilter)),
    [applicants, stageFilter]
  );

  const counts = useMemo(
    () => ({
      new: applicants.filter((a) => a.stage === 'Application Review').length,
      discovery: applicants.filter((a) => a.discovery_status !== 'Not Scheduled').length,
      pipeline: applicants.filter(
        (a) => a.stage !== 'Application Review' && a.stage !== 'Ready to Activate'
      ).length,
      ready: applicants.filter((a) => a.stage === 'Ready to Activate').length,
    }),
    [applicants]
  );

  const drawerApplicant = applicants.find((a) => a.id === drawerId) ?? null;

  const handleIntake = async (input: NewApplicantInput) => {
    const saved = await insertApplicant(input);
    if (!saved) return false;
    setApplicants((prev) => [...prev, saved]);
    return true;
  };

  const handleUpdate = async (id: string, patch: Parameters<typeof updateApplicant>[1]) => {
    const saved = await updateApplicant(id, patch);
    if (!saved) return false;
    setApplicants((prev) => prev.map((a) => (a.id === id ? saved : a)));
    return true;
  };

  const handlePromote = async (applicant: Applicant) => {
    if (promotingId) return false;
    setPromotingId(applicant.id);
    setActionError(null);
    const { data, error } = await supabase
      .from('creators')
      .insert({
        display_name: applicant.name,
        handle: applicant.handle,
        email: applicant.email,
        onboarding_progress: 100,
        stage: 'Active',
      })
      .select()
      .single();
    let ok = !error && !!data;
    if (ok) {
      const activated = await updateApplicant(applicant.id, { activated: true });
      if (activated) {
        setApplicants((prev) => prev.map((a) => (a.id === applicant.id ? activated : a)));
        setCreators((prev) => [...prev, data as Creator]);
      } else {
        ok = false;
      }
    } else {
      setActionError('Could not add the applicant to the roster. Please try again.');
    }
    setPromotingId(null);
    return ok;
  };

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center rounded-2xl border border-white/10 bg-[#0A0A0A]">
        <Loader2 size={20} className="animate-spin text-[#888888]" />
      </div>
    );
  }

  const kpis = [
    { label: 'NEW APPLICATIONS', value: String(counts.new), subtitle: 'Awaiting review' },
    { label: 'DISCOVERY CALLS', value: String(counts.discovery), subtitle: 'Scheduled & completed' },
    { label: 'IN SETUP PIPELINE', value: String(counts.pipeline), subtitle: 'Pending checklist items' },
    { label: 'READY TO ACTIVATE', value: String(counts.ready), subtitle: 'Completed & shift booked' },
  ];

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">Onboarding &amp; Application Hub</h1>
          <p className="mt-2 text-sm text-[#888888]">
            Creator intake pipeline, three-way account setup, and equipment audits.
          </p>
        </div>
        <button
          onClick={() => setIntakeOpen(true)}
          className="flex items-center gap-2 rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          <Plus size={15} />
          Add Applicant / Intake
        </button>
      </div>

      {loadError && (
        <div className="mb-6 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-300">
          Could not load the pipeline. Please refresh the page.
        </div>
      )}

      <div className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-6">
        <h3 className="text-xs font-medium uppercase tracking-wide text-[#888888]">Stage</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {STAGE_FILTERS.map((stage) => (
            <button
              key={stage}
              onClick={() => setStageFilter(stage)}
              className={
                'rounded-full border px-4 py-1.5 text-xs transition-colors ' +
                (stageFilter === stage
                  ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                  : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
              }
            >
              {stage === 'all' ? 'All Stages' : stage}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
            <p className="text-[11px] tracking-wide text-[#888888]">{kpi.label}</p>
            <p className="mt-3 text-2xl font-semibold text-white">{kpi.value}</p>
            <p className="mt-2 text-xs text-[#666666]">{kpi.subtitle}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 rounded-2xl border border-white/10 bg-[#0A0A0A]">
        <div className="border-b border-white/10 px-6 py-4">
          <h2 className="text-lg font-semibold tracking-tight text-white">CREATOR INTAKE &amp; THREE-WAY BRANCH PIPELINE</h2>
          <p className="mt-1 text-xs text-[#888888]">
            {filtered.length} of {applicants.length} applicant{applicants.length === 1 ? '' : 's'} shown
          </p>
        </div>

        {filtered.length === 0 ? (
          <div className="flex min-h-[160px] items-center justify-center">
            <p className="text-sm text-[#666666]">No applications in pipeline yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[10px] uppercase tracking-wide text-[#888888]">
                  <th className="px-6 py-3 font-medium">Applicant</th>
                  <th className="px-4 py-3 font-medium">Onboarding Path</th>
                  <th className="px-4 py-3 font-medium">Discovery Call</th>
                  <th className="px-4 py-3 font-medium">Checklist Progress</th>
                  <th className="px-4 py-3 font-medium">Stage</th>
                  <th className="px-6 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((applicant) => {
                  const progress = checklistProgress(applicant);
                  return (
                    <tr
                      key={applicant.id}
                      onClick={() => setDrawerId(applicant.id)}
                      className="cursor-pointer border-b border-white/5 text-[#888888] last:border-0 hover:bg-white/[0.03]"
                    >
                      <td className="px-6 py-4">
                        <span className="flex items-center gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FF1493]/15 text-sm font-semibold text-[#FF1493]">
                            {applicant.name.charAt(0).toUpperCase()}
                          </span>
                          <span>
                            <span className="block font-medium text-white">{applicant.name}</span>
                            <span className="block text-xs">
                              {applicant.handle}
                              {applicant.email ? ' · ' + applicant.email : ''}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={
                            'inline-block rounded-full border px-3 py-1 text-[10px] ' + PATH_PILL_CLASS[applicant.path]
                          }
                        >
                          {PATH_TITLE[applicant.path]}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={
                            'inline-block rounded-full border px-3 py-1 text-[10px] ' +
                            DISCOVERY_PILL_CLASS[applicant.discovery_status]
                          }
                        >
                          {applicant.discovery_status}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="flex items-center gap-3">
                          <span className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10">
                            <span
                              className="block h-full rounded-full bg-[#FF1493] transition-all"
                              style={{ width: progress + '%' }}
                            />
                          </span>
                          <span className="text-xs text-white">{progress}%</span>
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={
                            'inline-block rounded-full border px-3 py-1 text-[10px] ' + STAGE_PILL_CLASS[applicant.stage]
                          }
                        >
                          {applicant.stage}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                          {!applicant.activated && (
                            <button
                              onClick={() => handlePromote(applicant)}
                              disabled={promotingId !== null}
                              className="flex items-center gap-1.5 rounded-lg bg-[#FF1493] px-3 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {promotingId === applicant.id && <Loader2 size={12} className="animate-spin" />}
                              Approve
                            </button>
                          )}
                          <button
                            onClick={() => setDrawerId(applicant.id)}
                            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#111111] px-3 py-1.5 text-xs text-[#888888] transition-colors hover:border-[#FF1493]/50 hover:text-white"
                          >
                            Review
                            <ChevronRight size={12} />
                          </button>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {actionError && (
        <div className="mt-6 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-300">
          {actionError}
        </div>
      )}

      {intakeOpen && <IntakeModal open onClose={() => setIntakeOpen(false)} onCreate={handleIntake} />}

      {drawerApplicant && (
        <ApplicantDrawer
          applicant={drawerApplicant}
          onClose={() => setDrawerId(null)}
          onUpdate={handleUpdate}
          onActivate={handlePromote}
        />
      )}
    </div>
  );
}
