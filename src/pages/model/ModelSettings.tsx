import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  Bell,
  Check,
  CreditCard,
  Plus,
  Settings2,
  Shield,
  Smartphone,
  Sparkles,
  Trash2,
  UserRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useModelPortal } from '@/components/ModelPortalProvider';
import { SANDBOX_CREATOR_ID } from '@/lib/creatorStore';
import PayoutMethodDetails, { CopyButton, PayoutStatusBadge } from '@/components/payouts/PayoutMethodDetails';
import {
  CRYPTO_ASSETS,
  CRYPTO_NETWORKS,
  EMPTY_PAYOUT_METHOD_CONFIG,
  PAYOUT_METHOD_KEYS,
  PAYOUT_METHOD_LABELS,
  REVOLUT_WISE_PROVIDERS,
  TRANSFER_RAILS,
  isConfigured,
  loadPayoutMethodConfig,
  missingFields,
  savePayoutMethodConfig,
  type PayoutMethodConfig,
  type PayoutMethodKey,
} from '@/lib/payoutMethod';
import {
  BOUNDARY_PRESETS,
  CONTACT_APPS,
  EMPTY_EQUIPMENT,
  EMPTY_NOTIFICATIONS,
  EMPTY_PRIVACY,
  EMPTY_PROFILE,
  TOY_PRESETS,
  loadEquipment,
  loadNotifications,
  loadPrivacy,
  loadProfile,
  newId,
  saveEquipment,
  saveNotifications,
  savePrivacy,
  saveProfile,
  type EquipmentSettings,
  type NotificationSettings,
  type PrivacySettings,
  type ProfileSettings,
  type ToySetting,
  type ToyStatus,
} from '@/lib/modelSettings';

type Panel = 'profile' | 'payout' | 'equipment' | 'privacy' | 'notifications' | null;
type EquipmentTab = 'Tech & Camera' | 'Interactive Toys' | 'Streaming Space';

const QUICK_LINKS: Array<{ key: Exclude<Panel, null>; title: string; subtitle: string; icon: LucideIcon }> = [
  { key: 'profile', title: 'My Profile & Bio', subtitle: 'Stage name, timezone, languages & contact preferences', icon: UserRound },
  { key: 'payout', title: 'Payout Method & Details', subtitle: 'Where and how you receive your agency payouts', icon: CreditCard },
  { key: 'equipment', title: 'Equipment, Toys & Space', subtitle: 'Camera, lighting, interactive toys & streaming room setup', icon: Smartphone },
  { key: 'privacy', title: 'Privacy & Content Boundaries', subtitle: "Geo-blocking regions and strict do's & don'ts", icon: Shield },
  { key: 'notifications', title: 'Notifications & App Preferences', subtitle: 'Shift reminders, chatter alerts & display preferences', icon: Bell },
];

export default function ModelSettings() {
  const { creatorId } = useModelPortal();
  const activeCreatorId = creatorId ?? SANDBOX_CREATOR_ID;
  const [panel, setPanel] = useState<Panel>(null);

  if (panel === 'profile') return <ProfileView creatorId={activeCreatorId} onBack={() => setPanel(null)} />;
  if (panel === 'payout') return <PayoutView creatorId={activeCreatorId} onBack={() => setPanel(null)} />;
  if (panel === 'equipment') return <EquipmentView creatorId={activeCreatorId} onBack={() => setPanel(null)} />;
  if (panel === 'privacy') return <PrivacyView creatorId={activeCreatorId} onBack={() => setPanel(null)} />;
  if (panel === 'notifications') return <NotificationsView creatorId={activeCreatorId} onBack={() => setPanel(null)} />;

  return <div className="w-full space-y-8">
    <section className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 sm:p-8">
      <div className="flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FF1493] text-black"><Settings2 size={23} /></span>
        <div className="min-w-0">
          <h1 className="text-[25px] font-bold leading-tight text-white">Settings &amp; Preferences</h1>
          <p className="mt-2 text-base leading-relaxed text-[#888888]">Manage your profile, payout details, equipment &amp; space, and privacy preferences.</p>
        </div>
      </div>
      <p className="mt-5 text-sm text-[#666666]">{activeCreatorId === SANDBOX_CREATOR_ID ? 'Sandbox preview' : 'Your private creator workspace'}</p>
    </section>
    <section>
      <p className="mb-4 text-xs font-bold uppercase tracking-[0.24em] text-[#888888]">Quick Links</p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {QUICK_LINKS.map((link) => {
          const Icon = link.icon;
          return <button key={link.key} onClick={() => setPanel(link.key)} className="group flex min-h-[142px] flex-col items-start justify-between rounded-2xl border border-white/10 bg-[#0A0A0A] p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[#FF1493]/60 hover:bg-[#111111] sm:min-h-[154px] sm:p-5">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF1493] text-black transition-transform group-hover:scale-105"><Icon size={20} /></span>
            <span className="mt-5 block"><span className="block text-base font-bold leading-tight text-white sm:text-[17px]">{link.title}</span><span className="mt-1 block line-clamp-2 text-sm leading-snug text-[#888888]">{link.subtitle}</span></span>
          </button>;
        })}
      </div>
    </section>
  </div>;
}

function SubViewShell({ title, subtitle, onBack, children }: { title: string; subtitle: string; onBack: () => void; children: ReactNode }) {
  return <div className="w-full space-y-6">
    <button onClick={onBack} className="flex min-h-[48px] items-center gap-2 rounded-xl px-1 text-base font-semibold text-[#FF1493] transition-colors hover:text-white"><ArrowLeft size={20} /> Back to Settings &amp; Preferences</button>
    <div><h1 className="text-[25px] font-bold leading-tight text-white">{title}</h1><p className="mt-2 max-w-2xl text-base leading-relaxed text-[#888888]">{subtitle}</p></div>
    {children}
  </div>;
}

function GroupCard({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5"><h2 className="text-lg font-bold text-white">{title}</h2>{children}</section>;
}

function Field({ label, value, onChange, placeholder, multiline = false }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; multiline?: boolean }) {
  return <label className="mt-4 block text-sm font-semibold text-white">{label}{multiline ? <textarea value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} rows={4} className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#111111] p-3 text-base font-normal text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]" /> : <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]" />}</label>;
}

function SaveButton({ children, onClick, disabled = false }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return <button onClick={onClick} disabled={disabled} className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#FF1493] text-base font-bold text-black transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40">{children}</button>;
}

function SavedMessage({ text }: { text: string }) {
  return <p className="flex items-center justify-center gap-2 text-sm font-semibold text-emerald-300"><Check size={16} /> {text}</p>;
}

function StorageMessage({ message }: { message: string }) {
  return <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200"><span>{message}</span><X size={16} /></div>;
}

function ProfileView({ creatorId, onBack }: { creatorId: string; onBack: () => void }) {
  const [profile, setProfile] = useState<ProfileSettings>(EMPTY_PROFILE);
  const [saved, setSaved] = useState(false);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => setProfile(loadProfile(creatorId)), [creatorId]);
  const update = (patch: Partial<ProfileSettings>) => { setProfile((current) => ({ ...current, ...patch })); setSaved(false); };
  const save = () => { setStorageError(!saveProfile(creatorId, profile)); setSaved(true); };
  return <SubViewShell title="My Profile & Bio" subtitle="Stage name, timezone, languages and the best way for your manager to reach you." onBack={onBack}>
    {storageError && <StorageMessage message="Storage may be full. Your profile could not be saved." />}
    <GroupCard title="Basic Identity">
      <div className="grid gap-0 sm:grid-cols-2 sm:gap-x-4"><Field label="Stage Name" value={profile.stageName} onChange={(value) => update({ stageName: value })} placeholder="Your stage name" /><Field label="Preferred Handle" value={profile.preferredHandle} onChange={(value) => update({ preferredHandle: value })} placeholder="Your usual handle" /><Field label="Country" value={profile.country} onChange={(value) => update({ country: value })} placeholder="Your country" /><Field label="Timezone" value={profile.timezone} onChange={(value) => update({ timezone: value })} placeholder="Example: UTC+2" /></div>
      <Field label="Spoken Languages" value={profile.languages} onChange={(value) => update({ languages: value })} placeholder="Languages you speak" />
    </GroupCard>
    <GroupCard title="Manager Contact Preference">
      <p className="mt-4 text-sm font-semibold text-white">Preferred Contact App</p>
      <div className="mt-2 grid grid-cols-3 gap-2">{CONTACT_APPS.map((app) => <button key={app} type="button" onClick={() => update({ contactApp: app })} className={`min-h-[48px] rounded-xl border px-2 text-sm font-semibold transition-colors ${profile.contactApp === app ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]' : 'border-white/10 bg-[#111111] text-[#888888] hover:text-white'}`}>{app}</button>)}</div>
      <Field label={profile.contactApp === 'Email' ? 'Email Address' : 'Contact Handle / Number'} value={profile.contactHandle} onChange={(value) => update({ contactHandle: value })} placeholder={profile.contactApp === 'Email' ? 'Your email address' : 'Your handle or number'} />
    </GroupCard>
    <SaveButton onClick={save}>Save Profile</SaveButton>{saved && <SavedMessage text="Profile saved" />}
  </SubViewShell>;
}

function SelectField({ label, value, onChange, options, placeholder }: { label: string; value: string; onChange: (value: string) => void; options: readonly string[]; placeholder: string }) {
  return <label className="mt-4 block text-sm font-semibold text-white">{label}<select value={value} onChange={(event) => onChange(event.target.value)} className={`mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal outline-none focus:border-[#FF1493] ${value === '' ? 'text-[#555555]' : 'text-white'}`}><option value="" disabled>{placeholder}</option>{options.map((option) => <option key={option} value={option} className="bg-[#111111] text-white">{option}</option>)}</select></label>;
}

function MethodFields({ config, update, showErrors }: { config: PayoutMethodConfig; update: (patch: Partial<PayoutMethodConfig>) => void; showErrors: boolean }) {
  const missing = showErrors ? missingFields(config) : [];
  const invalid = (label: string) => showErrors && missing.includes(label);
  const errorClass = (label: string) => (invalid(label) ? ' border-red-400/60' : '');
  const inputClass = (label: string) => `mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]${errorClass(label)}`;

  const labeled = (label: string, node: React.ReactNode) => (
    <label className="mt-4 block text-sm font-semibold text-white">{label}{node}</label>
  );

  switch (config.method) {
    case 'bank':
      return <>
        {labeled('Account Holder Name *', <input value={config.accountHolderName} onChange={(e) => update({ accountHolderName: e.target.value })} placeholder="Name on the account" className={inputClass('Account holder name')} />)}
        {labeled('IBAN / Account Number *', <input value={config.ibanOrAccountNumber} onChange={(e) => update({ ibanOrAccountNumber: e.target.value })} placeholder="IBAN or account number" className={inputClass('IBAN / account number')} />)}
        {labeled('BIC / SWIFT *', <input value={config.bicSwift} onChange={(e) => update({ bicSwift: e.target.value })} placeholder="Example: DEUTDEFF" className={inputClass('BIC / SWIFT')} />)}
        {labeled('Bank Name *', <input value={config.bankName} onChange={(e) => update({ bankName: e.target.value })} placeholder="Your bank's name" className={inputClass('Bank name')} />)}
        {labeled('Bank Country *', <input value={config.bankCountry} onChange={(e) => update({ bankCountry: e.target.value })} placeholder="Country the bank is in" className={inputClass('Bank country')} />)}
        {labeled('Routing / Sort Code (optional — US/UK)', <input value={config.routingOrSortCode} onChange={(e) => update({ routingOrSortCode: e.target.value })} placeholder="ABA routing or UK sort code" className={inputClass('Routing / sort code')} />)}
        {labeled('Currency *', <input value={config.currency} onChange={(e) => update({ currency: e.target.value })} placeholder="EUR, USD, GBP…" className={inputClass('Currency')} />)}
        {labeled('Reference Note (optional)', <input value={config.referenceNote} onChange={(e) => update({ referenceNote: e.target.value })} placeholder="Reference for the transfer" className={inputClass('Reference note')} />)}
      </>;
    case 'crypto':
      return <>
        {labeled('Asset (USDT or USDC only) *', <select value={config.asset} onChange={(e) => update({ asset: e.target.value })} className={`mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal outline-none focus:border-[#FF1493]${config.asset === '' ? ' text-[#555555]' : ' text-white'}${errorClass('Asset (USDT or USDC)')}`}><option value="" disabled>Select USDT or USDC</option>{CRYPTO_ASSETS.map((asset) => <option key={asset} value={asset} className="bg-[#111111] text-white">{asset}</option>)}</select>)}
        {labeled('Network *', <select value={config.network} onChange={(e) => update({ network: e.target.value })} className={`mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal outline-none focus:border-[#FF1493]${config.network === '' ? ' text-[#555555]' : ' text-white'}${errorClass('Network')}`}><option value="" disabled>Select the network</option>{CRYPTO_NETWORKS.map((network) => <option key={network} value={network} className="bg-[#111111] text-white">{network}</option>)}</select>)}
        {labeled('Wallet Address *', <input value={config.walletAddress} onChange={(e) => update({ walletAddress: e.target.value })} placeholder="Deposit address" className={inputClass('Wallet address')} />)}
        {labeled('Memo / Tag (optional)', <input value={config.memoOrTag} onChange={(e) => update({ memoOrTag: e.target.value })} placeholder="Memo / destination tag" className={inputClass('Memo / tag')} />)}
        <p className="mt-1 text-xs leading-snug text-[#666666]">Required for exchange deposit addresses</p>
        <button type="button" onClick={() => update({ bridgeConfirmed: !config.bridgeConfirmed })} className={`mt-4 flex min-h-[52px] w-full items-start gap-3 rounded-xl border p-4 text-left ${config.bridgeConfirmed ? 'border-[#FF1493]/60 bg-[#FF1493]/10' : invalid('Network-match confirmation') ? 'border-red-400/60 bg-[#111111]' : 'border-white/10 bg-[#111111]'}`}>
          <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${config.bridgeConfirmed ? 'border-[#FF1493] bg-[#FF1493] text-black' : 'border-white/25'}`}>{config.bridgeConfirmed && <Check size={13} />}</span>
          <span className="text-sm font-semibold leading-snug text-white">Exact network match only — no cross-chain or bridge sends</span>
        </button>
        {labeled('Backup Note (optional)', <input value={config.backupNote} onChange={(e) => update({ backupNote: e.target.value })} placeholder="Anything the agency should know" className={inputClass('Backup note')} />)}
      </>;
    case 'revolut_wise':
      return <>
        {labeled('Provider *', <select value={config.provider} onChange={(e) => update({ provider: e.target.value })} className={`mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal outline-none focus:border-[#FF1493]${config.provider === '' ? ' text-[#555555]' : ' text-white'}${errorClass('Provider')}`}><option value="" disabled>Select a provider</option>{REVOLUT_WISE_PROVIDERS.map((provider) => <option key={provider} value={provider} className="bg-[#111111] text-white">{provider}</option>)}</select>)}
        {labeled('Account Holder Name *', <input value={config.accountHolderName} onChange={(e) => update({ accountHolderName: e.target.value })} placeholder="Name on the account" className={inputClass('Account holder name')} />)}
        {labeled('Revtag or Wise Email/ID *', <input value={config.handleOrEmail} onChange={(e) => update({ handleOrEmail: e.target.value })} placeholder="@revtag or Wise email/ID" className={inputClass('Handle / email')} />)}
        {labeled('IBAN (needed for EEA / SEPA transfers)', <input value={config.iban} onChange={(e) => update({ iban: e.target.value })} placeholder="IBAN for EEA transfers" className={inputClass('IBAN')} />)}
        {labeled('BIC / SWIFT (optional)', <input value={config.bicSwift} onChange={(e) => update({ bicSwift: e.target.value })} placeholder="BIC / SWIFT" className={inputClass('BIC / SWIFT')} />)}
        {labeled('Currency *', <input value={config.currency} onChange={(e) => update({ currency: e.target.value })} placeholder="EUR, USD, GBP…" className={inputClass('Currency')} />)}
        {labeled('Transfer Rail *', <select value={config.transferRail} onChange={(e) => update({ transferRail: e.target.value })} className={`mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal outline-none focus:border-[#FF1493]${config.transferRail === '' ? ' text-[#555555]' : ' text-white'}${errorClass('Transfer rail')}`}><option value="" disabled>Select a rail</option>{TRANSFER_RAILS.map((rail) => <option key={rail} value={rail} className="bg-[#111111] text-white">{rail}</option>)}</select>)}
      </>;
    case 'paypal':
      return <>
        {labeled('Account Holder Name *', <input value={config.accountHolderName} onChange={(e) => update({ accountHolderName: e.target.value })} placeholder="Name on the account" className={inputClass('Account holder name')} />)}
        {labeled('PayPal Email *', <input value={config.paypalEmail} onChange={(e) => update({ paypalEmail: e.target.value })} placeholder="Email on the PayPal account" className={inputClass('PayPal email')} />)}
        {labeled('PayPal.me Handle (optional)', <input value={config.paypalMeHandle} onChange={(e) => update({ paypalMeHandle: e.target.value })} placeholder="@paypal.me/yourhandle" className={inputClass('PayPal.me handle')} />)}
        {labeled('Country *', <input value={config.country} onChange={(e) => update({ country: e.target.value })} placeholder="Your country" className={inputClass('Country')} />)}
        {labeled('Currency *', <input value={config.currency} onChange={(e) => update({ currency: e.target.value })} placeholder="EUR, USD, GBP…" className={inputClass('Currency')} />)}
        {labeled('Payment Note (optional)', <input value={config.paymentNote} onChange={(e) => update({ paymentNote: e.target.value })} placeholder="Friends & Family vs Goods & Services" className={inputClass('Payment note')} />)}
      </>;
    case 'other':
      return <>
        {labeled('Provider / App Name *', <input value={config.providerName} onChange={(e) => update({ providerName: e.target.value })} placeholder="Example: Wise, Venmo,Pix" className={inputClass('Provider / app name')} />)}
        {labeled('Account Holder Name *', <input value={config.accountHolderName} onChange={(e) => update({ accountHolderName: e.target.value })} placeholder="Name on the account" className={inputClass('Account holder name')} />)}
        {labeled('Identifier (handle, tag, phone or email) *', <input value={config.identifier} onChange={(e) => update({ identifier: e.target.value })} placeholder="How you receive payments" className={inputClass('Handle, tag, phone or email')} />)}
        {labeled('Account / Routing (optional)', <input value={config.accountOrRouting} onChange={(e) => update({ accountOrRouting: e.target.value })} placeholder="Account or routing number" className={inputClass('Account / routing')} />)}
        {labeled('Currency *', <input value={config.currency} onChange={(e) => update({ currency: e.target.value })} placeholder="EUR, USD, GBP…" className={inputClass('Currency')} />)}
        {labeled('Notes (optional)', <input value={config.notes} onChange={(e) => update({ notes: e.target.value })} placeholder="Anything else about this app" className={inputClass('Notes')} />)}
      </>;
    default:
      return null;
  }
}

function PayoutView({ creatorId, onBack }: { creatorId: string; onBack: () => void }) {
  const [config, setConfig] = useState<PayoutMethodConfig>(EMPTY_PAYOUT_METHOD_CONFIG);
  const [showErrors, setShowErrors] = useState(false);
  const [saved, setSaved] = useState(false);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => { setConfig(loadPayoutMethodConfig(creatorId)); setShowErrors(false); setSaved(false); }, [creatorId]);
  const update = (patch: Partial<PayoutMethodConfig>) => { setConfig((current) => ({ ...current, ...patch })); setSaved(false); };
  const missing = missingFields(config);
  const canSave = config.method !== '' && missing.length === 0;
  const save = () => {
    if (config.method === '') return;
    if (!canSave) { setShowErrors(true); return; }
    setStorageError(!savePayoutMethodConfig(creatorId, config));
    setSaved(true);
  };
  const configured = isConfigured(config);
  return <SubViewShell title="Payout Method & Details" subtitle="Choose where and how you receive your agency payouts. Your answers sync to the agency instantly." onBack={onBack}>
    {storageError && <StorageMessage message="Storage may be full. Your payout details could not be saved." />}
    <GroupCard title="Status">
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <PayoutStatusBadge config={config} />
        <span className="text-sm text-[#888888]">{configured ? 'Ready for payouts' : config.method === '' ? 'Pick a payout method to begin' : 'Complete every required field'}</span>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {PAYOUT_METHOD_KEYS.map((key) => <button key={key} type="button" onClick={() => update({ method: key as PayoutMethodKey })} className={`min-h-[48px] rounded-xl border px-4 text-left text-sm font-semibold transition-colors ${config.method === key ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]' : 'border-white/10 bg-[#111111] text-[#888888] hover:text-white'}`}>{PAYOUT_METHOD_LABELS[key]}</button>)}
      </div>
    </GroupCard>
    {config.method !== '' && <GroupCard title={PAYOUT_METHOD_LABELS[config.method] + ' Details'}>
      <MethodFields config={config} update={update} showErrors={showErrors} />
    </GroupCard>}
    {showErrors && missing.length > 0 && <p className="text-sm font-semibold text-red-300">Still needed: {missing.join(', ')}</p>}
    <SaveButton onClick={save} disabled={config.method === ''}>Save Payout Details</SaveButton>
    {saved && <SavedMessage text="Payout details saved" />}
    {configured && <GroupCard title="Saved Details (what the agency sees)">
      <div className="mt-3"><PayoutMethodDetails config={config} showMeta={false} /></div>
    </GroupCard>}
  </SubViewShell>;
}

function EquipmentView({ creatorId, onBack }: { creatorId: string; onBack: () => void }) {
  const [equipment, setEquipment] = useState<EquipmentSettings>(EMPTY_EQUIPMENT);
  const [tab, setTab] = useState<EquipmentTab>('Tech & Camera');
  const [customToy, setCustomToy] = useState('');
  const [saved, setSaved] = useState(false);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => setEquipment(loadEquipment(creatorId)), [creatorId]);
  const update = (patch: Partial<EquipmentSettings>) => { setEquipment((current) => ({ ...current, ...patch })); setSaved(false); };
  const addToy = (name: string) => { const trimmed = name.trim(); if (!trimmed || equipment.toys.some((toy) => toy.name.toLowerCase() === trimmed.toLowerCase())) return; update({ toys: [...equipment.toys, { id: newId(), name: trimmed, status: 'Needs Setup' }] }); };
  const save = () => { setStorageError(!saveEquipment(creatorId, equipment)); setSaved(true); };
  return <SubViewShell title="Equipment, Toys & Space" subtitle="Camera, lighting, interactive toys and streaming room setup." onBack={onBack}>
    {storageError && <StorageMessage message="Storage may be full. Your setup could not be saved." />}
    <div className="flex gap-2 overflow-x-auto pb-1">{(['Tech & Camera', 'Interactive Toys', 'Streaming Space'] as EquipmentTab[]).map((item) => <button key={item} onClick={() => setTab(item)} className={`min-h-[48px] shrink-0 rounded-full border px-4 text-sm font-semibold ${tab === item ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]' : 'border-white/10 bg-[#0A0A0A] text-[#888888] hover:text-white'}`}>{item}</button>)}</div>
    {tab === 'Tech & Camera' && <GroupCard title="Tech & Camera"><p className="mt-4 text-sm font-semibold text-white">Primary Device</p><div className="mt-2 grid gap-2 sm:grid-cols-2">{(['Phone', 'Laptop + Webcam'] as const).map((device) => <button key={device} onClick={() => update({ device })} className={`min-h-[48px] rounded-xl border px-4 text-sm font-semibold ${equipment.device === device ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]' : 'border-white/10 bg-[#111111] text-[#888888] hover:text-white'}`}>{device}</button>)}</div><Field label="Camera / Mic Quality" value={equipment.cameraMic} onChange={(value) => update({ cameraMic: value })} placeholder="Describe your camera and microphone" /><Field label="Internet Connection Note" value={equipment.internet} onChange={(value) => update({ internet: value })} placeholder="Add a note about your connection" /></GroupCard>}
    {tab === 'Interactive Toys' && <GroupCard title="Interactive Toys"><p className="mt-4 text-sm leading-relaxed text-[#888888]">Add owned devices and tap their status to switch between Ready and Needs Setup.</p><div className="mt-4 flex flex-wrap gap-2">{TOY_PRESETS.filter((preset) => !equipment.toys.some((toy) => toy.name === preset)).map((preset) => <button key={preset} onClick={() => addToy(preset)} className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/10 bg-[#111111] px-3 text-sm font-semibold text-[#888888] hover:border-[#FF1493]/60 hover:text-white"><Plus size={14} />{preset}</button>)}</div><div className="mt-3 flex gap-2"><input value={customToy} onChange={(event) => setCustomToy(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addToy(customToy); setCustomToy(''); } }} placeholder="Add a custom device" className="min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]" /><button onClick={() => { addToy(customToy); setCustomToy(''); }} className="flex min-h-[50px] shrink-0 items-center rounded-xl bg-[#FF1493] px-4 text-black"><Plus size={18} /></button></div><div className="mt-4 space-y-2">{equipment.toys.map((toy) => <ToyRow key={toy.id} toy={toy} onStatus={(status) => update({ toys: equipment.toys.map((item) => item.id === toy.id ? { ...item, status } : item) })} onRemove={() => update({ toys: equipment.toys.filter((item) => item.id !== toy.id) })} />)}</div></GroupCard>}
    {tab === 'Streaming Space' && <GroupCard title="Streaming Space"><Field label="Room Background Vibe" value={equipment.roomVibe} onChange={(value) => update({ roomVibe: value })} placeholder="Describe what viewers see" /><p className="mt-4 text-sm font-semibold text-white">Lighting Type</p><div className="mt-2 grid gap-2 sm:grid-cols-3">{(['Ring Light', 'Softbox', 'Natural'] as const).map((lighting) => <button key={lighting} onClick={() => update({ lighting: equipment.lighting === lighting ? '' : lighting })} className={`min-h-[48px] rounded-xl border px-3 text-sm font-semibold ${equipment.lighting === lighting ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]' : 'border-white/10 bg-[#111111] text-[#888888] hover:text-white'}`}>{lighting}</button>)}</div><Field label="Room Notes" value={equipment.roomNotes} onChange={(value) => update({ roomNotes: value })} placeholder="Anything else about your space" /></GroupCard>}
    <SaveButton onClick={save}>Save Setup</SaveButton>{saved && <SavedMessage text="Setup saved" />}
  </SubViewShell>;
}

function ToyRow({ toy, onStatus, onRemove }: { toy: ToySetting; onStatus: (status: ToyStatus) => void; onRemove: () => void }) {
  return <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#111111] p-3"><div className="flex min-w-0 items-center gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FF1493]/15 text-[#FF1493]"><Sparkles size={16} /></span><span className="truncate text-sm font-bold text-white">{toy.name}</span></div><div className="flex items-center gap-2"><button onClick={() => onStatus(toy.status === 'Ready' ? 'Needs Setup' : 'Ready')} className={`min-h-[40px] rounded-full border px-3 text-xs font-bold ${toy.status === 'Ready' ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300' : 'border-amber-400/30 bg-amber-400/10 text-amber-300'}`}>{toy.status}</button><button onClick={onRemove} aria-label={`Remove ${toy.name}`} className="rounded-lg p-2 text-[#888888] hover:text-red-300"><Trash2 size={15} /></button></div></div>;
}

function TagInput({ value, onChange, onAdd, placeholder }: { value: string; onChange: (value: string) => void; onAdd: () => void; placeholder: string }) {
  return <div className="mt-4 flex gap-2"><input value={value} onChange={(event) => onChange(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); onAdd(); } }} placeholder={placeholder} className="min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]" /><button onClick={onAdd} className="flex min-h-[50px] shrink-0 items-center rounded-xl bg-[#FF1493] px-4 text-black"><Plus size={18} /></button></div>;
}

function PrivacyView({ creatorId, onBack }: { creatorId: string; onBack: () => void }) {
  const [privacy, setPrivacy] = useState<PrivacySettings>(EMPTY_PRIVACY);
  const [region, setRegion] = useState('');
  const [customBoundary, setCustomBoundary] = useState('');
  const [saved, setSaved] = useState(false);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => setPrivacy(loadPrivacy(creatorId)), [creatorId]);
  const update = (patch: Partial<PrivacySettings>) => { setPrivacy((current) => ({ ...current, ...patch })); setSaved(false); };
  const addRegion = () => { const value = region.trim(); if (!value || privacy.blockedRegions.includes(value)) return; update({ blockedRegions: [...privacy.blockedRegions, value] }); setRegion(''); };
  const addBoundary = () => { const value = customBoundary.trim(); if (!value || privacy.boundaries.includes(value)) return; update({ boundaries: [...privacy.boundaries, value] }); setCustomBoundary(''); };
  const save = () => { setStorageError(!savePrivacy(creatorId, privacy)); setSaved(true); };
  return <SubViewShell title="Privacy & Content Boundaries" subtitle="Geo-blocking regions and strict do's & don'ts that should always be respected." onBack={onBack}>
    {storageError && <StorageMessage message="Storage may be full. Your privacy settings could not be saved." />}
    <GroupCard title="Geo-Blocking & Privacy"><p className="mt-3 text-sm leading-relaxed text-[#888888]">Add countries or regions where your streams and profile should be blocked.</p><TagInput value={region} onChange={setRegion} onAdd={addRegion} placeholder="Add a country or region" />{privacy.blockedRegions.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{privacy.blockedRegions.map((item) => <span key={item} className="flex items-center gap-1.5 rounded-full border border-[#FF1493]/40 bg-[#FF1493]/10 px-3 py-1.5 text-sm font-semibold text-[#FF1493]">{item}<button onClick={() => update({ blockedRegions: privacy.blockedRegions.filter((regionName) => regionName !== item) })} aria-label={`Remove ${item}`}><X size={14} /></button></span>)}</div>}<Field label="Privacy Notes" value={privacy.privacyNotes} onChange={(value) => update({ privacyNotes: value })} placeholder="Notes for your manager and team" multiline /></GroupCard>
    <GroupCard title="Hard Boundaries (Never Do)"><p className="mt-3 text-sm leading-relaxed text-[#888888]">Tap a boundary to turn it on. Custom boundaries can be added below.</p><div className="mt-4 space-y-2">{BOUNDARY_PRESETS.map((boundary) => { const active = privacy.boundaries.includes(boundary); return <button key={boundary} onClick={() => update({ boundaries: active ? privacy.boundaries.filter((item) => item !== boundary) : [...privacy.boundaries, boundary] })} className={`flex min-h-[50px] w-full items-center justify-between rounded-xl border px-4 text-left text-sm font-semibold ${active ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-white' : 'border-white/10 bg-[#111111] text-[#888888] hover:text-white'}`}><span>{boundary}</span>{active && <Check size={17} className="text-[#FF1493]" />}</button>; })}</div><TagInput value={customBoundary} onChange={setCustomBoundary} onAdd={addBoundary} placeholder="Add a custom boundary" />{privacy.boundaries.filter((item) => !BOUNDARY_PRESETS.includes(item)).length > 0 && <div className="mt-3 flex flex-wrap gap-2">{privacy.boundaries.filter((item) => !BOUNDARY_PRESETS.includes(item)).map((item) => <span key={item} className="flex items-center gap-1.5 rounded-full border border-[#FF1493]/40 bg-[#FF1493]/10 px-3 py-1.5 text-sm font-semibold text-[#FF1493]">{item}<button onClick={() => update({ boundaries: privacy.boundaries.filter((boundary) => boundary !== item) })} aria-label={`Remove ${item}`}><X size={14} /></button></span>)}</div>}</GroupCard>
    <SaveButton onClick={save}>Save Boundaries</SaveButton>{saved && <SavedMessage text="Boundaries saved" />}
  </SubViewShell>;
}

function NotificationsView({ creatorId, onBack }: { creatorId: string; onBack: () => void }) {
  const [settings, setSettings] = useState<NotificationSettings>(EMPTY_NOTIFICATIONS);
  const [saved, setSaved] = useState(false);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => setSettings(loadNotifications(creatorId)), [creatorId]);
  const update = (patch: Partial<NotificationSettings>) => { setSettings((current) => ({ ...current, ...patch })); setSaved(false); };
  const save = () => { setStorageError(!saveNotifications(creatorId, settings)); setSaved(true); };
  const options: Array<{ key: keyof NotificationSettings; title: string; subtitle: string }> = [
    { key: 'shiftReminders', title: 'Upcoming Stream Shift Reminders', subtitle: 'A heads-up before scheduled shifts start.' },
    { key: 'orderAlerts', title: 'New Custom Fan Order Alerts', subtitle: 'Know when a fan places a custom order.' },
    { key: 'payoutAlerts', title: 'Payout Issued Notifications', subtitle: 'Confirmation when a payout has been issued.' },
    { key: 'competitionAlerts', title: 'Competition Milestone Alerts', subtitle: 'Updates when you reach a competition milestone.' },
  ];
  return <SubViewShell title="Notifications & App Preferences" subtitle="Shift reminders, chatter alerts and display preferences. Everything starts turned off." onBack={onBack}>
    {storageError && <StorageMessage message="Storage may be full. Your preferences could not be saved." />}
    <GroupCard title="Notifications"><div className="mt-2 space-y-2">{options.map((option) => <div key={option.key} className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#111111] p-4"><div className="min-w-0"><p className="text-base font-bold text-white">{option.title}</p><p className="mt-1 text-sm leading-snug text-[#888888]">{option.subtitle}</p></div><button onClick={() => update({ [option.key]: !settings[option.key] })} aria-pressed={settings[option.key]} className={`flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${settings[option.key] ? 'justify-end bg-[#FF1493]' : 'justify-start bg-white/15'}`}><span className="m-1 h-5 w-5 rounded-full bg-white" /></button></div>)}</div></GroupCard>
    <SaveButton onClick={save}>Save Preferences</SaveButton>{saved && <SavedMessage text="Preferences saved" />}
  </SubViewShell>;
}
