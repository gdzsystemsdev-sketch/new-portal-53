import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Check, SquareCheck as CheckSquare, ChevronDown, Copy, Download, Eye, EyeOff, FileText, FolderDown, FolderOpen, Heart, Image as ImageIcon, KeyRound, Lightbulb, MessageCircle, Music, PhoneCall, Play, Search, Square, SquareTerminal as TerminalSquare, Trash2, UserPlus, Users, Video, Wallet, ChartLine as LineChart, X } from 'lucide-react';
import { safeArr, safeObj, safeTrim } from '@/lib/strings';
import { subscribe } from '@/lib/snapshotStore';
import { resolveBookingRequest } from '@/lib/modelStreaming';
import { deleteModel } from '@/lib/creatorStore';
import DeleteModelModal from '@/components/DeleteModelModal';
import UpdatesCard from '@/components/UpdatesCard';
import StreamIdeasCard from '@/components/StreamIdeasCard';
import ScriptsPpvCard from '@/components/ScriptsPpvCard';
import PromoIdeasCard from '@/components/PromoIdeasCard';
import OrdersCard from '@/components/OrdersCard';
import NotesCard from '@/components/NotesCard';
import PlatformsCategoriesCard, { visiblePlatformRows } from '@/components/PlatformsCategoriesCard';
import { loadAllSections, UPDATE_SECTIONS } from '@/lib/modelUpdates';
import PayoutMethodDetails from '@/components/payouts/PayoutMethodDetails';
import type { PayoutMethodConfig } from '@/lib/payoutMethod';
import {
  buildOverview,
  loadRoster,
  totalsFor,
  uploadedItemCount,
  bookmarkTitles,
  buildVault,
  downloadVaultItem,
  downloadFolderMetadata,
  formatCurrency,
  FOLDER_TITLE,
  type ModelOverview,
  type OverviewCreator,
  type VaultItem,
  type VaultCategory,
  type VaultKind,
  type DownloadResult,
  loadAdminRevenueEntries,
  competitionTitle,
  collectRawModelRecord,
  pruneForDisplay,
} from '@/lib/modelOverview';
import { loadAllAgencyIdeas } from '@/lib/streamIdeas';
import { loadAllScripts } from '@/lib/scriptsPpv';
import OffPlatformTemplateCard from '@/components/OffPlatformTemplateCard';
import { platformRosterForModel } from '@/lib/platformStore';
import { loadPlaybookEntries } from '@/lib/offPlatformPlaybook';
import { loadPromoIdeas } from '@/lib/promoIdeas';
import { loadNotes, loadOrders } from '@/lib/modelSubscriptions';

const ACCENT = '#FF1493';

/* ---------- Formatting helpers ---------- */

function formatStamp(value: unknown): string {
  const raw = safeTrim(value);
  if (!raw) return '';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw.slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, '0');
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes());
}

function latestStamp(values: unknown[]): string {
  const stamps = values.map((v) => safeTrim(v)).filter(Boolean).sort();
  return stamps.length ? formatStamp(stamps[stamps.length - 1]) : '';
}

function itemsLabel(count: number): string {
  return count + (count === 1 ? ' item' : ' items');
}

/* ---------- Small shared pieces ---------- */

function Pill({ text, tone = 'neutral' }: { text: string; tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'accent' }) {
  const tones: Record<string, string> = {
    neutral: 'border-white/15 bg-white/5 text-[#888888]',
    good: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
    warn: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
    bad: 'border-red-400/30 bg-red-400/10 text-red-300',
    accent: 'border-[#FF1493]/40 bg-[#FF1493]/10 text-[#FF1493]',
  };
  return <span className={'inline-block rounded-full border px-2.5 py-0.5 text-xs ' + tones[tone]}>{text}</span>;
}

type IconType = React.ComponentType<{ size?: number | string; className?: string; style?: React.CSSProperties }>;

function Accordion(props: {
  id: string;
  title: string;
  subtitle: string;
  icon: IconType;
  count: number;
  countLabel?: string;
  lastUpdated: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const Icon = props.icon;
  return (
    <section id={props.id} className="scroll-mt-24 overflow-hidden rounded-2xl border border-white/10 bg-[#0A0A0A]">
      <button
        onClick={props.onToggle}
        aria-expanded={props.open}
        className="flex w-full items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-white/[0.03] sm:px-6"
      >
        <Icon size={18} style={{ color: ACCENT }} className="shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold tracking-tight text-white sm:text-lg">{props.title}</span>
          <span className="mt-0.5 block truncate text-xs text-[#888888]">{props.subtitle}</span>
        </span>
        <span className="shrink-0 rounded-full border border-[#FF1493]/40 bg-[#FF1493]/10 px-2.5 py-0.5 text-xs font-medium text-[#FF1493]">
          {props.countLabel ?? itemsLabel(props.count)}
        </span>
        <span className="hidden shrink-0 text-xs text-[#888888] lg:block">
          {props.lastUpdated ? 'Updated ' + props.lastUpdated : 'No updates yet'}
        </span>
        <ChevronDown
          size={17}
          className={'shrink-0 text-[#888888] transition-transform duration-300 ' + (props.open ? 'rotate-180' : '')}
        />
      </button>
      {props.open && <div className="border-t border-white/10 px-5 py-5 sm:px-6">{props.children}</div>}
    </section>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-white/5 bg-black/40 p-4">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide" style={{ color: ACCENT }}>
        {title}
      </p>
      {children}
    </div>
  );
}

function FieldRow({ label, value }: { label: string; value: string | number | boolean }) {
  const display =
    typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value).trim() === '' ? 'Not submitted yet' : String(value);
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-white/5 py-2 last:border-0">
      <span className="shrink-0 text-xs text-[#888888]">{label}</span>
      <span className={'text-right text-sm ' + (display === 'Not submitted yet' ? 'text-[#666666]' : 'font-medium text-white')}>
        {display}
      </span>
    </div>
  );
}

function EmptyNote({ text }: { text: string }) {
  return <p className="rounded-lg border border-white/5 bg-black/40 px-4 py-3 text-sm text-[#666666]">{text}</p>;
}

function ScrollArea({ children }: { children: React.ReactNode }) {
  return <div className="max-h-[520px] space-y-2 overflow-y-auto pr-1">{children}</div>;
}

function SecretValue({ value }: { value: string }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  if (!value || value === '—') return <span className="text-sm text-[#666666]">Not submitted yet</span>;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable
    }
  };
  return (
    <span className="inline-flex items-center gap-2">
      <span className="font-mono text-sm text-white">{shown ? value : '••••••••'}</span>
      <button onClick={() => setShown((prev) => !prev)} className="rounded p-1 text-[#888888] transition-colors hover:text-white" aria-label={shown ? 'Hide password' : 'Show password'}>
        {shown ? <EyeOff size={13} /> : <Eye size={13} />}
      </button>
      <button onClick={copy} className="rounded p-1 text-[#888888] transition-colors hover:text-white" aria-label="Copy password">
        {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
      </button>
    </span>
  );
}

const STATUS_TONE: Record<string, 'neutral' | 'good' | 'warn' | 'bad'> = {
  Active: 'good',
  'Pending Setup': 'warn',
  'Needs Verification': 'bad',
  Verified: 'good',
  Pending: 'warn',
  'Not Started': 'neutral',
  Upcoming: 'warn',
  Completed: 'good',
  Cancelled: 'bad',
};

const SECTION_IDS = ['platforms', 'updates', 'stream-ideas', 'subscriptions', 'off-platform-briefs', 'vault', 'profile', 'streaming', 'offplatform', 'stats', 'notes', 'onboarding', 'raw'];

/* ---------- Page ---------- */

export default function ModelOverview() {
  const navigate = useNavigate();
  const params = useParams();
  const routeId = safeTrim(params.creatorId);
  const [roster, setRoster] = useState<OverviewCreator[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [overview, setOverview] = useState<ModelOverview | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    setRoster(loadRoster());
  }, []);

  useEffect(() => {
    if (!selectedId && routeId) setSelectedId(routeId);
  }, [routeId, selectedId]);

  // Live sync: rebuild the overview whenever any snapshot key changes, and
  // whenever another tab writes to localStorage.
  useEffect(() => {
    if (!selectedId) {
      setOverview(null);
      return;
    }
    let frame = 0;
    const rebuild = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => setOverview(buildOverview(selectedId)));
    };
    rebuild();
    const unsubscribe = subscribe(rebuild);
    const onStorage = (event: StorageEvent) => {
      if (event.key && event.key.startsWith('minicookies_')) rebuild();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.cancelAnimationFrame(frame);
      unsubscribe();
      window.removeEventListener('storage', onStorage);
    };
  }, [selectedId]);

  const creator = roster.find((entry) => entry.id === selectedId) ?? null;

  const handleDelete = async () => {
    if (!creator) return;
    setDeleteBusy(true);
    try {
      await deleteModel(creator.id);
      navigate('/dashboard');
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#000000' }}>
      <button
        onClick={() => navigate('/dashboard')}
        className="mb-6 inline-flex items-center gap-2 text-sm text-[#888888] transition-colors hover:text-white"
      >
        <ArrowLeft size={15} /> Back to Dashboard
      </button>

      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">
            Model Overview <span style={{ color: ACCENT }}>.</span>
          </h1>
          <p className="mt-2 text-sm text-[#888888]">
            A live, read-only snapshot of everything a model has submitted across their portal.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <select
            value={selectedId}
            onChange={(e) => {
              const id = safeTrim(e.target.value);
              setSelectedId(id);
              navigate(id ? '/model-overview/' + id : '/model-overview', { replace: true });
            }}
            className={
              'w-full appearance-none rounded-lg border border-white/10 bg-black/50 px-3 py-2.5 text-sm outline-none transition-colors focus:border-[#FF1493]/60 ' +
              (selectedId ? 'text-white' : 'text-[#888888]')
            }
          >
            <option value="" className="bg-[#111111]">Select a model…</option>
            {roster.map((entry) => (
              <option key={entry.id} value={entry.id} className="bg-[#111111]">
                {entry.name || entry.handle || entry.id}
              </option>
            ))}
          </select>
          <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#888888]" />
        </div>
      </div>

      {!selectedId ? (
        <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-[#0A0A0A]">
          <Users size={28} className="text-[#444444]" />
          <p className="text-sm text-[#888888]">Pick a model above to see their full submitted profile.</p>
        </div>
      ) : !creator ? (
        <div className="flex min-h-[280px] items-center justify-center rounded-2xl border border-white/10 bg-[#0A0A0A]">
          <p className="text-sm text-[#888888]">This model is no longer on the roster.</p>
        </div>
      ) : !overview ? null : (
        <OverviewBody creator={creator} overview={overview} onRequestDelete={() => setDeleteOpen(true)} />
      )}

      {deleteOpen && creator && (
        <DeleteModelModal
          modelName={creator.name}
          busy={deleteBusy}
          onConfirm={handleDelete}
          onClose={() => setDeleteOpen(false)}
        />
      )}
    </div>
  );
}

function countSubmitted(values: unknown[]): number {
  return values.filter((v) => {
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'boolean') return v;
    return safeTrim(v) !== '';
  }).length;
}

function OverviewBody({
  creator,
  overview,
  onRequestDelete,
}: {
  creator: OverviewCreator;
  overview: ModelOverview;
  onRequestDelete: () => void;
}) {
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());

  const toggle = (id: string) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const jump = (id: string) => {
    setOpenIds((prev) => new Set(prev).add(id));
    window.requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const { gross, net } = totalsFor(overview);
  const platformRows = visiblePlatformRows(creator.id).filter(
    (row) => (overview.metrics.find((metric) => metric.platform === row.name)?.status ?? 'No activity') === 'Active'
  );
  const activeMetrics = platformRows.length;
  const revenueEntries = loadAdminRevenueEntries(creator.id);
  const updateNotes = loadAllSections(creator.id);
  const updateCount = UPDATE_SECTIONS.reduce((sum, section) => sum + updateNotes[section].length, 0);
  const streamIdeaCount = Object.values(loadAllAgencyIdeas(creator.id)).reduce((sum, list) => sum + list.length, 0) +
    overview.streamIdeas.length;
  const scriptEntries = loadAllScripts(creator.id);
  const promoEntries = loadPromoIdeas(creator.id);
  const subOrders = loadOrders(creator.id);
  const subNotes = loadNotes(creator.id);
  const subCount = scriptEntries.length + promoEntries.length + subOrders.length + subNotes.length;
  const offPlatformBriefCount = platformRosterForModel(creator.id, 'off_platform').reduce(
    (sum, platform) =>
      sum + ['orders', 'scripts', 'promo'].reduce(
        (sub, kind) => sub + loadPlaybookEntries(creator.id, platform, kind as 'orders' | 'scripts' | 'promo').length,
        0
      ),
    0
  );
  const subStamp = latestStamp([
    ...scriptEntries.flatMap((entry) => [entry.createdAt, entry.updatedAt]),
    ...promoEntries.flatMap((idea) => [idea.createdAt, idea.updatedAt]),
    ...subOrders.map((order) => order.created_at),
    ...subNotes.map((note) => note.created_at),
  ]);
  const rawRecord = collectRawModelRecord(creator.id);
  const rawRowCount = rawRecord.tables.reduce((sum, entry) => sum + entry.matched, 0);
  const rawStamp = latestStamp(
    rawRecord.tables.flatMap((entry) => entry.rows.flatMap((row) => [safeObj(row).created_at, safeObj(row).updated_at]))
  );
  const vault = buildVault(overview);
  const vaultCount = vault.reduce((sum, platform) => sum + platform.itemCount, 0);
  const vaultStamp = latestStamp(vault.flatMap((platform) => platform.folders.flatMap((folder) => folder.items.map((item) => item.createdAt))));

  const streamStamp = latestStamp([
    ...overview.bookings.flatMap((b) => [b.updated_at, b.created_at]),
    ...overview.streamContent.map((c) => c.created_at),
  ]);
  const pendingRequests = overview.bookings.filter((b) => b.request !== null);
  const statsStamp = latestStamp([
    ...overview.statPayouts.map((p) => p.issuedAt),
    ...overview.goals.map((g) => g.createdAt),
    ...overview.statNotes.map((n) => n.createdAt),
    ...revenueEntries.map((e) => e.entry_date),
  ]);
  const notesStamp = latestStamp([
    ...overview.statNotes.map((n) => n.createdAt),
    ...overview.compNotes.map((n) => n.created_at),
    ...overview.meetings.flatMap((m) => [m.updated_at, m.created_at]),
    ...overview.logins.map((l) => l.created_at),
    ...overview.verifications.map((v) => v.created_at),
    ...overview.securityNotes.map((n) => n.created_at),
  ]);

  const profileCount = countSubmitted([
    overview.profile.stageName || overview.streamInfo.stageName,
    overview.profile.preferredHandle,
    overview.profile.country || overview.onboarding?.country,
    overview.profile.timezone || overview.streamInfo.timezone,
    overview.profile.languages || overview.streamInfo.languages,
    [overview.profile.contactApp, overview.profile.contactHandle].filter(Boolean).join(' '),
    overview.streamInfo.vibeTags,
    overview.payout.method || overview.payoutMethodSummary?.method,
    overview.payout.accountHolder,
    overview.payout.destination || overview.payoutMethodSummary?.detail,
    overview.payout.currency,
    overview.equipment.device,
    overview.equipment.cameraMic,
    overview.equipment.internet,
    overview.equipment.lighting,
    overview.equipment.roomVibe,
    overview.equipment.roomNotes,
    overview.equipment.toys,
    overview.space.tech,
    overview.space.toys,
    overview.space.room,
    overview.space.outfits,
    overview.space.roomNotes,
    overview.privacy.blockedRegions,
    overview.privacy.boundaries,
    overview.privacy.privacyNotes,
  ]);

  const onboardingCount = overview.onboarding
    ? countSubmitted([
        overview.onboarding.setupPath,
        overview.onboarding.stageName,
        overview.onboarding.handle,
        overview.onboarding.country,
        overview.onboarding.geoRegions,
        overview.onboarding.streamingPlatforms,
        overview.onboarding.subscriptionPlatforms,
        overview.onboarding.idDocumentFront,
        overview.onboarding.idDocumentBack,
        overview.onboarding.verificationSelfie,
        overview.onboarding.photoCount > 0,
        overview.onboarding.videoCount > 0,
        overview.onboarding.bookedDays,
      ])
    : 0;

  const notesCount =
    overview.statNotes.length +
    overview.compNotes.length +
    overview.streamIdeas.length +
    overview.meetings.length +
    overview.logins.length +
    overview.verifications.length +
    overview.securityNotes.length +
    overview.bookmarks.length +
    overview.downloads.length;

  const kpis = [
    { label: 'GROSS EARNINGS', value: formatCurrency(gross) },
    { label: 'NET EARNINGS', value: formatCurrency(net) },
    { label: 'HOURS STREAMED', value: overview.activity.streamingHours + 'h' },
    { label: 'BOOKED SHIFTS', value: String(overview.bookings.length) },
    { label: 'UPLOADED ITEMS', value: String(uploadedItemCount(overview)) },
    { label: 'PAYOUT STATUS', value: overview.adminPayoutStatus },
  ];

  return (
    <div className="space-y-6" style={{ backgroundColor: '#000000' }}>
      {/* ---------- Identity, badges, KPIs ---------- */}
      <section className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-6">
        <div className="flex flex-wrap items-center gap-4">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-xl text-lg font-semibold"
            style={{ backgroundColor: ACCENT + '26', color: ACCENT }}
          >
            {(creator.name || '?').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-semibold text-white">{creator.name || 'Unnamed model'}</p>
            <p className="truncate text-xs text-[#888888]">
              {creator.handle || 'no handle'} · {creator.email || 'no email'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Pill text={creator.stage} tone={creator.stage === 'Active' ? 'good' : creator.stage === 'Paused' ? 'bad' : 'warn'} />
            <Pill text={'Onboarding ' + creator.progress + '%'} tone="accent" />
            <button
              onClick={onRequestDelete}
              className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-0.5 text-xs text-red-400 transition-colors hover:border-red-500/60"
            >
              <Trash2 size={12} /> Delete Model
            </button>
          </div>
        </div>
        <div className="mt-4">
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full transition-all" style={{ width: creator.progress + '%', backgroundColor: ACCENT }} />
          </div>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {kpis.map((kpi) => (
            <div key={kpi.label} className="rounded-xl border border-white/5 bg-black/40 p-4">
              <p className="text-[10px] tracking-wide text-[#888888]">{kpi.label}</p>
              <p className="mt-1.5 truncate text-lg font-semibold text-white">{kpi.value}</p>
            </div>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {[
            ['platforms', 'Platforms'],
            ['updates', 'Updates'],
            ['stream-ideas', 'Stream Ideas'],
            ['subscriptions', 'OnlyFans & Subscriptions'],
            ['off-platform-briefs', 'Off-Platform'],
            ['vault', 'Content Vault'],
            ['profile', 'Profile & Gear'],
            ['streaming', 'Streaming'],
            ['offplatform', 'Off-Platform'],
            ['subscriptions', 'Subscriptions'],
            ['stats', 'Stats & Payouts'],
            ['notes', 'Notes & Credentials'],
            ['onboarding', 'Onboarding'],
            ['raw', 'Raw Record'],
          ].map(([id, label]) => (
            <button
              key={id}
              onClick={() => jump(id)}
              className="rounded-full border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-[#888888] transition-colors hover:border-[#FF1493]/40 hover:text-white"
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* ---------- Expand / Collapse All ---------- */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-[#888888]">
          {openIds.size} of {SECTION_IDS.length} sections expanded
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => setOpenIds(new Set(SECTION_IDS))}
            className="rounded-lg border border-[#FF1493]/40 bg-[#FF1493]/10 px-3 py-1.5 text-xs font-medium text-[#FF1493] transition-opacity hover:opacity-85"
          >
            Expand All
          </button>
          <button
            onClick={() => setOpenIds(new Set())}
            className="rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-[#888888] transition-colors hover:text-white"
          >
            Collapse All
          </button>
        </div>
      </div>

      <Accordion
        id="platforms"
        title="Platforms & Categories"
        subtitle="Active platforms across streaming, off-platform, and subscriptions"
        icon={LineChart}
        count={activeMetrics}
        countLabel={activeMetrics + ' active'}
        lastUpdated=""
        open={openIds.has('platforms')}
        onToggle={() => toggle('platforms')}
      >
        <PlatformsCategoriesCard creatorId={creator.id} />
      </Accordion>

      <Accordion
        id="updates"
        title="Updates & Briefings"
        subtitle="Admin-authored briefings shown in the model's portal"
        icon={MessageCircle}
        count={updateCount}
        lastUpdated={latestStamp(UPDATE_SECTIONS.flatMap((section) => updateNotes[section].map((note) => note.updatedAt)))}
        open={openIds.has('updates')}
        onToggle={() => toggle('updates')}
      >
        <UpdatesCard creatorId={creator.id} />
      </Accordion>

      <Accordion
        id="stream-ideas"
        title="Stream Ideas"
        subtitle="Send ideas to this model's Stream Ideas page across the three portal categories"
        icon={Lightbulb}
        count={streamIdeaCount}
        countLabel={streamIdeaCount + ' ideas'}
        lastUpdated=""
        open={openIds.has('stream-ideas')}
        onToggle={() => toggle('stream-ideas')}
      >
        <StreamIdeasCard creatorId={creator.id} />
      </Accordion>

      <Accordion
        id="subscriptions"
        title="OnlyFans & Subscriptions"
        subtitle="Scripts & PPV Flows, Feed & Promo Ideas, Custom Fan Orders, and Page Notes & Rules — all shown read-only on the model's Subscriptions pages"
        icon={FileText}
        count={subCount}
        countLabel={subCount + (subCount === 1 ? ' item' : ' items')}
        lastUpdated={subStamp}
        open={openIds.has('subscriptions')}
        onToggle={() => toggle('subscriptions')}
      >
        <div className="space-y-8">
          <ScriptsPpvCard creatorId={creator.id} />
          <div className="h-px w-full bg-white/5" />
          <PromoIdeasCard creatorId={creator.id} />
          <div className="h-px w-full bg-white/5" />
          <OrdersCard creatorId={creator.id} />
          <div className="h-px w-full bg-white/5" />
          <NotesCard creatorId={creator.id} />
        </div>
      </Accordion>

      <Accordion
        id="off-platform-briefs"
        title="Off-Platform"
        subtitle="One template for Custom Requests, Scripts & App Promo Content — pick the target app per entry; shown read-only on her Off-Platform pages"
        icon={PhoneCall}
        count={offPlatformBriefCount}
        countLabel={offPlatformBriefCount + (offPlatformBriefCount === 1 ? ' item' : ' items')}
        lastUpdated=""
        open={openIds.has('off-platform-briefs')}
        onToggle={() => toggle('off-platform-briefs')}
      >
        <OffPlatformTemplateCard creatorId={creator.id} />
      </Accordion>

      <Accordion
        id="vault"
        title="Content Vault"
        subtitle="Every uploaded file and record across all platforms"
        icon={FolderOpen}
        count={vaultCount}
        lastUpdated={vaultStamp}
        open={openIds.has('vault')}
        onToggle={() => toggle('vault')}
      >
        <ContentVaultCard overview={overview} />
      </Accordion>

      <Accordion
        id="profile"
        title="Profile, Gear & Boundaries"
        subtitle="Settings submitted through the model's Settings & Preferences page"
        icon={UserPlus}
        count={profileCount}
        countLabel={profileCount + ' submitted'}
        lastUpdated=""
        open={openIds.has('profile')}
        onToggle={() => toggle('profile')}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <Group title="Profile & Bio">
            <FieldRow label="Stage name" value={overview.profile.stageName || overview.streamInfo.stageName} />
            <FieldRow label="Preferred handle" value={overview.profile.preferredHandle} />
            <FieldRow label="Country" value={overview.profile.country || overview.onboarding?.country || ''} />
            <FieldRow label="Timezone" value={overview.profile.timezone || overview.streamInfo.timezone} />
            <FieldRow label="Languages" value={overview.profile.languages || overview.streamInfo.languages} />
            <FieldRow label="Contact" value={[overview.profile.contactApp, overview.profile.contactHandle].filter(Boolean).join(' · ')} />
            <FieldRow label="Vibe tags" value={overview.streamInfo.vibeTags} />
          </Group>
          <Group title="Payout Method (Self-Submitted)">
            {overview.payoutMethodConfig.method !== '' ? (
              <div className="mt-1">
                <PayoutMethodDetails config={overview.payoutMethodConfig} />
              </div>
            ) : (
              <>
                <FieldRow label="Method" value={overview.payout.method || overview.payoutMethodSummary?.method || ''} />
                <FieldRow label="Account holder" value={overview.payout.accountHolder} />
                <FieldRow label="Destination" value={overview.payout.destination || overview.payoutMethodSummary?.detail || ''} />
                <FieldRow label="Currency" value={overview.payout.currency} />
              </>
            )}
          </Group>
          <Group title="Equipment & Space">
            <FieldRow label="Device" value={overview.equipment.device} />
            <FieldRow label="Camera / mic" value={overview.equipment.cameraMic} />
            <FieldRow label="Internet" value={overview.equipment.internet} />
            <FieldRow label="Lighting" value={overview.equipment.lighting} />
            <FieldRow label="Room vibe" value={overview.equipment.roomVibe} />
            <FieldRow label="Room notes" value={overview.equipment.roomNotes} />
            {overview.equipment.toys.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {overview.equipment.toys.map((toy) => (
                  <Pill key={toy.id} text={toy.name + (toy.status === 'Ready' ? ' · ready' : ' · setup')} tone={toy.status === 'Ready' ? 'good' : 'warn'} />
                ))}
              </div>
            )}
          </Group>
          <Group title="Streaming Space & Outfits">
            {(['tech', 'toys', 'room', 'outfits'] as const).map((groupKey) => {
              const items = overview.space[groupKey];
              if (items.length === 0) return null;
              return (
                <div key={groupKey} className="mb-2 last:mb-0">
                  <p className="mb-1 text-xs capitalize text-[#888888]">{groupKey}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {items.map((item) => (
                      <Pill key={item.id} text={item.label} tone={item.status === 'ready' ? 'good' : 'warn'} />
                    ))}
                  </div>
                </div>
              );
            })}
            <FieldRow label="Room notes" value={overview.space.roomNotes} />
          </Group>
          <Group title="Privacy & Boundaries">
            {overview.privacy.blockedRegions.length > 0 ? (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {overview.privacy.blockedRegions.map((region) => (
                  <Pill key={region} text={'Blocked: ' + region} tone="accent" />
                ))}
              </div>
            ) : (
              <FieldRow label="Geo-blocks" value="" />
            )}
            {overview.privacy.boundaries.length > 0 ? (
              <div className="mt-2 space-y-1">
                {overview.privacy.boundaries.map((boundary) => (
                  <p key={boundary} className="text-sm font-medium text-white">• {boundary}</p>
                ))}
              </div>
            ) : (
              <FieldRow label="Hard boundaries" value="" />
            )}
            <FieldRow label="Privacy notes" value={overview.privacy.privacyNotes} />
          </Group>
          <Group title="Notification Preferences">
            <div className="grid grid-cols-2 gap-2">
              {([
                ['Shift reminders', overview.notifications.shiftReminders],
                ['Order alerts', overview.notifications.orderAlerts],
                ['Payout alerts', overview.notifications.payoutAlerts],
                ['Competition alerts', overview.notifications.competitionAlerts],
              ] as const).map(([label, on]) => (
                <Pill key={label} text={label + (on ? ': on' : ': off')} tone={on ? 'good' : 'neutral'} />
              ))}
            </div>
          </Group>
        </div>
      </Accordion>

      <Accordion
        id="streaming"
        title="Streaming Schedule"
        subtitle={
          pendingRequests.length > 0
            ? pendingRequests.length + ' pending change request' + (pendingRequests.length === 1 ? '' : 's') + ' from the model'
            : 'Booked shifts and schedule'
        }
        icon={Video}
        count={overview.bookings.length}
        countLabel={overview.bookings.length + ' shifts'}
        lastUpdated={streamStamp}
        open={openIds.has('streaming')}
        onToggle={() => toggle('streaming')}
      >
        <div className="space-y-4">
          <Group title={"Change Requests (" + pendingRequests.length + ')'}>
            {pendingRequests.length === 0 ? (
              <p className="text-sm text-[#666666]">No pending requests.</p>
            ) : (
              <ScrollArea>
                {pendingRequests.map((booking) => (
                  <div key={booking.id} className="rounded-lg bg-white/5 px-3 py-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium text-white">
                        {booking.weekday} · {booking.date} · {booking.start} – {booking.end}
                      </p>
                      <Pill
                        text={booking.request?.kind === 'cancel' ? 'Cancel Requested' : 'Reschedule Requested'}
                        tone="warn"
                      />
                    </div>
                    {safeTrim(booking.request?.reason) && (
                      <p className="mt-1 text-sm text-[#CCCCCC]">Reason: {booking.request?.reason}</p>
                    )}
                    {booking.request?.kind === 'reschedule' && safeTrim(booking.request?.proposed_date) && (
                      <p className="mt-1 text-xs text-[#888888]">
                        Proposed: {booking.request.proposed_date} · {booking.request.proposed_start || booking.start} –{' '}
                        {booking.request.proposed_end || booking.end}
                      </p>
                    )}
                    <div className="mt-2 flex gap-2">
                      <button
                        onClick={() => resolveBookingRequest(creator.id, booking, true)}
                        className="min-h-[40px] rounded-lg bg-[#FF1493] px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => resolveBookingRequest(creator.id, booking, false)}
                        className="min-h-[40px] rounded-lg border border-white/15 bg-transparent px-4 text-sm font-semibold text-[#888888] transition-colors hover:border-white/30 hover:text-white"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </ScrollArea>
            )}
          </Group>
          <Group title="Booked Shifts">
            {overview.bookings.length === 0 ? (
              <p className="text-sm text-[#666666]">0 shifts booked</p>
            ) : (
              <ScrollArea>
                {overview.bookings.map((booking) => (
                  <div key={booking.id} className="rounded-lg bg-white/5 px-3 py-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium text-white">
                        {booking.weekday} · {booking.date}
                      </p>
                      <span className="text-xs text-[#888888]">
                        {booking.start} – {booking.end}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#888888]">{booking.platforms.map((p) => safeTrim(p)).filter(Boolean).join(', ') || '—'}</p>
                    {safeTrim(booking.note) && <p className="mt-1 text-sm text-[#CCCCCC]">{booking.note}</p>}
                  </div>
                ))}
              </ScrollArea>
            )}
          </Group>
        </div>
      </Accordion>

      <Accordion
        id="notes"
        title="Notes, Meetings & Credentials"
        subtitle="All synced notes, booked meetings & saved logins"
        icon={KeyRound}
        count={notesCount}
        lastUpdated={notesStamp}
        open={openIds.has('notes')}
        onToggle={() => toggle('notes')}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <Group title="Statistics Notes">
            {overview.statNotes.length === 0 ? (
              <p className="text-sm text-[#666666]">No notes yet.</p>
            ) : (
              <ScrollArea>
                {overview.statNotes.map((note) => (
                  <div key={note.id} className="rounded-lg bg-white/5 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-white">{note.title || 'Untitled note'}</p>
                      <Pill text={note.category} />
                    </div>
                    {safeTrim(note.body) && <p className="mt-1 text-sm text-[#888888]">{note.body}</p>}
                  </div>
                ))}
              </ScrollArea>
            )}
          </Group>
          <Group title="Competition Notes & Entries">
            {overview.compNotes.length === 0 && Object.values(overview.joined).every((joined) => !joined) ? (
              <p className="text-sm text-[#666666]">No competition activity yet.</p>
            ) : (
              <ScrollArea>
                {overview.compNotes.map((note) => (
                  <div key={note.id} className="rounded-lg bg-white/5 px-3 py-2">
                    <p className="text-sm font-medium text-white">{note.title || 'Untitled note'}</p>
                    {safeTrim(note.body) && <p className="mt-1 text-sm text-[#888888]">{note.body}</p>}
                  </div>
                ))}
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(overview.joined)
                    .filter(([, joined]) => joined)
                    .map(([id]) => (
                      <Pill key={id} text={'Joined: ' + competitionTitle(id)} tone="accent" />
                    ))}
                  {Object.entries(overview.claims)
                    .filter(([, claimed]) => claimed)
                    .map(([id]) => (
                      <Pill key={id} text={'Reward claimed: ' + competitionTitle(id)} tone="good" />
                    ))}
                </div>
              </ScrollArea>
            )}
          </Group>
          <Group title="Stream Ideas">
            {overview.streamIdeas.length === 0 ? (
              <p className="text-sm text-[#666666]">No ideas saved yet.</p>
            ) : (
              <ScrollArea>
                {overview.streamIdeas.map((idea) => (
                  <div key={idea.id} className="rounded-lg bg-white/5 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-white">{idea.title || 'Untitled idea'}</p>
                      <Pill text={idea.category} />
                    </div>
                    {safeTrim(idea.details) && <p className="mt-1 text-sm text-[#888888]">{idea.details}</p>}
                  </div>
                ))}
              </ScrollArea>
            )}
          </Group>
          <Group title="Booked Agency Meetings">
            {overview.meetings.length === 0 ? (
              <p className="text-sm text-[#666666]">No meetings scheduled.</p>
            ) : (
              <ScrollArea>
                {overview.meetings.map((meeting) => (
                  <div key={meeting.id} className="flex items-center justify-between gap-3 rounded-lg bg-white/5 px-3 py-2">
                    <div>
                      <p className="text-sm font-medium text-white">{meeting.type}</p>
                      <p className="text-xs text-[#888888]">{[meeting.date, meeting.time, meeting.platform].join(' · ')}</p>
                      {safeTrim(meeting.topic) && <p className="mt-1 text-sm text-[#CCCCCC]">{meeting.topic}</p>}
                    </div>
                    <Pill text={meeting.status} tone={STATUS_TONE[meeting.status] ?? 'neutral'} />
                  </div>
                ))}
              </ScrollArea>
            )}
          </Group>
          <Group title="Saved Platform Credentials">
            {overview.logins.length === 0 ? (
              <p className="text-sm text-[#666666]">No logins saved yet.</p>
            ) : (
              <ScrollArea>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-left text-xs text-[#888888]">
                      <th className="py-2 pr-3 font-medium">Platform</th>
                      <th className="py-2 pr-3 font-medium">Handle</th>
                      <th className="py-2 pr-3 font-medium">Password</th>
                      <th className="py-2 text-right font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.logins.map((login) => (
                      <tr key={login.id} className="border-b border-white/5 last:border-0">
                        <td className="py-2 pr-3 text-white">{login.platform}</td>
                        <td className="py-2 pr-3 text-[#888888]">{safeTrim(login.handle) || '—'}</td>
                        <td className="py-2 pr-3"><SecretValue value={safeTrim(login.password)} /></td>
                        <td className="py-2 text-right">
                          <Pill text={login.status} tone={STATUS_TONE[login.status] ?? 'neutral'} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollArea>
            )}
          </Group>
          <Group title="Verification & 2FA Status">
            {overview.verifications.length === 0 && overview.securityNotes.length === 0 ? (
              <p className="text-sm text-[#666666]">Not submitted yet.</p>
            ) : (
              <ScrollArea>
                {overview.verifications.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 rounded-lg bg-white/5 px-3 py-2">
                    <div>
                      <p className="text-sm text-white">{item.title}</p>
                      {safeTrim(item.note) && <p className="text-xs text-[#888888]">{item.note}</p>}
                    </div>
                    <Pill text={item.status} tone={STATUS_TONE[item.status] ?? 'neutral'} />
                  </div>
                ))}
                {overview.securityNotes.map((note) => (
                  <div key={note.id} className="rounded-lg bg-white/5 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-white">{note.title || 'Untitled note'}</p>
                      <Pill text={note.category} />
                    </div>
                    {safeTrim(note.body) && <p className="mt-1 text-sm text-[#888888]">{note.body}</p>}
                  </div>
                ))}
              </ScrollArea>
            )}
          </Group>
          {(overview.bookmarks.length > 0 || overview.downloads.length > 0) && (
            <Group title="Library Activity">
              <div className="flex flex-wrap gap-1.5">
                {bookmarkTitles(overview.bookmarks).map((title) => (
                  <Pill key={'bm-' + title} text={'Saved: ' + title} tone="accent" />
                ))}
                {bookmarkTitles(overview.downloads).map((title) => (
                  <Pill key={'dl-' + title} text={'Downloaded: ' + title} />
                ))}
              </div>
            </Group>
          )}
        </div>
      </Accordion>

      <Accordion
        id="onboarding"
        title="Onboarding Submission"
        subtitle="Checklist answers submitted through the model portal"
        icon={BookOpen}
        count={onboardingCount}
        countLabel={onboardingCount + ' submitted'}
        lastUpdated=""
        open={openIds.has('onboarding')}
        onToggle={() => toggle('onboarding')}
      >
        {!overview.onboarding ? (
          <EmptyNote text="Not submitted yet — no onboarding record for this model." />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <Group title="Identity & Accounts">
              <FieldRow label="Setup path" value={overview.onboarding.setupPath.replace(/_/g, ' ')} />
              <FieldRow label="Stage name" value={overview.onboarding.stageName} />
              <FieldRow label="Handle" value={overview.onboarding.handle} />
              <FieldRow label="Country" value={overview.onboarding.country} />
              <FieldRow
                label="Geo-blocked regions"
                value={overview.onboarding.geoRegions.length > 0 ? overview.onboarding.geoRegions.join(', ') : ''}
              />
              <FieldRow label="Streaming platforms" value={overview.onboarding.streamingPlatforms.join(', ')} />
              <FieldRow label="Subscription pages" value={overview.onboarding.subscriptionPlatforms.join(', ')} />
              <FieldRow label="Submitted" value={overview.onboarding.submitted} />
            </Group>
            <Group title="Verification, Starter Content & Week">
              <FieldRow label="ID document (front)" value={overview.onboarding.idDocumentFront || 'not uploaded'} />
              <FieldRow label="ID document (back)" value={overview.onboarding.idDocumentBack || 'not uploaded'} />
              <FieldRow label="Verification selfie" value={overview.onboarding.verificationSelfie || 'not uploaded'} />
              <FieldRow label="Starter photos" value={overview.onboarding.photoCount > 0 ? overview.onboarding.photoCount + ' uploaded' : '0 uploaded'} />
              <FieldRow label="Starter videos" value={overview.onboarding.videoCount > 0 ? overview.onboarding.videoCount + ' uploaded' : '0 uploaded'} />
              <FieldRow
                label="Booked week"
                value={
                  overview.onboarding.bookedDays.length > 0
                    ? overview.onboarding.bookedDays.length + ' of 7 days booked'
                    : 'not booked'
                }
              />
              {overview.onboarding.bookedDays.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  {overview.onboarding.bookedDays.map((day) => (
                    <div key={day.date} className="flex items-center justify-between gap-3 rounded-lg bg-white/5 px-3 py-2">
                      <p className="text-sm font-medium text-white">{day.date}</p>
                      <span className="text-xs text-[#888888]">{day.start} – {day.end}</span>
                    </div>
                  ))}
                </div>
              )}
            </Group>
          </div>
        )}
      </Accordion>

      <Accordion
        id="raw"
        title="Raw Model Record Inspector"
        subtitle={'Every stored key and value bound to this model'}
        icon={TerminalSquare}
        count={rawRecord.kv.length + rawRowCount + rawRecord.browserKeys.length}
        countLabel={rawRecord.kv.length + rawRowCount + rawRecord.browserKeys.length + ' records'}
        lastUpdated={rawStamp}
        open={openIds.has('raw')}
        onToggle={() => toggle('raw')}
      >
        <RawRecordContent record={rawRecord} tableRowCount={rawRowCount} />
      </Accordion>
    </div>
  );
}

/* ---------- Raw record inspector ---------- */

function RawRecordContent({ record, tableRowCount }: { record: ReturnType<typeof collectRawModelRecord>; tableRowCount: number }) {
  const renderValue = (value: unknown) => {
    if (typeof value === 'string') return <span className="break-all text-[#CCCCCC]">{value}</span>;
    return <pre className="overflow-x-auto whitespace-pre-wrap break-all text-xs text-[#CCCCCC]">{JSON.stringify(value, null, 2)}</pre>;
  };

  if (record.kv.length === 0 && record.tables.length === 0 && record.browserKeys.length === 0) {
    return <EmptyNote text="No stored records found for this model yet. Data appears here the moment the model saves anything in their portal." />;
  }

  return (
    <div className="space-y-5">
      {record.tables.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wide" style={{ color: ACCENT }}>
            Snapshot table rows ({tableRowCount})
          </p>
          <ScrollArea>
            {record.tables.map((entry) => (
              <div key={entry.table} className="rounded-lg border border-white/5 bg-black/40 p-3">
                <p className="mb-2 font-mono text-xs text-[#888888]">
                  {entry.table} — {entry.matched} of {entry.total} rows
                </p>
                <div className="space-y-2">
                  {entry.rows.map((row, index) => (
                    <div key={index} className="rounded border border-white/5 bg-black/60 p-2">
                      {renderValue(pruneForDisplay(row))}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </ScrollArea>
        </div>
      )}
      {([
        ['Snapshot key-value entries', record.kv],
        ['Browser storage keys', record.browserKeys],
      ] as const).map(([label, entries]) =>
        entries.length > 0 ? (
          <div key={label}>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide" style={{ color: ACCENT }}>
              {label} ({entries.length})
            </p>
            <ScrollArea>
              {entries.map(({ key, value }) => (
                <div key={key} className="rounded-lg border border-white/5 bg-black/40 p-3">
                  <p className="mb-1 font-mono text-xs text-[#888888]">{key}</p>
                  {renderValue(pruneForDisplay(value))}
                </div>
              ))}
            </ScrollArea>
          </div>
        ) : null,
      )}
    </div>
  );
}

/* ---------- Content Vault ---------- */

const KIND_ICONS: Record<string, IconType> = {
  photo: ImageIcon,
  video: Play,
  audio: Music,
  text: FileText,
};

function ContentVaultCard({ overview }: { overview: ModelOverview }) {
  const vault = buildVault(overview);
  const [category, setCategory] = useState<'All' | VaultCategory>('All');
  const [activeKey, setActiveKey] = useState<string>('');
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | VaultKind>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [preview, setPreview] = useState<VaultItem | null>(null);
  const [flash, setFlash] = useState('');

  const notify = (message: string) => {
    setFlash(message);
    window.setTimeout(() => setFlash(''), 3000);
  };

  const categories: Array<'All' | VaultCategory> = ['All', 'Streaming', 'Off-Platform', 'Subscriptions'];
  const visible = vault.filter((platform) => category === 'All' || platform.category === category);
  const totalCount = vault.reduce((sum, platform) => sum + platform.itemCount, 0);

  const activePlatform =
    visible.find((platform) => platform.folders.some((folder) => folder.key === activeKey)) ??
    visible.find((platform) => platform.itemCount > 0) ??
    null;
  const currentKey = activePlatform?.folders.some((folder) => folder.key === activeKey) ? activeKey : activePlatform?.folders[0]?.key ?? '';
  const currentFolder = activePlatform?.folders.find((folder) => folder.key === currentKey) ?? null;

  const filteredItems = (currentFolder?.items ?? []).filter((item) => {
    const matchesKind = kindFilter === 'all' || item.kind === kindFilter;
    const query = search.trim().toLowerCase();
    const matchesSearch =
      !query ||
      item.name.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query) ||
      item.fanName.toLowerCase().includes(query);
    return matchesKind && matchesSearch;
  });

  const selectedItems = filteredItems.filter((item) => selectedIds.has(item.id));
  const allVisibleSelected = filteredItems.length > 0 && filteredItems.every((item) => selectedIds.has(item.id));

  const changeFolder = (key: string) => {
    setActiveKey(key);
    setSelectedIds(new Set());
  };

  const changeCategory = (entry: 'All' | VaultCategory) => {
    setCategory(entry);
    setActiveKey('');
    setSelectedIds(new Set());
  };

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const runDownloads = (items: VaultItem[]) => {
    if (items.length === 0) return;
    let started = 0;
    let metadata = 0;
    let failed = 0;
    for (const item of items) {
      const result: DownloadResult = downloadVaultItem(item);
      if (result === 'started') started++;
      else if (result === 'metadata') metadata++;
      else failed++;
    }
    const parts: string[] = [started + ' file' + (started === 1 ? '' : 's') + ' downloaded'];
    if (metadata > 0) parts.push(metadata + ' metadata record' + (metadata === 1 ? '' : 's') + ' saved instead (expired media)');
    if (failed > 0) parts.push(failed + ' failed');
    notify(parts.join(' · '));
  };

  const handleItemDownload = (item: VaultItem) => {
    const result: DownloadResult = downloadVaultItem(item);
    if (result === 'started') notify('Downloading "' + item.name + '"…');
    else if (result === 'metadata') notify('Media expired — downloaded the metadata record instead.');
    else notify('Download failed — please try again.');
  };

  const handleFolderDownload = () => {
    if (!currentFolder) return;
    runDownloads(currentFolder.items);
  };

  if (totalCount === 0) {
    return <EmptyNote text="Not submitted yet — no uploads across the Streaming, Off-Platform, or Subscriptions vaults." />;
  }

  return (
    <div className="space-y-4">
      {/* Category pills + search */}
      <div className="flex flex-wrap items-center gap-2">
        {categories.map((entry) => (
          <button
            key={entry}
            onClick={() => changeCategory(entry)}
            className={
              'rounded-full border px-3 py-1.5 text-xs transition-colors ' +
              (category === entry
                ? 'border-[#FF1493]/50 bg-[#FF1493]/15 text-[#FF1493]'
                : 'border-white/10 bg-black/40 text-[#888888] hover:text-white')
            }
          >
            {entry}
          </button>
        ))}
        <div className="relative ml-auto w-full sm:w-56">
          <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#666666]" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search this folder…"
            className="w-full rounded-lg border border-white/10 bg-black/50 py-2 pl-8 pr-3 text-sm text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
          />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[270px_1fr]">
        {/* Folder tree: category -> platform -> unique folders with counts */}
        <div className="max-h-[520px] space-y-3 overflow-y-auto rounded-xl border border-white/5 bg-black/40 p-4">
          {visible.filter((platform) => platform.itemCount > 0).length === 0 ? (
            <p className="text-sm text-[#666666]">0 items in this category</p>
          ) : (
            visible
              .filter((platform) => platform.itemCount > 0)
              .map((platform) => (
                <div key={platform.category + '::' + platform.platform}>
                  <p className="mb-1 text-xs font-medium uppercase tracking-wide text-[#888888]">
                    {platform.category} · {platform.platform}
                  </p>
                  <div className="space-y-0.5">
                    {platform.folders.map((folder) => (
                      <button
                        key={folder.key}
                        onClick={() => changeFolder(folder.key)}
                        className={
                          'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ' +
                          (folder.key === currentKey
                            ? 'bg-[#FF1493]/15 font-medium text-[#FF1493]'
                            : 'text-[#CCCCCC] hover:bg-white/5 hover:text-white')
                        }
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">{folder.title}</span>
                          <span className="block text-[10px] text-[#666666]">
                            {formatStamp(latestStamp(folder.items.map((item) => item.createdAt))) || 'no date'}
                          </span>
                        </span>
                        <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-xs text-[#CCCCCC]">
                          {folder.items.length}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))
          )}
        </div>

        {/* Folder contents */}
        <div className="space-y-3 rounded-xl border border-white/5 bg-black/40 p-4">
          {currentFolder ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-[#888888]">
                    {currentFolder.category} › {currentFolder.platform}
                  </p>
                  <p className="text-base font-semibold text-white">
                    {currentFolder.title} ({currentFolder.items.length})
                  </p>
                  <p className="text-xs text-[#666666]">
                    {formatStamp(latestStamp(currentFolder.items.map((item) => item.createdAt))) || 'no date'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(['all', 'photo', 'video', 'audio', 'text'] as const).map((entry) => (
                    <button
                      key={entry}
                      onClick={() => setKindFilter(entry)}
                      className={
                        'rounded-full border px-2.5 py-1 text-xs capitalize transition-colors ' +
                        (kindFilter === entry
                          ? 'border-[#FF1493]/50 bg-[#FF1493]/15 text-[#FF1493]'
                          : 'border-white/10 text-[#888888] hover:text-white')
                      }
                    >
                      {entry === 'all' ? 'All types' : entry}
                    </button>
                  ))}
                </div>
              </div>

              {/* Folder action toolbar */}
              <div className="flex flex-wrap items-center gap-2 border-t border-white/5 pt-3">
                <button
                  onClick={() => setSelectedIds(allVisibleSelected ? new Set() : new Set(filteredItems.map((item) => item.id)))}
                  className="flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-[#CCCCCC] transition-colors hover:border-[#FF1493]/40 hover:text-white"
                >
                  {allVisibleSelected ? <Square size={13} /> : <CheckSquare size={13} />}
                  {allVisibleSelected ? 'Deselect All' : 'Select All'}
                </button>
                <button
                  onClick={() => runDownloads(selectedItems)}
                  disabled={selectedItems.length === 0}
                  className={
                    'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-opacity ' +
                    (selectedItems.length === 0
                      ? 'cursor-not-allowed border border-white/10 text-[#555555]'
                      : 'bg-[#FF1493] text-white hover:opacity-90')
                  }
                >
                  <Download size={13} /> Download Selected ({selectedItems.length})
                </button>
                <button
                  onClick={handleFolderDownload}
                  className="flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-[#CCCCCC] transition-colors hover:border-[#FF1493]/40 hover:text-white"
                >
                  <FolderDown size={13} /> Download Entire Folder
                </button>
              </div>

              {filteredItems.length === 0 ? (
                <p className="text-sm text-[#666666]">0 items match this search or filter.</p>
              ) : (
                <div className="max-h-[520px] overflow-y-auto pr-1">
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {filteredItems.map((item) => {
                      const KindIcon = KIND_ICONS[item.kind] ?? FileText;
                      const isSelected = selectedIds.has(item.id);
                      return (
                        <div
                          key={item.id}
                          className={
                            'relative overflow-hidden rounded-xl border bg-[#111111] transition-colors ' +
                            (isSelected ? 'border-[#FF1493]/60' : 'border-white/10')
                          }
                        >
                          <label className="absolute left-2 top-2 z-10 flex cursor-pointer items-center rounded-lg bg-black/70 px-1.5 py-1">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleItem(item.id)}
                              className="h-4 w-4 accent-[#FF1493]"
                              aria-label={'Select ' + item.name}
                            />
                          </label>
                          <button
                            onClick={() => setPreview(item)}
                            className="block h-32 w-full cursor-pointer"
                            aria-label={'Preview ' + item.name}
                          >
                            <span className="flex h-32 items-center justify-center bg-black/60">
                              {item.kind === 'photo' && safeTrim(item.src) ? (
                                <img src={item.src} alt={item.name} className="h-full w-full object-cover" />
                              ) : item.kind === 'video' && safeTrim(item.src) ? (
                                <video src={item.src} className="h-full w-full" preload="metadata" />
                              ) : item.kind === 'audio' && safeTrim(item.src) ? (
                                <KindIcon size={26} className="text-[#FF1493]" />
                              ) : (
                                <KindIcon size={26} className="text-[#555555]" />
                              )}
                            </span>
                          </button>
                          <div className="space-y-1.5 p-3">
                            <div className="flex items-start justify-between gap-2">
                              <p className="min-w-0 flex-1 truncate text-sm font-medium text-white">{item.name}</p>
                              <Pill text={item.kind} />
                            </div>
                            <p className="text-xs text-[#888888]">
                              {formatStamp(item.createdAt) || 'no date'}
                              {item.size > 0 ? ' · ' + Math.max(1, Math.round(item.size / 1024)) + ' KB' : ''}
                            </p>
                            {safeTrim(item.description) && (
                              <p className="line-clamp-2 text-xs text-[#CCCCCC]">{item.description}</p>
                            )}
                            <div className="flex items-center justify-between gap-2 pt-1">
                              {safeTrim(item.fanName) ? <Pill text={'Fan: ' + item.fanName} tone="accent" /> : <span />}
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => setPreview(item)}
                                  className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-[#CCCCCC] transition-colors hover:border-[#FF1493]/40 hover:text-white"
                                >
                                  Preview
                                </button>
                                <button
                                  onClick={() => handleItemDownload(item)}
                                  className="flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-xs text-[#CCCCCC] transition-colors hover:border-[#FF1493]/40 hover:text-white"
                                >
                                  <Download size={12} /> Download
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-[#666666]">Select a folder to browse its contents.</p>
          )}
        </div>
      </div>

      {safeTrim(flash) && (
        <p className="rounded-lg border border-[#FF1493]/30 bg-[#FF1493]/10 px-3 py-2 text-xs text-white">{flash}</p>
      )}

      {preview && (
        <VaultItemModal
          item={preview}
          onClose={() => setPreview(null)}
          onDownload={() => handleItemDownload(preview)}
        />
      )}
    </div>
  );
}

function VaultItemModal({ item, onClose, onDownload }: { item: VaultItem; onClose: () => void; onDownload: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-[#0A0A0A] shadow-2xl">
        <div className="sticky top-0 flex items-center justify-between gap-3 border-b border-white/10 bg-[#0A0A0A]/95 px-5 py-4 backdrop-blur">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{item.name}</p>
            <p className="text-xs text-[#888888]">
              {item.category} › {item.platform} › {item.folderPath}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onDownload}
              className="flex items-center gap-1.5 rounded-lg bg-[#FF1493] px-3 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90"
            >
              <Download size={13} /> Download
            </button>
            <button onClick={onClose} aria-label="Close preview" className="rounded-lg p-2 text-[#888888] transition-colors hover:bg-white/5 hover:text-white">
              <X size={16} />
            </button>
          </div>
        </div>
        <div className="space-y-4 p-5">
          <div className="flex items-center justify-center overflow-hidden rounded-xl bg-black/60">
            {item.kind === 'photo' && safeTrim(item.src) ? (
              <img src={item.src} alt={item.name} className="max-h-[55vh] w-auto object-contain" />
            ) : item.kind === 'video' && safeTrim(item.src) ? (
              <video src={item.src} controls className="max-h-[55vh] w-full" />
            ) : item.kind === 'audio' && safeTrim(item.src) ? (
              <audio src={item.src} controls className="w-full py-4" />
            ) : (
              <div className="flex h-40 flex-col items-center justify-center gap-2 px-6 text-center text-[#555555]">
                <FileText size={26} />
                <p className="text-sm">No media preview available — Download saves the metadata record instead.</p>
              </div>
            )}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <FieldRow label="Type" value={item.kind} />
            <FieldRow label="Updated" value={formatStamp(item.createdAt)} />
            <FieldRow label="Fan tag" value={item.fanName} />
            <FieldRow label="Size" value={item.size > 0 ? Math.max(1, Math.round(item.size / 1024)) + ' KB' : ''} />
          </div>
          {safeTrim(item.description) && (
            <div className="rounded-xl border border-white/5 bg-black/40 p-4">
              <p className="mb-1 text-xs font-medium uppercase tracking-wide" style={{ color: ACCENT }}>Description</p>
              <p className="text-sm leading-relaxed text-[#CCCCCC]">{item.description}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
