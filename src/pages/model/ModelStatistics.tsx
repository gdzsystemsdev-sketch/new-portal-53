import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  Banknote,
  Calendar,
  ChartBar as BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  FileText,
  Goal,
  HeartPulse,
  ChartLine as LineChart,
  Pencil,
  Plus,
  ScrollText,
  Trash2,
  Wallet,
  WalletCards,
  X,
} from 'lucide-react';
import { useModelPortal } from '@/components/ModelPortalProvider';
import { SANDBOX_CREATOR_ID } from '@/lib/creatorStore';
import { platformRosterForModel } from '@/lib/platformStore';
import { loadEntries, loadPlatformConfig, type CategoryKey, type PlatformConfig, type RevenueEntry } from '@/lib/statistics';
import {
  PAYOUT_STAGES,
  STAGE_LABELS,
  buildLedger,
  ddMmYyyyToIso,
  isoToDdMmYyyy,
  loadPayouts as loadAdminPayouts,
  periodBadge,
  requestPayout,
  type LedgerRow,
  type Payout,
  type PayoutStage,
} from '@/lib/payouts';
import { subscribe, readTable } from '@/lib/snapshotStore';
import { supabase, type Creator } from '@/lib/supabase';
import { ProofBadges, ProofLightbox } from '@/components/payouts/ProofUploadSlot';
import type { ProofAttachment } from '@/lib/proofScreenshot';
import { loadUnifiedBookings } from '@/lib/modelStreaming';
import { loadContent as loadOffContent, loadLiveUpdates } from '@/lib/modelOffPlatform';
import { loadContent as loadSubContent, loadOrders } from '@/lib/modelSubscriptions';
import { safeTrim } from '@/lib/strings';
import {
  activityInRange,
  buildScopedEarnings,
  earningsTrend,
  hoursByPlatformFromBookings,
  hoursByPlatformInRange,
  paidOutByPlatform,
  thisMonthRange,
  thisWeekRange,
  type EarningsCategoryFilter,
  type EarningsDateRange,
} from '@/lib/earningsView';
import {
  formatCurrency,
  loadGoals,
  loadNotes,
  loadPayoutMethod,
  newId,
  saveGoals,
  saveNotes,
  type GoalType,
  type PersonalGoal,
  type StatisticsCategory,
  type StatisticsNote,
  type StatisticsNoteCategory,
} from '@/lib/modelStatistics';

const CATEGORY_LABEL: Record<CategoryKey, string> = {
  streaming: 'Streaming App',
  off_platform: 'Off-Platform App',
  subscription: 'Subscription App',
};

const CATEGORY_GROUP: Record<CategoryKey, StatisticsCategory> = {
  streaming: 'Streaming',
  off_platform: 'Off-Platform',
  subscription: 'Subscriptions',
};

interface DisplayPayoutMethod {
  method: string;
  detail: string;
}

export function loadDisplayPayoutMethod(creatorId: string): DisplayPayoutMethod | null {
  const own = loadPayoutMethod(creatorId);
  if (own) return own;
  const rows = readTable<Record<string, unknown>>('payment_configs').map(safeObj);
  const config = rows.find((row) => safeTrim(row.creator_id) === creatorId);
  if (!config) return null;
  const method = safeTrim(config.method);
  if (!method) return null;
  return { method, detail: safeTrim(config.account_details) };
}

function safeObj(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

type Panel = 'platforms' | 'payouts' | 'activity' | 'goals' | 'notes' | null;

const QUICK_LINKS: Array<{ key: Exclude<Panel, null>; title: string; subtitle: string; icon: typeof BarChart3 }> = [
  { key: 'platforms', title: 'Earnings by Platform', subtitle: 'Periods, splits & live payout stage per platform', icon: BarChart3 },
  { key: 'payouts', title: 'Payout Tracker', subtitle: 'Per-platform payout cards, request & issued history', icon: WalletCards },
  { key: 'activity', title: 'Stream & Activity Stats', subtitle: 'Real hours, shifts & vault activity', icon: Clock3 },
  { key: 'goals', title: 'My Goals & Milestones', subtitle: 'Personal income, hour & milestone targets', icon: Goal },
  { key: 'notes', title: 'Earnings Notes', subtitle: 'Questions or notes about your numbers & payouts', icon: ScrollText },
];

const NOTE_CATEGORIES: StatisticsNoteCategory[] = ['Payout Questions', 'Rate & Split Notes', 'General Notes'];
const GOAL_TYPES: GoalType[] = ['Monthly Net Goal', 'Weekly Stream Hours Goal', 'Custom Savings Goal'];

export default function ModelStatistics() {
  const { creatorId } = useModelPortal();
  const effectiveCreatorId = creatorId ?? SANDBOX_CREATOR_ID;

  const [panel, setPanel] = useState<Panel>(null);
  const [creators, setCreators] = useState<Creator[]>([]);
  const [entries, setEntries] = useState<RevenueEntry[]>([]);
  const [entriesError, setEntriesError] = useState(false);
  const [payoutRows, setPayoutRows] = useState<Payout[]>([]);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>({ streaming: [], off_platform: [], subscription: [] });
  const [bookings, setBookings] = useState<ReturnType<typeof loadUnifiedBookings>>([]);
  const [offActivityCount, setOffActivityCount] = useState(0);
  const [subActivityCount, setSubActivityCount] = useState(0);
  const [goals, setGoals] = useState<PersonalGoal[]>([]);
  const [notes, setNotes] = useState<StatisticsNote[]>([]);
  const [payoutMethod, setPayoutMethod] = useState<DisplayPayoutMethod | null>(null);
  const [storageError, setStorageError] = useState('');

  const reloadLocal = (id: string) => {
    setBookings(loadUnifiedBookings(id));
    setOffActivityCount(loadOffContent(id).length + loadLiveUpdates(id).length);
    setSubActivityCount(loadSubContent(id).length + loadOrders(id).length);
    setGoals(loadGoals(id));
    setNotes(loadNotes(id));
    setPayoutMethod(loadDisplayPayoutMethod(id));
  };

  const loadRemote = async () => {
    const [creatorsRes, entriesRes, payoutRows, config] = await Promise.all([
      supabase.from('creators').select('*'),
      loadEntries(),
      loadAdminPayouts(),
      loadPlatformConfig(),
    ]);
    const data = Array.isArray(creatorsRes.data) ? (creatorsRes.data as Creator[]) : [];
    setCreators(data);
    setEntries(entriesRes.entries);
    setEntriesError(entriesRes.error);
    setPayoutRows(payoutRows);
    setPlatformConfig(config);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await loadRemote();
      if (!cancelled) reloadLocal(effectiveCreatorId);
    })();
    const unsubscribe = subscribe(() => {
      void loadRemote();
      reloadLocal(effectiveCreatorId);
    });
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith('minicookies_')) reloadLocal(effectiveCreatorId);
      void loadRemote();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      cancelled = true;
      unsubscribe();
      window.removeEventListener('storage', onStorage);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveCreatorId]);

  const ledger = useMemo(
    () =>
      buildLedger({
        creators,
        entries,
        payouts: payoutRows,
        modelKey: effectiveCreatorId,
        platforms: [],
        config: platformConfig,
      }),
    [creators, entries, payoutRows, platformConfig, effectiveCreatorId]
  );

  const totalHours = useMemo(() => {
    const minutes = bookings.reduce((sum, booking) => sum + bookingMinutes(booking), 0);
    return Math.round((minutes / 60) * 10) / 10;
  }, [bookings]);

  const hoursByPlatform = useMemo(() => {
    const minutes = new Map<string, number>();
    for (const booking of bookings) {
      const mins = bookingMinutes(booking);
      if (mins <= 0) continue;
      for (const platform of booking.platforms) {
        minutes.set(platform, (minutes.get(platform) ?? 0) + mins);
      }
    }
    const rounded = new Map<string, number>();
    for (const [platform, mins] of minutes) rounded.set(platform, Math.round((mins / 60) * 10) / 10);
    return rounded;
  }, [bookings]);

  /* One shared helper drives the landing cards and the Earnings by Platform
     view, so both can never drift apart. No filter on the landing page. */
  const summary = useMemo(() => buildScopedEarnings(ledger, hoursByPlatform, null, 'All'), [ledger, hoursByPlatform]);

  const saveGoalList = (next: PersonalGoal[]) => {
    if (!saveGoals(effectiveCreatorId, next)) setStorageError('Storage may be full. This goal could not be saved.');
    setGoals(next);
  };
  const saveNoteList = (next: StatisticsNote[]) => {
    if (!saveNotes(effectiveCreatorId, next)) setStorageError('Storage may be full. This note could not be saved.');
    setNotes(next);
  };

  const reloadLedger = async () => {
    await loadRemote();
  };

  if (panel === 'platforms')
    return (
      <EarningsByPlatform
        ledger={ledger}
        bookings={bookings}
        entries={entries}
        entriesError={entriesError}
        onBack={() => setPanel(null)}
      />
    );
  if (panel === 'payouts')
    return (
      <PayoutTracker
        creatorId={effectiveCreatorId}
        ledger={ledger}
        method={payoutMethod}
        onBack={() => setPanel(null)}
        onLedgerChanged={reloadLedger}
      />
    );
  if (panel === 'activity')
    return (
      <ActivityView
        activity={{
          streamingHours: totalHours,
          shiftsCompleted: bookings.length,
          offPlatformActivity: offActivityCount,
          subscriptionActivity: subActivityCount,
        }}
        onBack={() => setPanel(null)}
      />
    );
  if (panel === 'goals') return <GoalsView goals={goals} netTotal={summary.net} hours={totalHours} onBack={() => setPanel(null)} onSave={saveGoalList} />;
  if (panel === 'notes') return <NotesView notes={notes} onBack={() => setPanel(null)} onSave={saveNoteList} />;

  return (
    <div className="w-full space-y-8">
      {storageError && (
        <button onClick={() => setStorageError('')} className="flex w-full items-center justify-between rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-left text-sm text-amber-200">
          <span>{storageError}</span>
          <X size={17} />
        </button>
      )}
      <section className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FF1493] text-black"><LineChart size={23} /></span>
          <div className="min-w-0">
            <h1 className="text-[25px] font-bold leading-tight text-white">Statistics &amp; Earnings</h1>
            <p className="mt-2 text-base leading-relaxed text-[#888888]">Track your earnings, payout status, stream hours, and personal goals — all synced with your agency.</p>
          </div>
        </div>
        <p className="mt-5 text-sm text-[#666666]">{effectiveCreatorId === SANDBOX_CREATOR_ID ? 'Sandbox preview' : 'Your private creator workspace'}</p>
      </section>
      <SummaryCard net={summary.net} hours={summary.hours} nextPayout={summary.pending} onGoPayouts={() => setPanel('payouts')} />
      <section>
        <p className="mb-4 text-xs font-bold uppercase tracking-[0.24em] text-[#888888]">Quick Links</p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {QUICK_LINKS.map((link) => {
            const Icon = link.icon;
            return (
              <button key={link.key} onClick={() => setPanel(link.key)} className="group flex min-h-[142px] flex-col items-start justify-between rounded-2xl border border-white/10 bg-[#0A0A0A] p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[#FF1493]/60 hover:bg-[#111111] sm:min-h-[154px] sm:p-5">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF1493] text-black transition-transform group-hover:scale-105"><Icon size={20} /></span>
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

function bookingMinutes(booking: { start: string; end: string }): number {
  const parse = (value: string) => {
    const match = safeTrim(value).match(/^(\d{1,2}):(\d{2})/);
    return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
  };
  const start = parse(booking.start);
  const end = parse(booking.end);
  return end > start ? end - start : 0;
}

function SummaryCard({ net, hours, nextPayout, onGoPayouts }: { net: number; hours: number; nextPayout: number; onGoPayouts: () => void }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
      <div className="grid grid-cols-3 gap-3">
        <Metric label="My Net Earnings" value={formatCurrency(net)} />
        <Metric label="Hours Streamed" value={`${hours}h`} />
        <Metric label="Next Payout" value={formatCurrency(nextPayout)} />
      </div>
      <button onClick={onGoPayouts} className="mt-5 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#FF1493] text-sm font-bold text-black hover:opacity-90">
        Open Payout Tracker <ChevronRight size={17} />
      </button>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#888888]">{label}</p>
      <p className="mt-2 truncate text-xl font-bold text-white sm:text-2xl">{value}</p>
    </div>
  );
}

function SubViewShell({ title, subtitle, onBack, children, action }: { title: string; subtitle: string; onBack: () => void; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="w-full space-y-6">
      <button onClick={onBack} className="flex min-h-[48px] items-center gap-2 rounded-xl px-1 text-base font-semibold text-[#FF1493] transition-colors hover:text-white">
        <ArrowLeft size={20} /> Back to Statistics &amp; Earnings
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

function StagePill({ stage }: { stage: PayoutStage }) {
  const index = PAYOUT_STAGES.indexOf(stage);
  const pillClass =
    stage === 'payment_issued'
      ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
      : stage === 'payout_requested'
        ? 'border-[#FF1493]/30 bg-[#FF1493]/10 text-[#FF1493]'
        : stage === 'ready_for_request'
          ? 'border-sky-400/30 bg-sky-400/10 text-sky-300'
          : stage === 'funds_processing'
            ? 'border-amber-400/30 bg-amber-400/10 text-amber-300'
            : 'border-white/10 bg-black/40 text-[#888888]';
  return <span className={'rounded-full border px-3 py-1 text-xs font-semibold ' + pillClass}>{index + 1}. {STAGE_LABELS[stage]}</span>;
}

function EarningsByPlatform({ ledger, bookings, entries, entriesError, onBack }: { ledger: LedgerRow[]; bookings: ReturnType<typeof loadUnifiedBookings>; entries: RevenueEntry[]; entriesError: boolean; onBack: () => void }) {
  const [active, setActive] = useState<EarningsCategoryFilter>('All');
  const [range, setRange] = useState<EarningsDateRange | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showEmpty, setShowEmpty] = useState(false);

  const hoursByPlatform = useMemo(() => (range ? hoursByPlatformInRange(bookings, range) : hoursByPlatformFromBookings(bookings)), [bookings, range]);
  const scoped = useMemo(() => buildScopedEarnings(ledger, hoursByPlatform, range, active), [ledger, hoursByPlatform, range, active]);
  const trend = useMemo(() => earningsTrend(entries, range), [entries, range]);
  const paidByPlatform = useMemo(() => paidOutByPlatform(ledger), [ledger]);
  const activity = useMemo(() => activityInRange(bookings, range), [bookings, range]);

  const groups: CategoryKey[] = ['streaming', 'off_platform', 'subscription'];
  const rangeLabel = range ? `${range.from} – ${range.to}` : 'All Time';
  return (
    <SubViewShell title="Earnings by Platform" subtitle="Gross revenue, your commission split, net share, and the live payout stage for every platform you earn on." onBack={onBack}>
      {entriesError && <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">Some figures could not be loaded right now — numbers may be incomplete.</p>}
      <div className="relative">
        <Tabs
          items={[{ key: 'All', label: 'All Platforms' }, ...groups.map((key) => ({ key, label: CATEGORY_GROUP[key] }))]}
          active={active}
          onChange={(value) => setActive(value as EarningsCategoryFilter)}
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            onClick={() => setPickerOpen((open) => !open)}
            className={`flex min-h-[48px] items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors ${range ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]' : 'border-white/10 bg-[#0A0A0A] text-[#888888] hover:text-white'}`}
          >
            <Calendar size={17} />
            {rangeLabel}
          </button>
          {pickerOpen && (
            <RangeCalendarPopover
              initial={range}
              onApply={(next) => {
                setRange(next);
                setPickerOpen(false);
              }}
              onClose={() => setPickerOpen(false)}
            />
          )}
        </div>
      </div>

      <section className="grid grid-cols-3 gap-3">
        <SummaryTile label="Gross Revenue" value={formatCurrency(scoped.gross)} />
        <SummaryTile label="Avg Split" value={`${scoped.splitPct.toFixed(1)}%`} />
        <SummaryTile label="Net Model Share" value={formatCurrency(scoped.net)} accent />
        <SummaryTile label="Hours Streamed" value={`${scoped.hours}h`} />
        <SummaryTile label="Next / Pending Payout" value={formatCurrency(scoped.pending)} />
        <SummaryTile label="Total Paid Out Till Now" value={formatCurrency(scoped.paidOut)} />
      </section>

      <TrendChart points={trend} />
      <div className="grid gap-3 lg:grid-cols-2">
        <CategoryMixChart rows={scoped.rows} active={active} />
        <ActivityChart activity={activity} />
      </div>

      <PaidOutRollup ledger={ledger} paidByPlatform={paidByPlatform} total={scoped.paidOut} />

      <div className="space-y-6">
        {groups.map((group) => {
          const rows = scoped.rows.filter((entry) => entry.row.category === group);
          if (rows.length === 0 && !showEmpty) return null;
          return (
            <section key={group}>
              <h2 className="mb-3 text-lg font-bold text-white">{CATEGORY_GROUP[group]}</h2>
              <div className="space-y-3">
                {rows.length === 0 ? (
                  <EmptyState icon={BarChart3} text={active === 'All' || active === group ? 'No recorded revenue for these platforms yet' : ''} />
                ) : (
                  rows.map((entry) => <PlatformLedgerCard key={entry.row.platform} row={entry.row} hours={entry.hours} />)
                )}
              </div>
            </section>
          );
        })}
        {scoped.rows.length === 0 && (
          <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#0A0A0A] text-sm font-semibold text-[#888888] hover:text-white">
            <input type="checkbox" checked={showEmpty} onChange={(event) => setShowEmpty(event.target.checked)} className="h-4 w-4 accent-[#FF1493]" />
            Show empty categories
          </label>
        )}
      </div>
    </SubViewShell>
  );
}

function TrendChart({ points }: { points: { label: string; gross: number; net: number }[] }) {
  const max = Math.max(1, ...points.map((point) => point.gross));
  return (
    <section className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-white">Earnings Over Time</h2>
        <div className="flex items-center gap-3 text-xs font-semibold text-[#888888]">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-white" /> Gross</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#FF1493]" /> Net</span>
        </div>
      </div>
      {points.length === 0 ? (
        <EmptyState icon={LineChart} text="No revenue recorded in this range yet" />
      ) : (
        <div className="mt-5 flex h-44 items-end gap-2 overflow-x-auto">
          {points.map((point) => (
            <div key={point.label} className="flex min-w-[44px] flex-1 flex-col items-center gap-1">
              <div className="flex h-36 w-full items-end justify-center gap-1">
                <div className="w-3 rounded-t bg-white/80 transition-all hover:bg-white" style={{ height: `${Math.max(2, (point.gross / max) * 100)}%` }} title={`Gross ${formatCurrency(point.gross)}`} />
                <div className="w-3 rounded-t bg-[#FF1493] transition-all hover:opacity-80" style={{ height: `${Math.max(2, (point.net / max) * 100)}%` }} title={`Net ${formatCurrency(point.net)}`} />
              </div>
              <span className="whitespace-nowrap text-[10px] font-semibold text-[#666666]">{point.label}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

const CATEGORY_DOT: Record<CategoryKey, string> = {
  streaming: 'bg-[#FF1493]',
  off_platform: 'bg-sky-400',
  subscription: 'bg-emerald-400',
};

function CategoryMixChart({ rows, active }: { rows: { row: LedgerRow; hours: number }[]; active: EarningsCategoryFilter }) {
  const totals = (['streaming', 'off_platform', 'subscription'] as CategoryKey[]).map((key) => ({
    key,
    net: rows.filter((entry) => entry.row.category === key).reduce((sum, entry) => sum + entry.row.net, 0),
  }));
  const total = totals.reduce((sum, entry) => sum + entry.net, 0);
  return (
    <section className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
      <h2 className="text-base font-bold text-white">Platform Mix</h2>
      {total <= 0 ? (
        <EmptyState icon={BarChart3} text="No net earnings in this range yet" />
      ) : (
        <div className="mt-5 space-y-3">
          <div className="flex h-3 overflow-hidden rounded-full bg-[#111111]">
            {totals.map((entry) =>
              entry.net > 0 ? (
                <div key={entry.key} className={CATEGORY_DOT[entry.key]} style={{ width: `${(entry.net / total) * 100}%` }} />
              ) : null
            )}
          </div>
          {totals.map((entry) => (
            <div key={entry.key} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 text-[#888888]">
                <span className={`h-2 w-2 rounded-full ${CATEGORY_DOT[entry.key]}`} />
                {CATEGORY_GROUP[entry.key]}
                {active === entry.key && <span className="text-xs font-semibold text-[#FF1493]">· filtered</span>}
              </span>
              <span className="font-bold text-white">
                {formatCurrency(entry.net)} <span className="ml-1 text-xs font-semibold text-[#666666]">{Math.round((entry.net / total) * 100)}%</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function ActivityChart({ activity }: { activity: { hours: number; shifts: number } }) {
  const max = Math.max(1, activity.hours, activity.shifts);
  const bars = [
    { label: 'Hours Streamed', value: activity.hours, color: 'bg-[#FF1493]' },
    { label: 'Shifts Completed', value: activity.shifts, color: 'bg-sky-400' },
  ];
  return (
    <section className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
      <h2 className="text-base font-bold text-white">Hours &amp; Activity</h2>
      <div className="mt-5 space-y-4">
        {bars.map((bar) => (
          <div key={bar.label}>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#888888]">{bar.label}</span>
              <span className="font-bold text-white">{bar.label === 'Hours Streamed' ? `${bar.value}h` : bar.value}</span>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-[#111111]">
              <div className={`h-full rounded-full transition-all ${bar.color}`} style={{ width: `${(bar.value / max) * 100}%` }} />
            </div>
          </div>
        ))}
        {activity.hours === 0 && activity.shifts === 0 && (
          <p className="text-sm leading-relaxed text-[#666666]">No booked streams in this range yet.</p>
        )}
      </div>
    </section>
  );
}

function PaidOutRollup({ ledger, paidByPlatform, total }: { ledger: LedgerRow[]; paidByPlatform: Map<string, number>; total: number }) {
  const platforms = [...paidByPlatform.entries()].sort((a, b) => b[1] - a[1]);
  return (
    <section className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-white">Paid Out Till Now</h2>
        <span className="rounded-full border border-[#FF1493]/30 bg-[#FF1493]/10 px-3 py-1 text-xs font-semibold text-[#FF1493]">
          All Platforms Combined: {formatCurrency(total)}
        </span>
      </div>
      {platforms.length === 0 ? (
        <EmptyState icon={Banknote} text="No payouts issued yet — totals appear once your agency pays you" />
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          {platforms.map(([platform, amount]) => (
            <span key={platform} className="flex items-center gap-2 rounded-full border border-white/10 bg-[#111111] px-3 py-2 text-xs font-semibold text-white">
              {platform}
              <span className="font-bold text-[#FF1493]">{formatCurrency(amount)}</span>
              <span className="text-[#666666]">{ledger.filter((row) => row.platform === platform && row.stage === 'payment_issued').length} issued</span>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

const CALENDAR_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const CALENDAR_DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

function RangeCalendarPopover({ initial, onApply, onClose }: { initial: EarningsDateRange | null; onApply: (range: EarningsDateRange | null) => void; onClose: () => void }) {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth());
  const [year, setYear] = useState(now.getFullYear());
  const [from, setFrom] = useState(initial?.from || '');
  const [to, setTo] = useState(initial?.to || '');

  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<number | null> = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];

  const isoAt = (day: number) => `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const ddmmyyyyAt = (day: number) => isoToDdMmYyyy(isoAt(day));

  const pickDay = (day: number) => {
    const picked = ddmmyyyyAt(day);
    if (!from || (from && to)) {
      setFrom(picked);
      setTo('');
    } else if (ddMmYyyyToIso(picked) < ddMmYyyyToIso(from)) {
      setTo(from);
      setFrom(picked);
    } else {
      setTo(picked);
    }
  };

  const inSelectedSpan = (day: number) => {
    if (!from || !to) return false;
    const iso = isoAt(day);
    return iso >= ddMmYyyyToIso(from) && iso <= ddMmYyyyToIso(to);
  };

  const shiftMonth = (delta: number) => {
    const next = new Date(year, month + delta, 1);
    setMonth(next.getMonth());
    setYear(next.getFullYear());
  };

  return (
    <div className="absolute left-0 top-full z-30 mt-2 w-[320px] rounded-2xl border border-white/10 bg-[#111111] p-4 shadow-2xl shadow-black/60 sm:w-[360px]">
      <div className="flex items-center justify-between">
        <button onClick={() => shiftMonth(-1)} className="flex h-10 w-10 items-center justify-center rounded-xl text-[#888888] hover:bg-black/40 hover:text-white" aria-label="Previous month"><ChevronLeft size={18} /></button>
        <p className="text-sm font-bold text-white">{CALENDAR_MONTHS[month]} {year}</p>
        <button onClick={() => shiftMonth(1)} className="flex h-10 w-10 items-center justify-center rounded-xl text-[#888888] hover:bg-black/40 hover:text-white" aria-label="Next month"><ChevronRight size={18} /></button>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {CALENDAR_DAYS.map((day) => (
          <span key={day} className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#666666]">{day}</span>
        ))}
        {cells.map((day, index) =>
          day === null ? (
            <span key={`empty-${index}`} />
          ) : (
            <button
              key={day}
              onClick={() => pickDay(day)}
              className={`h-9 rounded-lg text-sm font-semibold transition-colors ${
                (from === ddmmyyyyAt(day) || to === ddmmyyyyAt(day))
                  ? 'bg-[#FF1493] text-black'
                  : inSelectedSpan(day)
                    ? 'bg-[#FF1493]/15 text-[#FF1493]'
                    : 'text-white hover:bg-black/40'
              }`}
            >
              {day}
            </button>
          )
        )}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#888888]">From</p>
          <p className="mt-1 min-h-[44px] rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-sm font-bold text-white">{from || 'dd/mm/yyyy'}</p>
        </div>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#888888]">To</p>
          <p className="mt-1 min-h-[44px] rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-sm font-bold text-white">{to || 'dd/mm/yyyy'}</p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button onClick={() => onApply(thisWeekRange())} className="min-h-[44px] rounded-xl border border-white/10 bg-black/40 text-xs font-semibold text-[#888888] hover:text-white">This Week</button>
        <button onClick={() => onApply(thisMonthRange())} className="min-h-[44px] rounded-xl border border-white/10 bg-black/40 text-xs font-semibold text-[#888888] hover:text-white">This Month</button>
        <button onClick={() => onApply(null)} className="min-h-[44px] rounded-xl border border-white/10 bg-black/40 text-xs font-semibold text-[#888888] hover:text-white">All Time</button>
        <button onClick={() => { setFrom(''); setTo(''); onApply(null); }} className="min-h-[44px] rounded-xl border border-white/10 bg-black/40 text-xs font-semibold text-[#888888] hover:text-white">Clear</button>
      </div>
      <button
        onClick={() => onApply(from && to ? { from, to } : null)}
        disabled={!from || !to}
        className="mt-3 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#FF1493] text-sm font-bold text-black transition-opacity hover:opacity-90 disabled:opacity-40"
      >
        Apply Range
      </button>
    </div>
  );
}

function PlatformLedgerCard({ row, hours }: { row: LedgerRow; hours: number }) {
  return (
    <article className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-white">{row.platform}</h3>
          <p className="mt-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#888888]">{CATEGORY_LABEL[row.category]}</p>
        </div>
        <StagePill stage={row.stage} />
      </div>
      <p className="mt-4 text-sm font-semibold text-[#888888]">Payout Period: <span className="font-bold text-white">{periodBadge(row) || 'Select Dates'}</span></p>
      <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Figure label="Gross Revenue" value={formatCurrency(row.gross)} />
        <Figure label="Commission Split" value={`${row.modelSplitPct.toFixed(1)}%`} />
        <Figure label="Net Model Share" value={formatCurrency(row.net)} accent />
        <Figure label="Hours Streamed" value={`${hours}h`} />
      </div>
    </article>
  );
}

function Figure({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#666666]">{label}</p>
      <p className={'mt-1 text-lg font-bold ' + (accent ? 'text-[#FF1493]' : 'text-white')}>{value}</p>
    </div>
  );
}

function Tabs({ items, active, onChange }: { items: Array<{ key: string; label: string }>; active: string; onChange: (key: string) => void }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {items.map((item) => (
        <button key={item.key} onClick={() => onChange(item.key)} className={`min-h-[48px] shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors ${active === item.key ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]' : 'border-white/10 bg-[#0A0A0A] text-[#888888] hover:text-white'}`}>
          {item.label}
        </button>
      ))}
    </div>
  );
}

const READY_STAGE: PayoutStage = 'ready_for_request';

function PayoutTracker({ creatorId, ledger, method, onBack, onLedgerChanged }: { creatorId: string; ledger: LedgerRow[]; method: DisplayPayoutMethod | null; onBack: () => void; onLedgerChanged: () => void }) {
  const [requestingPlatform, setRequestingPlatform] = useState('');
  const [requestError, setRequestError] = useState('');

  const readyNet = ledger.filter((row) => row.stage === READY_STAGE).reduce((total, row) => total + row.net, 0);
  const processingNet = ledger
    .filter((row) => row.stage === 'unrequested' || row.stage === 'funds_processing' || row.stage === 'payout_requested')
    .reduce((total, row) => total + row.net, 0);
  /* Lifetime issued figure counts archived batches too, so nothing disappears
     from accounting once the agency archives a payout. */
  const issuedNet = ledger.filter((row) => row.stage === 'payment_issued').reduce((total, row) => total + row.net, 0);
  const activeRows = ledger.filter((row) => !row.archived);

  const handleRequest = async (platform: string) => {
    setRequestError('');
    setRequestingPlatform(platform);
    const saved = await requestPayout(creatorId, platform);
    setRequestingPlatform('');
    if (saved) {
      onLedgerChanged();
    } else {
      setRequestError('The payout request could not be saved. Please try again.');
    }
  };

  /* Issuing archives a batch immediately, so the issued history reads the
     archived copies too — otherwise every paid payout would vanish here. */
  const issuedRows = ledger
    .filter((row) => row.stage === 'payment_issued')
    .sort((a, b) => (b.issuedAt || '').localeCompare(a.issuedAt || ''));

  const archivedRows = ledger
    .filter((row) => row.archived)
    .sort((a, b) => (b.issuedAt || '').localeCompare(a.issuedAt || ''));

  const [lightbox, setLightbox] = useState<{ attachment: ProofAttachment; title: string } | null>(null);
  const proofBadges = (row: LedgerRow) => (
    <ProofBadges
      payment={row.proofPaymentScreenshot}
      transaction={row.proofTransactionScreenshot}
      onOpen={(attachment, title) => setLightbox({ attachment, title })}
    />
  );

  return (
    <SubViewShell title="Payout Tracker" subtitle="Every platform payout follows five simple stages — request your money the moment it is ready." onBack={onBack}>
      {requestError && (
        <p className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-300">{requestError}</p>
      )}
      <div className="grid grid-cols-3 gap-3">
        <SummaryTile label="Ready to Request" value={formatCurrency(readyNet)} accent />
        <SummaryTile label="Processing / Unrequested" value={formatCurrency(processingNet)} />
        <SummaryTile label="Total Issued" value={formatCurrency(issuedNet)} />
      </div>

      <section className="space-y-4">
        {activeRows.length === 0 ? (
          <EmptyState icon={WalletCards} text="No payout batches yet — batches appear once your agency records revenue for you" />
        ) : (
          activeRows.map((row) => <PayoutBatchCard key={row.platform + row.payoutId} row={row} requesting={requestingPlatform === row.platform} onRequest={() => handleRequest(row.platform)} />)
        )}
      </section>

      <section className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF1493]/15 text-[#FF1493]"><Banknote size={19} /></span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#888888]">Saved payout method</p>
            <p className="mt-1 text-base font-bold text-white">{method ? method.method : 'No payout method added yet'}</p>
            {method?.detail && <p className="mt-1 break-words text-sm text-[#888888]">{method.detail}</p>}
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold text-white">Issued Payouts</h2>
        {issuedRows.length === 0 ? (
          <EmptyState icon={WalletCards} text="No payouts issued yet" />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-white/10">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 bg-[#111111]">
                  {['Platform', 'Period', 'Gross', 'Net Amount Paid', 'Requested', 'Issued', 'Payment Method', 'Receipt ID', 'Proof'].map((header) => (
                    <th key={header} className="px-4 py-3 text-[11px] font-bold uppercase tracking-[0.12em] text-[#888888]">{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {issuedRows.map((row) => (
                  <tr key={row.platform + row.payoutId} className="border-b border-white/5 last:border-0">
                    <td className="px-4 py-3 font-bold text-white">{row.platform}</td>
                    <td className="px-4 py-3 text-[#888888]">{periodBadge(row) || 'Select Dates'}</td>
                    <td className="px-4 py-3 text-white">{formatCurrency(row.gross)}</td>
                    <td className="px-4 py-3 font-bold text-[#FF1493]">{formatCurrency(row.net)}</td>
                    <td className="px-4 py-3 text-[#888888]">{row.requestedAt || '—'}</td>
                    <td className="px-4 py-3 text-[#888888]">{row.issuedAt || '—'}</td>
                    <td className="px-4 py-3 text-[#888888]">{method ? method.method : '—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#888888]">{row.receiptId || '—'}</td>
                    <td className="px-4 py-3">{proofBadges(row)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-white">Archived Payouts</h2>
          <span className="rounded-full border border-white/10 bg-[#111111] px-3 py-1 text-xs font-semibold text-[#888888]">
            {archivedRows.length} archived
          </span>
        </div>
        <p className="mb-3 text-sm leading-relaxed text-[#666666]">Payouts your agency has closed and archived. They stay here for your records and still count toward your lifetime totals.</p>
        {archivedRows.length === 0 ? (
          <EmptyState icon={WalletCards} text="No archived payouts yet" />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-white/10">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 bg-[#111111]">
                  {['Platform', 'Period', 'Gross', 'Split', 'Net Amount', 'Requested', 'Issued', 'Payment Method', 'Receipt ID', 'Proof', 'Status'].map((header) => (
                    <th key={header} className="px-4 py-3 text-[11px] font-bold uppercase tracking-[0.12em] text-[#888888]">{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {archivedRows.map((row) => (
                  <tr key={row.platform + row.payoutId} className="border-b border-white/5 last:border-0">
                    <td className="px-4 py-3 font-bold text-white">{row.platform}</td>
                    <td className="px-4 py-3 text-[#888888]">{periodBadge(row) || 'Select Dates'}</td>
                    <td className="px-4 py-3 text-white">{formatCurrency(row.gross)}</td>
                    <td className="px-4 py-3 text-[#888888]">{row.modelSplitPct.toFixed(1)}%</td>
                    <td className="px-4 py-3 font-bold text-[#FF1493]">{formatCurrency(row.net)}</td>
                    <td className="px-4 py-3 text-[#888888]">{row.requestedAt || '—'}</td>
                    <td className="px-4 py-3 text-[#888888]">{row.issuedAt || '—'}</td>
                    <td className="px-4 py-3 text-[#888888]">{method ? method.method : '—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#888888]">{row.receiptId || '—'}</td>
                    <td className="px-4 py-3">{proofBadges(row)}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border border-white/10 bg-black/40 px-3 py-1 text-xs font-semibold text-[#888888]">Archived</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {lightbox && (
        <ProofLightbox
          attachment={lightbox.attachment}
          title={lightbox.title}
          onClose={() => setLightbox(null)}
        />
      )}
    </SubViewShell>
  );
}

function SummaryTile({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0A0A0A] p-4">
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#888888]">{label}</p>
      <p className={'mt-2 truncate text-lg font-bold sm:text-xl ' + (accent ? 'text-[#FF1493]' : 'text-white')}>{value}</p>
    </div>
  );
}

function PayoutBatchCard({ row, requesting, onRequest }: { row: LedgerRow; requesting: boolean; onRequest: () => void }) {
  const currentIndex = Math.max(PAYOUT_STAGES.indexOf(row.stage), 0);
  const agencyKeep = Math.max(0, 100 - row.modelSplitPct);
  return (
    <article className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-white">{row.platform} <span className="text-sm font-semibold text-[#888888]">· {CATEGORY_LABEL[row.category]}</span></h3>
          <p className="mt-1 text-sm font-semibold text-[#888888]">Payout Period: <span className="font-bold text-white">{periodBadge(row) || 'Select Dates'}</span></p>
        </div>
        <StagePill stage={row.stage} />
      </div>

      <div className="mt-5 space-y-2 rounded-xl border border-white/10 bg-[#111111] p-4">
        <div className="flex items-center justify-between gap-4 text-sm">
          <span className="text-[#888888]">Gross</span>
          <span className="font-bold text-white">{formatCurrency(row.gross)}</span>
        </div>
        <div className="flex items-center justify-between gap-4 text-sm">
          <span className="text-[#888888]">Your Split ({row.modelSplitPct.toFixed(1)}%)</span>
          <span className="font-bold text-white">{formatCurrency(row.net)}</span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-white/10 pt-2">
          <span className="text-sm font-bold text-white">Net Payout You Will Receive</span>
          <span className="text-lg font-bold text-[#FF1493]">{formatCurrency(row.net)}</span>
        </div>
        {agencyKeep > 0 && <p className="text-xs text-[#666666]">Agency commission ({agencyKeep.toFixed(1)}%) is deducted before your net payout.</p>}
      </div>

      <div className="mt-5 grid grid-cols-5 gap-2">
        {PAYOUT_STAGES.map((stage, index) => (
          <div key={stage} className="relative text-center">
            <div className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${index < currentIndex ? 'bg-emerald-400/20 text-emerald-300' : index === currentIndex ? 'bg-[#FF1493] text-black' : 'border border-white/15 bg-[#111111] text-[#666666]'}`}>
              {index < currentIndex ? <Check size={17} /> : index + 1}
            </div>
            <p className={`mt-2 text-[10px] leading-tight sm:text-xs ${index === currentIndex ? 'font-semibold text-[#FF1493]' : 'text-[#666666]'}`}>
              {index + 1}. {STAGE_LABELS[stage]}
            </p>
            {index < PAYOUT_STAGES.length - 1 && <span className="absolute left-[calc(50%+20px)] right-[calc(-50%+20px)] top-4 h-px bg-white/10" />}
          </div>
        ))}
      </div>

      {row.stage === READY_STAGE ? (
        <button onClick={onRequest} disabled={requesting} className="mt-5 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#FF1493] text-sm font-bold text-black transition-opacity hover:opacity-90 disabled:opacity-50">
          <Wallet size={18} />
          {requesting ? 'Sending request…' : `Request Payout (${formatCurrency(row.net)})`}
        </button>
      ) : row.stage === 'payout_requested' ? (
        <p className="mt-5 rounded-xl border border-[#FF1493]/30 bg-[#FF1493]/10 px-4 py-3 text-sm text-[#FF1493]">Payout requested{row.requestedAt ? ` on ${row.requestedAt}` : ''} — your agency will review and issue payment.</p>
      ) : row.stage === 'payment_issued' ? (
        <p className="mt-5 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-300">Payment issued{row.issuedAt ? ` on ${row.issuedAt}` : ''} — see the Issued Payouts history below.</p>
      ) : (
        <p className="mt-5 rounded-xl border border-white/10 bg-[#111111] px-4 py-3 text-sm text-[#888888]">{STAGE_LABELS[row.stage]} — the Request Payout button unlocks once your agency marks the funds ready.</p>
      )}
    </article>
  );
}

function ActivityView({ activity, onBack }: { activity: { streamingHours: number; shiftsCompleted: number; offPlatformActivity: number; subscriptionActivity: number }; onBack: () => void }) {
  return (
    <SubViewShell title="Stream & Activity Stats" subtitle="Real hours and activity pulled from your streaming schedule and content vaults. Figures stay at zero until activity is recorded." onBack={onBack}>
      <section>
        <h2 className="mb-3 text-lg font-bold text-white">Streaming Hours &amp; Shifts</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <ActivityCard icon={Clock3} label="Hours Streamed" value={`${activity.streamingHours}h`} explanation="Total booked stream hours from your schedule and personal bookings." />
          <ActivityCard icon={Check} label="Shifts Completed" value={String(activity.shiftsCompleted)} explanation="Streaming shifts booked by your agency plus your own bookings." />
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-lg font-bold text-white">Off-Platform &amp; Subscription Activity</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <ActivityCard icon={HeartPulse} label="Off-Platform Activity" value={String(activity.offPlatformActivity)} explanation="Items in your Off-Platform vault and live updates." />
          <ActivityCard icon={CircleDollarSign} label="Subscription Activity" value={String(activity.subscriptionActivity)} explanation="Items in your Subscription vault plus custom fan orders." />
        </div>
      </section>
    </SubViewShell>
  );
}

function ActivityCard({ icon: Icon, label, value, explanation }: { icon: typeof Clock3; label: string; value: string; explanation: string }) {
  return (
    <article className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF1493]/15 text-[#FF1493]"><Icon size={19} /></span>
      <p className="mt-4 text-sm text-[#888888]">{label}</p>
      <p className="mt-1 text-2xl font-bold text-white">{value}</p>
      <p className="mt-3 text-sm leading-relaxed text-[#666666]">{explanation}</p>
    </article>
  );
}

function GoalsView({ goals, netTotal, hours, onBack, onSave }: { goals: PersonalGoal[]; netTotal: number; hours: number; onBack: () => void; onSave: (goals: PersonalGoal[]) => void }) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [type, setType] = useState<GoalType>(GOAL_TYPES[0]);
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const currentFor = (goal: PersonalGoal) => (goal.type === 'Weekly Stream Hours Goal' ? hours : netTotal);
  const save = () => {
    const numericTarget = Number(target);
    if (!title.trim() || !Number.isFinite(numericTarget) || numericTarget <= 0) return;
    const nextGoal: PersonalGoal = { id: editingId ?? newId(), type, title: title.trim(), target: numericTarget, unit: type === 'Weekly Stream Hours Goal' ? 'hours' : '$', createdAt: new Date().toISOString() };
    onSave(editingId ? goals.map((goal) => (goal.id === editingId ? nextGoal : goal)) : [nextGoal, ...goals]);
    setAdding(false);
    setEditingId(null);
    setTitle('');
    setTarget('');
  };
  const edit = (goal: PersonalGoal) => {
    setEditingId(goal.id);
    setType(goal.type);
    setTitle(goal.title);
    setTarget(String(goal.target));
    setAdding(true);
  };
  return (
    <SubViewShell
      title="My Goals & Milestones"
      subtitle="Set personal targets for income, hours, or savings and check progress against your real earnings."
      onBack={onBack}
      action={
        <button onClick={() => { setEditingId(null); setTitle(''); setTarget(''); setType(GOAL_TYPES[0]); setAdding((value) => !value); }} className="flex min-h-[50px] items-center gap-2 rounded-xl bg-[#FF1493] px-4 text-sm font-bold text-black">
          <Plus size={17} /> Set a Goal
        </button>
      }
    >
      {adding && (
        <div className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField label="Goal type" value={type} options={GOAL_TYPES} onChange={(value) => setType(value as GoalType)} />
            <Field label="Goal title" value={title} onChange={setTitle} placeholder="A target to work toward" />
          </div>
          <Field label={type === 'Weekly Stream Hours Goal' ? 'Target hours' : 'Target amount'} value={target} onChange={setTarget} placeholder={type === 'Weekly Stream Hours Goal' ? 'Example: 20' : 'Example: 500'} type="number" />
          <button onClick={save} disabled={!title.trim() || !target || Number(target) <= 0} className="mt-4 min-h-[50px] rounded-xl bg-[#FF1493] px-5 text-sm font-bold text-black disabled:opacity-40">
            {editingId ? 'Save Changes' : 'Save Goal'}
          </button>
        </div>
      )}
      {goals.length === 0 ? (
        <EmptyState icon={Goal} text="No personal goals set yet" />
      ) : (
        <div className="space-y-3">
          {goals.map((goal) => {
            const current = currentFor(goal);
            const progress = Math.min(100, Math.round((current / goal.target) * 100));
            return (
              <article key={goal.id} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="rounded-full border border-[#FF1493]/30 bg-[#FF1493]/10 px-2 py-1 text-xs font-semibold text-[#FF1493]">{goal.type}</span>
                    <h2 className="mt-3 text-base font-bold text-white">{goal.title}</h2>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => edit(goal)} className="rounded-xl p-2 text-[#888888] hover:text-white" aria-label="Edit goal"><Pencil size={16} /></button>
                    <button onClick={() => onSave(goals.filter((entry) => entry.id !== goal.id))} className="rounded-xl p-2 text-[#888888] hover:text-red-300" aria-label="Delete goal"><Trash2 size={16} /></button>
                  </div>
                </div>
                <div className="mt-5 flex items-center justify-between text-sm">
                  <span className="text-[#888888]">{goal.unit === '$' ? formatCurrency(current) : `${current}h`} of {goal.unit === '$' ? formatCurrency(goal.target) : `${goal.target}h`}</span>
                  <span className="font-bold text-[#FF1493]">{progress}%</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#111111]">
                  <div className="h-full rounded-full bg-[#FF1493] transition-all" style={{ width: `${progress}%` }} />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </SubViewShell>
  );
}

function NotesView({ notes, onBack, onSave }: { notes: StatisticsNote[]; onBack: () => void; onSave: (notes: StatisticsNote[]) => void }) {
  const [active, setActive] = useState<StatisticsNoteCategory>(NOTE_CATEGORIES[0]);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const visible = notes.filter((note) => note.category === active);
  const add = () => {
    if (!title.trim() || !body.trim()) return;
    onSave([{ id: newId(), category: active, title: title.trim(), body: body.trim(), createdAt: new Date().toISOString() }, ...notes]);
    setTitle('');
    setBody('');
    setAdding(false);
  };
  return (
    <SubViewShell
      title="Earnings Notes"
      subtitle="Keep questions for your manager, split reminders, and payout notes organized by category."
      onBack={onBack}
      action={
        <button onClick={() => setAdding((value) => !value)} className="flex min-h-[50px] items-center gap-2 rounded-xl bg-[#FF1493] px-4 text-sm font-bold text-black">
          <Plus size={17} /> Add Note
        </button>
      }
    >
      <Tabs items={NOTE_CATEGORIES.map((c) => ({ key: c, label: c }))} active={active} onChange={(value) => setActive(value as StatisticsNoteCategory)} />
      {adding && (
        <div className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
          <Field label="Note title" value={title} onChange={setTitle} placeholder="A question to remember" />
          <label className="mt-4 block text-sm font-semibold text-white">
            Details
            <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={4} placeholder="Write the note here" className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#111111] p-3 text-base font-normal text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]" />
          </label>
          <button onClick={add} disabled={!title.trim() || !body.trim()} className="mt-4 min-h-[50px] rounded-xl bg-[#FF1493] px-5 text-sm font-bold text-black disabled:opacity-40">Save Note</button>
        </div>
      )}
      {visible.length === 0 ? (
        <EmptyState icon={FileText} text="No notes added yet" />
      ) : (
        <div className="space-y-3">
          {visible.map((note) => (
            <article key={note.id} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-white">{note.title}</h2>
                  <p className="mt-2 whitespace-pre-wrap text-base leading-relaxed text-[#888888]">{note.body}</p>
                  <p className="mt-3 text-xs text-[#666666]">{new Date(note.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                </div>
                <button onClick={() => onSave(notes.filter((entry) => entry.id !== note.id))} className="rounded-xl p-2 text-[#888888] hover:text-red-300" aria-label="Delete note"><Trash2 size={17} /></button>
              </div>
            </article>
          ))}
        </div>
      )}
    </SubViewShell>
  );
}

function Field({ label, value, onChange, placeholder, type = 'text' }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; type?: 'text' | 'number' }) {
  return (
    <label className="mt-4 block text-sm font-semibold text-white">
      {label}
      <input type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} min={type === 'number' ? 0 : undefined} className="mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]" />
    </label>
  );
}

function SelectField({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return (
    <label className="text-sm font-semibold text-white">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className="mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal text-white outline-none focus:border-[#FF1493]">
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

function EmptyState({ icon: Icon, text }: { icon: typeof WalletCards; text: string }) {
  if (!text) return null;
  return (
    <div className="flex min-h-[150px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-[#0A0A0A] p-8 text-center">
      <Icon size={25} className="text-[#FF1493]" />
      <p className="mt-3 text-base leading-relaxed text-[#888888]">{text}</p>
    </div>
  );
}
