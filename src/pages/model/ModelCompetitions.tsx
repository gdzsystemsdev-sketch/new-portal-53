import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  Check,
  Flame,
  Plus,
  ScrollText,
  Sparkles,
  StickyNote,
  Target,
  Trash2,
  Trophy,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useModelPortal } from '@/components/ModelPortalProvider';
import { SANDBOX_CREATOR_ID } from '@/lib/creatorStore';
import {
  creatorName,
  fmtDate,
  fmtMetricValue,
  loadClaims,
  loadJoined,
  loadLocalCompetitions,
  loadLocalCreators,
  loadLocalProgress,
  loadNotes,
  newId,
  saveClaims,
  saveJoined,
  saveNotes,
  type CompetitionNote,
  type LocalCompetition,
  type LocalCreatorRow,
  type LocalProgressRow,
} from '@/lib/modelCompetitions';

type Panel = 'challenges' | 'leaderboard' | 'rewards' | 'notes' | null;

const QUICK_LINKS: Array<{ key: Exclude<Panel, null>; title: string; subtitle: string; icon: LucideIcon }> = [
  { key: 'challenges', title: 'Active Challenges', subtitle: 'Live competitions you can join and track right now', icon: Flame },
  { key: 'leaderboard', title: 'Live Leaderboard', subtitle: 'Current standings and your progress toward milestones', icon: Users },
  { key: 'rewards', title: 'Rewards & Prizes', subtitle: 'Luxury interactive toys, spa days & hotel getaways', icon: Trophy },
  { key: 'notes', title: 'Rules & Strategy Notes', subtitle: 'How scoring works & your personal competition notes', icon: ScrollText },
];

const METRIC_BADGE: Record<string, string> = {
  'Total Tokens': 'border-sky-400/30 bg-sky-400/10 text-sky-300',
  'Gross Revenue (USD)': 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  'Streaming Hours': 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  'Consistent Shifts': 'border-white/15 bg-white/5 text-[#cccccc]',
};

export default function ModelCompetitions() {
  const { creatorId } = useModelPortal();
  const effectiveCreatorId = creatorId ?? SANDBOX_CREATOR_ID;
  const [panel, setPanel] = useState<Panel>(null);
  const [competitions, setCompetitions] = useState<LocalCompetition[]>([]);
  const [progressRows, setProgressRows] = useState<LocalProgressRow[]>([]);
  const [creators, setCreators] = useState<LocalCreatorRow[]>([]);
  const [joined, setJoined] = useState<Record<string, boolean>>({});
  const [claims, setClaims] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState<CompetitionNote[]>([]);
  const [storageError, setStorageError] = useState('');

  useEffect(() => {
    setCompetitions(loadLocalCompetitions());
    setProgressRows(loadLocalProgress());
    setCreators(loadLocalCreators());
    setJoined(loadJoined(effectiveCreatorId));
    setClaims(loadClaims(effectiveCreatorId));
    setNotes(loadNotes(effectiveCreatorId));
  }, [effectiveCreatorId]);

  const toggleJoin = (competitionId: string) => {
    const next = { ...joined, [competitionId]: !joined[competitionId] };
    if (!saveJoined(effectiveCreatorId, next)) {
      setStorageError('Storage may be full. Your join change could not be saved.');
      return;
    }
    setJoined(next);
  };

  const claim = (competitionId: string) => {
    const next = { ...claims, [competitionId]: true };
    if (!saveClaims(effectiveCreatorId, next)) {
      setStorageError('Storage may be full. Your claim could not be saved.');
      return;
    }
    setClaims(next);
  };

  const saveNoteList = (next: CompetitionNote[]) => {
    if (!saveNotes(effectiveCreatorId, next)) {
      setStorageError('Storage may be full. This note could not be saved.');
    }
    setNotes(next);
  };

  const myProgress = (competitionId: string): number =>
    progressRows.find(
      (p) => p.competition_id === competitionId && p.creator_id === effectiveCreatorId
    )?.progress_value ?? 0;

  if (panel === 'challenges') {
    return (
      <ChallengesView
        competitions={competitions}
        joined={joined}
        progressValue={myProgress}
        onBack={() => setPanel(null)}
        onToggleJoin={toggleJoin}
      />
    );
  }
  if (panel === 'leaderboard') {
    return (
      <LeaderboardView
        competitions={competitions}
        progressRows={progressRows}
        creators={creators}
        meId={effectiveCreatorId}
        joined={joined}
        onBack={() => setPanel(null)}
        onToggleJoin={toggleJoin}
      />
    );
  }
  if (panel === 'rewards') {
    return (
      <RewardsView
        competitions={competitions}
        claims={claims}
        progressValue={myProgress}
        onBack={() => setPanel(null)}
        onClaim={claim}
      />
    );
  }
  if (panel === 'notes') {
    return <NotesView notes={notes} onBack={() => setPanel(null)} onSave={saveNoteList} />;
  }

  return (
    <div className="w-full space-y-8">
      {storageError && (
        <button
          onClick={() => setStorageError('')}
          className="flex w-full items-center justify-between rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-left text-sm text-amber-200"
        >
          <span>{storageError}</span>
          <X size={17} />
        </button>
      )}

      <section className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FF1493] text-black">
            <Trophy size={23} />
          </span>
          <div className="min-w-0">
            <h1 className="text-[25px] font-bold leading-tight text-white">Competitions</h1>
            <p className="mt-2 text-base leading-relaxed text-[#888888]">
              Join agency challenges, track your rank, and unlock luxury rewards.
            </p>
          </div>
        </div>
        <p className="mt-5 text-sm text-[#666666]">
          {effectiveCreatorId === SANDBOX_CREATOR_ID ? 'Sandbox preview' : 'Your private creator workspace'}
        </p>
      </section>

      <section>
        <p className="mb-4 text-xs font-bold uppercase tracking-[0.24em] text-[#888888]">Quick Links</p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {QUICK_LINKS.map((link) => {
            const Icon = link.icon;
            return (
              <button
                key={link.key}
                onClick={() => setPanel(link.key)}
                className="group flex min-h-[142px] flex-col items-start justify-between rounded-2xl border border-white/10 bg-[#0A0A0A] p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[#FF1493]/60 hover:bg-[#111111] sm:min-h-[154px] sm:p-5"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF1493] text-black transition-transform group-hover:scale-105">
                  <Icon size={20} />
                </span>
                <span className="mt-5 block">
                  <span className="block text-base font-bold leading-tight text-white sm:text-[17px]">{link.title}</span>
                  <span className="mt-1 block line-clamp-2 text-sm leading-snug text-[#888888]">{link.subtitle}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function SubViewShell({ title, subtitle, onBack, children, action }: { title: string; subtitle: string; onBack: () => void; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="w-full space-y-6">
      <button
        onClick={onBack}
        className="flex min-h-[48px] items-center gap-2 rounded-xl px-1 text-base font-semibold text-[#FF1493] transition-colors hover:text-white"
      >
        <ArrowLeft size={20} /> Back to Competitions
      </button>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[25px] font-bold leading-tight text-white">{title}</h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-[#888888]">{subtitle}</p>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

function Tabs({ items, active, onChange }: { items: string[]; active: string; onChange: (value: string) => void }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {items.map((item) => (
        <button
          key={item}
          onClick={() => onChange(item)}
          className={`min-h-[48px] shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors ${
            active === item
              ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
              : 'border-white/10 bg-[#0A0A0A] text-[#888888] hover:text-white'
          }`}
        >
          {item}
        </button>
      ))}
    </div>
  );
}

function EmptyState({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="flex min-h-[150px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-[#0A0A0A] p-8 text-center">
      <Icon size={25} className="text-[#FF1493]" />
      <p className="mt-3 text-base leading-relaxed text-[#888888]">{text}</p>
    </div>
  );
}

/* ---------- 1. Active Challenges ---------- */

function ChallengesView({
  competitions,
  joined,
  progressValue,
  onBack,
  onToggleJoin,
}: {
  competitions: LocalCompetition[];
  joined: Record<string, boolean>;
  progressValue: (id: string) => number;
  onBack: () => void;
  onToggleJoin: (id: string) => void;
}) {
  const [tab, setTab] = useState('Running Now');
  const groups: Array<{ label: string; status: string[]; empty: string }> = [
    { label: 'Running Now', status: ['Active'], empty: 'No active competitions right now' },
    { label: 'Upcoming', status: ['Upcoming'], empty: 'No upcoming competitions right now' },
    { label: 'Completed', status: ['Completed'], empty: 'No completed competitions yet' },
  ];
  const visible = groups.find((g) => g.label === tab) ?? groups[0];
  const list = competitions.filter((c) => visible.status.includes(c.status));

  return (
    <SubViewShell title="Active Challenges" subtitle="Join a challenge, watch your progress bar fill, and reach the milestone to unlock the reward." onBack={onBack}>
      <Tabs items={groups.map((g) => g.label)} active={tab} onChange={setTab} />
      {list.length === 0 ? (
        <EmptyState icon={Flame} text={visible.empty} />
      ) : (
        <div className="space-y-4">
          {list.map((comp) => {
            const value = progressValue(comp.id);
            const pct = comp.target_value > 0 ? Math.min(100, Math.round((value / comp.target_value) * 100)) : 0;
            const hasJoined = !!joined[comp.id];
            return (
              <article key={comp.id} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h2 className="text-lg font-bold text-white">{comp.title}</h2>
                  <div className="flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF1493]/40 bg-[#FF1493]/10 px-3 py-1 text-xs font-semibold text-[#FF1493]">
                      <Trophy size={12} />
                      {comp.reward_tier}
                    </span>
                    <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-[#888888]">
                      Uniform Split Applied
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-sm text-[#888888]">
                  {fmtDate(comp.start_date)} – {fmtDate(comp.end_date)}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                      METRIC_BADGE[comp.metric_type] ?? METRIC_BADGE['Consistent Shifts']
                    }`}
                  >
                    {comp.metric_type}
                  </span>
                  <span className="text-sm text-[#888888]">
                    Target <span className="font-semibold text-white">{fmtMetricValue(comp.target_value, comp.metric_type)}</span>
                  </span>
                </div>

                <div className="mt-5 flex items-center justify-between text-sm">
                  <span className="text-[#888888]">
                    <span className="font-semibold text-white">{fmtMetricValue(value, comp.metric_type)}</span> of{' '}
                    {fmtMetricValue(comp.target_value, comp.metric_type)}
                  </span>
                  <span className="font-bold text-[#FF1493]">{pct}%</span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-[#FF1493] transition-all duration-500" style={{ width: pct + '%' }} />
                </div>

                <button
                  onClick={() => onToggleJoin(comp.id)}
                  className={`mt-5 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl text-base font-bold transition-colors ${
                    hasJoined
                      ? 'border border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
                      : 'bg-[#FF1493] text-white hover:opacity-90'
                  }`}
                >
                  {hasJoined ? (
                    <>
                      <Check size={18} /> Joined
                    </>
                  ) : (
                    'Join Challenge'
                  )}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </SubViewShell>
  );
}

/* ---------- 2. Live Leaderboard ---------- */

function LeaderboardView({
  competitions,
  progressRows,
  creators,
  meId,
  joined,
  onBack,
  onToggleJoin,
}: {
  competitions: LocalCompetition[];
  progressRows: LocalProgressRow[];
  creators: LocalCreatorRow[];
  meId: string;
  joined: Record<string, boolean>;
  onBack: () => void;
  onToggleJoin: (id: string) => void;
}) {
  const ranked = competitions.filter((c) => c.status === 'Active' || c.status === 'Upcoming');
  const [selectedId, setSelectedId] = useState<string | null>(ranked[0]?.id ?? null);
  const selected = competitions.find((c) => c.id === selectedId) ?? ranked[0] ?? null;

  const standings = useMemo(() => {
    if (!selected) return [];
    return selected.eligible_creators
      .map((id) => {
        const row = progressRows.find((p) => p.competition_id === selected.id && p.creator_id === id);
        return { creatorId: id, value: row?.progress_value ?? 0, claimed: row?.reward_claimed ?? false };
      })
      .sort((a, b) => b.value - a.value);
  }, [selected, progressRows]);

  return (
    <SubViewShell title="Live Leaderboard" subtitle="Pick a challenge to see the current standings and how far everyone is from the milestone." onBack={onBack}>
      {ranked.length === 0 ? (
        <EmptyState icon={Users} text="No active leaderboard standings yet" />
      ) : (
        <div className="space-y-5">
          <Tabs
            items={ranked.map((c) => c.title)}
            active={selected?.title ?? ''}
            onChange={(title) => {
              const match = ranked.find((c) => c.title === title);
              if (match) setSelectedId(match.id);
            }}
          />

          {selected && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
                <div>
                  <h2 className="text-lg font-bold text-white">{selected.title}</h2>
                  <p className="mt-1 text-sm text-[#888888]">
                    {fmtDate(selected.start_date)} – {fmtDate(selected.end_date)} · Target{' '}
                    {fmtMetricValue(selected.target_value, selected.metric_type)}
                  </p>
                </div>
                <button
                  onClick={() => onToggleJoin(selected.id)}
                  className={`min-h-[48px] rounded-xl px-5 text-sm font-bold transition-colors ${
                    joined[selected.id]
                      ? 'border border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
                      : 'bg-[#FF1493] text-white hover:opacity-90'
                  }`}
                >
                  {joined[selected.id] ? 'Joined' : 'Join Challenge'}
                </button>
              </div>

              {standings.length === 0 ? (
                <EmptyState icon={Users} text="No active leaderboard standings yet" />
              ) : (
                <div className="space-y-3">
                  {standings.map((row, index) => {
                    const pct =
                      selected.target_value > 0
                        ? Math.min(100, Math.round((row.value / selected.target_value) * 100))
                        : 0;
                    const isMe = row.creatorId === meId;
                    return (
                      <article
                        key={row.creatorId}
                        className={`rounded-2xl border bg-[#0A0A0A] p-5 ${
                          isMe ? 'border-[#FF1493]/60' : 'border-white/10'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
                                index === 0 && row.value > 0
                                  ? 'bg-[#FF1493] text-black'
                                  : 'bg-white/5 text-[#888888]'
                              }`}
                            >
                              {index + 1}
                            </span>
                            <span className="text-base font-bold text-white">
                              {creatorName(row.creatorId, creators)}
                            </span>
                            {isMe && (
                              <span className="rounded-full border border-[#FF1493]/40 bg-[#FF1493]/10 px-2.5 py-1 text-[11px] font-bold text-[#FF1493]">
                                You
                              </span>
                            )}
                            {row.claimed && (
                              <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                                Claimed
                              </span>
                            )}
                          </div>
                          <span className="text-sm text-[#888888]">
                            <span className="font-semibold text-white">{fmtMetricValue(row.value, selected.metric_type)}</span>
                            {' / '}{fmtMetricValue(selected.target_value, selected.metric_type)}
                          </span>
                        </div>
                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${isMe ? 'bg-[#FF1493]' : 'bg-white/40'}`}
                            style={{ width: pct + '%' }}
                          />
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </SubViewShell>
  );
}

/* ---------- 3. Rewards & Prizes ---------- */

function RewardsView({
  competitions,
  claims,
  progressValue,
  onBack,
  onClaim,
}: {
  competitions: LocalCompetition[];
  claims: Record<string, boolean>;
  progressValue: (id: string) => number;
  onBack: () => void;
  onClaim: (id: string) => void;
}) {
  const [tab, setTab] = useState('Available to Win');
  const active = competitions.filter((c) => c.status !== 'Completed');
  const open = active.filter((c) => !claims[c.id]);
  const claimed = active.filter((c) => claims[c.id]);
  const visible = tab === 'Available to Win' ? open : claimed;

  return (
    <SubViewShell title="Rewards & Prizes" subtitle="Hit the milestone and claim your luxury reward — devices, spa days, and weekend getaways." onBack={onBack}>
      <Tabs items={['Available to Win', 'Unlocked & Claimed']} active={tab} onChange={setTab} />
      {visible.length === 0 ? (
        <EmptyState
          icon={Trophy}
          text={tab === 'Available to Win' ? 'No rewards unlocked yet' : 'Nothing claimed yet — win a challenge first'}
        />
      ) : (
        <div className="space-y-4">
          {visible.map((comp) => {
            const value = progressValue(comp.id);
            const pct = comp.target_value > 0 ? Math.min(100, Math.round((value / comp.target_value) * 100)) : 0;
            const unlocked = pct >= 100;
            return (
              <article key={comp.id} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF1493]/40 bg-[#FF1493]/10 px-3 py-1 text-xs font-semibold text-[#FF1493]">
                      <Trophy size={12} />
                      {comp.reward_tier}
                    </span>
                    <h2 className="mt-3 text-lg font-bold text-white">{comp.title}</h2>
                    <p className="mt-1 text-sm text-[#888888]">
                      Reach {fmtMetricValue(comp.target_value, comp.metric_type)} — currently{' '}
                      {fmtMetricValue(value, comp.metric_type)}
                    </p>
                  </div>
                  <Sparkles size={20} className="shrink-0 text-[#FF1493]" />
                </div>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-[#FF1493] transition-all duration-500" style={{ width: pct + '%' }} />
                </div>
                {tab === 'Available to Win' &&
                  (unlocked ? (
                    <button
                      onClick={() => onClaim(comp.id)}
                      className="mt-5 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#FF1493] text-base font-bold text-white transition-opacity hover:opacity-90"
                    >
                      <Trophy size={18} />
                      Claim Reward
                    </button>
                  ) : (
                    <p className="mt-5 flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#111111] text-sm font-semibold text-[#888888]">
                      <Target size={16} />
                      {100 - pct}% to go until you can claim
                    </p>
                  ))}
                {tab !== 'Available to Win' && (
                  <p className="mt-5 flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 text-sm font-bold text-emerald-300">
                    <Check size={17} />
                    Claimed — your manager will arrange delivery
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </SubViewShell>
  );
}

/* ---------- 4. Rules & Strategy Notes ---------- */

const FAIR_PLAY_RULES = [
  {
    title: 'Uniform split for everyone',
    body: 'Every creator in a challenge competes on the same agency split. Nothing about your rate changes mid-competition, and results are read from the same ledger for all entrants.',
  },
  {
    title: 'One metric per challenge',
    body: 'Each challenge tracks exactly one metric — tokens, gross revenue, streaming hours, or consistent shifts. Only that metric counts toward the milestone, so focus your effort where it scores.',
  },
  {
    title: 'Fair play only',
    body: 'Self-purchasing, bot traffic, or coordinating fake activity is not allowed. Standings built on manipulated numbers are removed, and rewards are cancelled.',
  },
  {
    title: 'Rewards are one per challenge',
    body: 'A reward tier is claimed once per creator per challenge. If two creators both cross the line, each earns their own reward — the tier list defines what is on offer.',
  },
];

function NotesView({
  notes,
  onBack,
  onSave,
}: {
  notes: CompetitionNote[];
  onBack: () => void;
  onSave: (notes: CompetitionNote[]) => void;
}) {
  const [tab, setTab] = useState('Fair Play & Split Rules');
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const add = () => {
    if (!title.trim() || !body.trim()) return;
    onSave([
      { id: newId(), title: title.trim(), body: body.trim(), created_at: new Date().toISOString() },
      ...notes,
    ]);
    setTitle('');
    setBody('');
    setAdding(false);
  };

  return (
    <SubViewShell
      title="Rules & Strategy Notes"
      subtitle="How scoring and splits work, plus your own private strategy notes for the next challenge."
      onBack={onBack}
      action={
        tab === 'My Competition Strategy' ? (
          <button
            onClick={() => setAdding((value) => !value)}
            className="flex min-h-[50px] items-center gap-2 rounded-xl bg-[#FF1493] px-4 text-sm font-bold text-black"
          >
            <Plus size={17} /> Add Note
          </button>
        ) : undefined
      }
    >
      <Tabs items={['Fair Play & Split Rules', 'My Competition Strategy']} active={tab} onChange={setTab} />

      {tab === 'Fair Play & Split Rules' ? (
        <div className="space-y-3">
          {FAIR_PLAY_RULES.map((rule) => (
            <article key={rule.title} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF1493]/15 text-[#FF1493]">
                  <ScrollText size={18} />
                </span>
                <div>
                  <h2 className="text-base font-bold text-white">{rule.title}</h2>
                  <p className="mt-2 text-base leading-relaxed text-[#888888]">{rule.body}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <>
          {adding && (
            <div className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
              <label className="block text-sm font-semibold text-white">
                Note title
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="A strategy to remember"
                  className="mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]"
                />
              </label>
              <label className="mt-4 block text-sm font-semibold text-white">
                Details
                <textarea
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  rows={4}
                  placeholder="Write your competition plan here"
                  className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#111111] p-3 text-base font-normal text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]"
                />
              </label>
              <button
                onClick={add}
                disabled={!title.trim() || !body.trim()}
                className="mt-4 min-h-[50px] rounded-xl bg-[#FF1493] px-5 text-sm font-bold text-black disabled:opacity-40"
              >
                Save Note
              </button>
            </div>
          )}
          {notes.length === 0 ? (
            <EmptyState icon={StickyNote} text="No competition notes added yet" />
          ) : (
            <div className="space-y-3">
              {notes.map((note) => (
                <article key={note.id} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-base font-bold text-white">{note.title}</h2>
                      <p className="mt-2 whitespace-pre-wrap text-base leading-relaxed text-[#888888]">{note.body}</p>
                      <p className="mt-3 text-xs text-[#666666]">
                        {new Date(note.created_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                    <button
                      onClick={() => onSave(notes.filter((entry) => entry.id !== note.id))}
                      className="rounded-xl p-2 text-[#888888] hover:text-red-300"
                      aria-label="Delete note"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </SubViewShell>
  );
}
