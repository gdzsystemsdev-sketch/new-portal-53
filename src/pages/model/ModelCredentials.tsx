import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MessageCircle,
  Pencil,
  Plus,
  ShieldCheck,
  ShieldAlert,
  StickyNote,
  Trash2,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useModelPortal } from '@/components/ModelPortalProvider';
import { SANDBOX_CREATOR_ID } from '@/lib/creatorStore';
import {
  LOGIN_STATUSES,
  LOGIN_STATUS_PILL,
  SECURITY_NOTE_CATEGORIES,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_PILL,
  copyText,
  loadLogins,
  loadPlatformRoster,
  loadSecurityNotes,
  loadVerifications,
  newId,
  saveLogins,
  saveSecurityNotes,
  saveVerifications,
  type LoginCategory,
  type LoginStatus,
  type SavedLogin,
  type SecurityNote,
  type SecurityNoteCategory,
  type VerificationGroup,
  type VerificationItem,
  type VerificationStatus,
} from '@/lib/modelCredentials';

type Panel = 'streaming' | 'off_platform' | 'subscription' | 'verification' | 'security' | null;

const QUICK_LINKS: Array<{ key: Exclude<Panel, null>; title: string; subtitle: string; icon: LucideIcon }> = [
  { key: 'streaming', title: 'Streaming Logins', subtitle: 'Usernames, emails, passwords & status for live platforms', icon: Lock },
  { key: 'off_platform', title: 'Off-Platform & Social Logins', subtitle: 'Messaging & social account credentials', icon: MessageCircle },
  { key: 'subscription', title: 'Subscription Page Logins', subtitle: 'OnlyFans, Fansly & subscription account access', icon: KeyRound },
  { key: 'verification', title: 'Verification & 2FA Status', subtitle: 'ID/selfie check status & two-factor auth notes', icon: ShieldCheck },
  { key: 'security', title: 'Security & Access Notes', subtitle: 'Password reminders, safety rules & personal notes', icon: StickyNote },
];

const CATEGORY_CONFIG: Array<{
  key: Exclude<Panel, null>;
  fixed: string[];
  label: string;
  empty: string;
}> = [
  { key: 'streaming', fixed: ['Stripchat', 'Chaturbate', 'MyFreeCams'], label: 'Streaming Logins', empty: 'No streaming logins saved yet' },
  { key: 'off_platform', fixed: ['WhatsApp', 'Telegram', 'Snapchat'], label: 'Off-Platform & Social Logins', empty: 'No off-platform logins saved yet' },
  { key: 'subscription', fixed: ['OnlyFans', 'Fansly'], label: 'Subscription Page Logins', empty: 'No subscription logins saved yet' },
];

const VERIFICATION_GROUPS: VerificationGroup[] = [
  'Identity & Account Verification',
  'Two-Factor Authentication (2FA) & Security',
];

export default function ModelCredentials() {
  const { creatorId } = useModelPortal();
  const effectiveCreatorId = creatorId ?? SANDBOX_CREATOR_ID;
  const [panel, setPanel] = useState<Panel>(null);
  const [logins, setLogins] = useState<SavedLogin[]>([]);
  const [verifications, setVerifications] = useState<VerificationItem[]>([]);
  const [notes, setNotes] = useState<SecurityNote[]>([]);
  const [storageError, setStorageError] = useState('');
  const [roster, setRoster] = useState<Record<LoginCategory, string[]>>({
    streaming: [],
    off_platform: [],
    subscription: [],
  });

  useEffect(() => {
    setLogins(loadLogins(effectiveCreatorId));
    setVerifications(loadVerifications(effectiveCreatorId));
    setNotes(loadSecurityNotes(effectiveCreatorId));
    setRoster({
      streaming: loadPlatformRoster(effectiveCreatorId, 'streaming', ['Stripchat', 'Chaturbate', 'MyFreeCams']),
      off_platform: loadPlatformRoster(effectiveCreatorId, 'off_platform', ['WhatsApp', 'Telegram', 'Snapchat']),
      subscription: loadPlatformRoster(effectiveCreatorId, 'subscription', ['OnlyFans', 'Fansly']),
    });
  }, [effectiveCreatorId]);

  const saveLoginList = (next: SavedLogin[]) => {
    if (!saveLogins(effectiveCreatorId, next)) {
      setStorageError('Storage may be full. This login could not be saved.');
    }
    setLogins(next);
  };

  const saveVerificationList = (next: VerificationItem[]) => {
    if (!saveVerifications(effectiveCreatorId, next)) {
      setStorageError('Storage may be full. This item could not be saved.');
    }
    setVerifications(next);
  };

  const saveNoteList = (next: SecurityNote[]) => {
    if (!saveSecurityNotes(effectiveCreatorId, next)) {
      setStorageError('Storage may be full. This note could not be saved.');
    }
    setNotes(next);
  };

  if (panel === 'streaming' || panel === 'off_platform' || panel === 'subscription') {
    const config = CATEGORY_CONFIG.find((c) => c.key === panel)!;
    return (
      <LoginsView
        key={panel}
        category={panel}
        platforms={roster[panel]}
        title={config.label}
        emptyText={config.empty}
        logins={logins.filter((l) => l.category === panel)}
        onBack={() => setPanel(null)}
        onSave={(next) => saveLoginList(logins.filter((l) => l.category !== panel).concat(next))}
        onRemove={(id) => saveLoginList(logins.filter((l) => l.id !== id))}
      />
    );
  }
  if (panel === 'verification') {
    return (
      <VerificationView
        items={verifications}
        onBack={() => setPanel(null)}
        onSave={saveVerificationList}
      />
    );
  }
  if (panel === 'security') {
    return <SecurityNotesView notes={notes} onBack={() => setPanel(null)} onSave={saveNoteList} />;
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
            <Lock size={23} />
          </span>
          <div className="min-w-0">
            <h1 className="text-[25px] font-bold leading-tight text-white">Credentials Vault</h1>
            <p className="mt-2 text-base leading-relaxed text-[#888888]">
              View and manage your platform logins, verification status, and security details.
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
        <ArrowLeft size={20} /> Back to Credentials Vault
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

/* ---------- 1-3. Login views (one per category) ---------- */

function LoginsView({
  category,
  platforms,
  title,
  emptyText,
  logins,
  onBack,
  onSave,
  onRemove,
}: {
  category: LoginCategory;
  platforms: string[];
  title: string;
  emptyText: string;
  logins: SavedLogin[];
  onBack: () => void;
  onSave: (logins: SavedLogin[]) => void;
  onRemove: (id: string) => void;
}) {
  const [tab, setTab] = useState('All ' + (category === 'off_platform' ? 'Apps' : category === 'subscription' ? 'Subscriptions' : 'Streaming'));
  const [editing, setEditing] = useState<SavedLogin | null>(null);
  const [adding, setAdding] = useState(false);
  const formOpen = adding || editing !== null;
  const visible = tab.startsWith('All ') ? logins : logins.filter((l) => l.platform === tab);

  return (
    <SubViewShell
      title={title}
      subtitle="Keep every platform login, password, and account status in one private place."
      onBack={onBack}
      action={
        <button
          onClick={() => {
            setEditing(null);
            setAdding((value) => !value);
          }}
          className="flex min-h-[50px] items-center gap-2 rounded-xl bg-[#FF1493] px-4 text-sm font-bold text-black"
        >
          <Plus size={17} /> Add / Update Login
        </button>
      }
    >
      <Tabs items={[tab.startsWith('All ') ? tab : 'All ' + tab, ...platforms]} active={tab} onChange={setTab} />
      {formOpen && (
        <LoginForm
          category={category}
          platforms={platforms}
          initial={editing}
          onClose={() => {
            setAdding(false);
            setEditing(null);
          }}
          onSave={(login) => {
            if (editing) {
              onSave(logins.map((entry) => (entry.id === editing.id ? { ...entry, ...login } : entry)));
            } else {
              onSave([
                ...logins,
                { ...login, id: newId(), category, created_at: new Date().toISOString() },
              ]);
            }
            setAdding(false);
            setEditing(null);
          }}
        />
      )}
      {visible.length === 0 ? (
        <EmptyState icon={Lock} text={emptyText} />
      ) : (
        <div className="space-y-3">
          {visible.map((login) => (
            <LoginCard
              key={login.id}
              login={login}
              onEdit={() => {
                setAdding(false);
                setEditing(login);
              }}
              onRemove={() => onRemove(login.id)}
            />
          ))}
        </div>
      )}
    </SubViewShell>
  );
}

function LoginCard({ login, onEdit, onRemove }: { login: SavedLogin; onEdit: () => void; onRemove: () => void }) {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (await copyText(login.password)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };
  return (
    <article className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-white">{login.platform}</h2>
          <p className="mt-1 text-sm text-[#888888]">{login.handle}</p>
          {login.email && <p className="text-sm text-[#888888]">{login.email}</p>}
        </div>
        <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${LOGIN_STATUS_PILL[login.status]}`}>
          {login.status}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-xl border border-white/10 bg-[#111111] px-3 py-2.5 text-sm text-white">
          {revealed ? login.password || '—' : '••••••••••'}
        </code>
        <button
          onClick={() => setRevealed((value) => !value)}
          className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/10 bg-[#111111] px-3 text-sm font-semibold text-white hover:border-[#FF1493]/50"
        >
          {revealed ? <EyeOff size={16} /> : <Eye size={16} />}
          {revealed ? 'Hide' : 'Show'}
        </button>
        <button
          onClick={copy}
          className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/10 bg-[#111111] px-3 text-sm font-semibold text-white hover:border-[#FF1493]/50"
        >
          {copied ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <button
          onClick={onEdit}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#111111] text-sm font-semibold text-white hover:border-[#FF1493]/50"
        >
          <Pencil size={15} /> Edit
        </button>
        <button
          onClick={onRemove}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#111111] text-sm font-semibold text-red-300 hover:border-red-400/50"
        >
          <Trash2 size={15} /> Remove
        </button>
      </div>
    </article>
  );
}

function LoginForm({
  category,
  platforms,
  initial,
  onClose,
  onSave,
}: {
  category: LoginCategory;
  platforms: string[];
  initial: SavedLogin | null;
  onClose: () => void;
  onSave: (login: Omit<SavedLogin, 'id' | 'created_at' | 'category'>) => void;
}) {
  const [platform, setPlatform] = useState(initial?.platform ?? platforms[0] ?? '');
  const [handle, setHandle] = useState(initial?.handle ?? '');
  const [email, setEmail] = useState(initial?.email ?? '');
  const [password, setPassword] = useState(initial?.password ?? '');
  const [status, setStatus] = useState<LoginStatus>(initial?.status ?? 'Active');
  const canSave = platform.trim() !== '' && handle.trim() !== '' && password.trim() !== '';
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-white">
          Platform
          <select
            value={platform}
            onChange={(event) => setPlatform(event.target.value)}
            className="mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal text-white outline-none focus:border-[#FF1493]"
          >
            {platforms.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold text-white">
          Handle / Username
          <input
            value={handle}
            onChange={(event) => setHandle(event.target.value)}
            placeholder="Your username on the platform"
            className="mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]"
          />
        </label>
        <label className="block text-sm font-semibold text-white">
          Login Email
          <input
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Optional"
            className="mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]"
          />
        </label>
        <label className="block text-sm font-semibold text-white">
          Password
          <input
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Password or session note"
            className="mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]"
          />
        </label>
      </div>
      <p className="mt-4 text-sm font-semibold text-white">Account Status</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {LOGIN_STATUSES.map((option) => (
          <button
            key={option}
            onClick={() => setStatus(option)}
            className={`min-h-[48px] rounded-full border px-4 text-sm font-semibold transition-colors ${
              status === option
                ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                : 'border-white/10 bg-[#0A0A0A] text-[#888888] hover:text-white'
            }`}
          >
            {option}
          </button>
        ))}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button
          onClick={onClose}
          className="min-h-[50px] rounded-xl border border-white/10 bg-[#111111] text-sm font-semibold text-white"
        >
          Cancel
        </button>
        <button
          onClick={() => onSave({ platform: platform.trim(), handle: handle.trim(), email: email.trim(), password, status })}
          disabled={!canSave}
          className="min-h-[50px] rounded-xl bg-[#FF1493] text-sm font-bold text-black disabled:opacity-40"
        >
          {initial ? 'Update Login' : 'Save Login'}
        </button>
      </div>
    </div>
  );
}

/* ---------- 4. Verification & 2FA Status ---------- */

function VerificationView({
  items,
  onBack,
  onSave,
}: {
  items: VerificationItem[];
  onBack: () => void;
  onSave: (items: VerificationItem[]) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [group, setGroup] = useState<VerificationGroup>(VERIFICATION_GROUPS[0]);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const setStatus = (id: string, status: VerificationStatus) =>
    onSave(items.map((entry) => (entry.id === id ? { ...entry, status } : entry)));

  return (
    <SubViewShell
      title="Verification & 2FA Status"
      subtitle="Track identity checks and two-factor setup per platform — never store raw backup codes here."
      onBack={onBack}
      action={
        <button
          onClick={() => setAdding((value) => !value)}
          className="flex min-h-[50px] items-center gap-2 rounded-xl bg-[#FF1493] px-4 text-sm font-bold text-black"
        >
          <Plus size={17} /> Add Verification Item
        </button>
      }
    >
      {adding && (
        <div className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
          <p className="text-sm font-semibold text-white">Section</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {VERIFICATION_GROUPS.map((option) => (
              <button
                key={option}
                onClick={() => setGroup(option)}
                className={`min-h-[48px] rounded-full border px-4 text-sm font-semibold transition-colors ${
                  group === option
                    ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                    : 'border-white/10 bg-[#0A0A0A] text-[#888888] hover:text-white'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
          <label className="mt-4 block text-sm font-semibold text-white">
            Item name
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Stripchat ID check"
              className="mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]"
            />
          </label>
          <label className="mt-4 block text-sm font-semibold text-white">
            Reminder note (optional)
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              placeholder="Where the backup codes live, which email receives codes…"
              className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#111111] p-3 text-base font-normal text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]"
            />
          </label>
          <button
            onClick={() => {
              if (!title.trim()) return;
              onSave([
                { id: newId(), group, title: title.trim(), status: 'Not Started', note: note.trim(), created_at: new Date().toISOString() },
                ...items,
              ]);
              setTitle('');
              setNote('');
              setAdding(false);
            }}
            disabled={!title.trim()}
            className="mt-4 min-h-[50px] rounded-xl bg-[#FF1493] px-5 text-sm font-bold text-black disabled:opacity-40"
          >
            Save Item
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState icon={ShieldCheck} text="No verification items logged yet" />
      ) : (
        <div className="space-y-6">
          {VERIFICATION_GROUPS.map((groupName) => {
            const groupItems = items.filter((entry) => entry.group === groupName);
            if (groupItems.length === 0) return null;
            return (
              <section key={groupName}>
                <h2 className="mb-3 text-lg font-bold text-white">{groupName}</h2>
                <div className="space-y-3">
                  {groupItems.map((item) => (
                    <article key={item.id} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <h3 className="text-base font-bold text-white">{item.title}</h3>
                        <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${VERIFICATION_STATUS_PILL[item.status]}`}>
                          {item.status}
                        </span>
                      </div>
                      {item.note && <p className="mt-2 text-sm leading-relaxed text-[#888888]">{item.note}</p>}
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        {VERIFICATION_STATUSES.map((option) => (
                          <button
                            key={option}
                            onClick={() => setStatus(item.id, option)}
                            className={`min-h-[44px] rounded-full border px-3 text-xs font-semibold transition-colors ${
                              item.status === option
                                ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                                : 'border-white/10 bg-[#111111] text-[#888888] hover:text-white'
                            }`}
                          >
                            {option}
                          </button>
                        ))}
                        <button
                          onClick={() => onSave(items.filter((entry) => entry.id !== item.id))}
                          className="ml-auto rounded-xl p-2 text-[#888888] hover:text-red-300"
                          aria-label="Remove item"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </SubViewShell>
  );
}

/* ---------- 5. Security & Access Notes ---------- */

function SecurityNotesView({
  notes,
  onBack,
  onSave,
}: {
  notes: SecurityNote[];
  onBack: () => void;
  onSave: (notes: SecurityNote[]) => void;
}) {
  const [tab, setTab] = useState<SecurityNoteCategory>(SECURITY_NOTE_CATEGORIES[0]);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const visible = notes.filter((note) => note.category === tab);
  const add = () => {
    if (!title.trim() || !body.trim()) return;
    onSave([
      { id: newId(), category: tab, title: title.trim(), body: body.trim(), created_at: new Date().toISOString() },
      ...notes,
    ]);
    setTitle('');
    setBody('');
    setAdding(false);
  };

  return (
    <SubViewShell
      title="Security & Access Notes"
      subtitle="Safety rules, reset reminders, and personal access notes — organized and private."
      onBack={onBack}
      action={
        <button
          onClick={() => setAdding((value) => !value)}
          className="flex min-h-[50px] items-center gap-2 rounded-xl bg-[#FF1493] px-4 text-sm font-bold text-black"
        >
          <Plus size={17} /> Add Note
        </button>
      }
    >
      <Tabs items={SECURITY_NOTE_CATEGORIES} active={tab} onChange={(value) => setTab(value as SecurityNoteCategory)} />
      {adding && (
        <div className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
          <label className="block text-sm font-semibold text-white">
            Note title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="A short reminder"
              className="mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]"
            />
          </label>
          <label className="mt-4 block text-sm font-semibold text-white">
            Details
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              rows={4}
              placeholder="Write the note here"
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
      {visible.length === 0 ? (
        <EmptyState icon={StickyNote} text="No security notes added yet" />
      ) : (
        <div className="space-y-3">
          {visible.map((note) => (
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
    </SubViewShell>
  );
}
