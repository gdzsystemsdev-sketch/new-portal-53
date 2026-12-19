import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  CirclePlay,
  Copy,
  FileText,
  FolderOpen,
  Heart,
  Image as ImageIcon,
  ImagePlus,
  Lightbulb,
  Mic,
  Plus,
  ScrollText,
  Trash2,
  Upload,
  Video,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useModelPortal } from '@/components/ModelPortalProvider';
import { SANDBOX_CREATOR_ID } from '@/lib/creatorStore';
import { subscribe } from '@/lib/snapshotStore';
import { safeTrim } from '@/lib/strings';
import {
  SCRIPT_PPV_CUSTOM_CATEGORY,
  formatScriptStamp,
  loadAllScripts,
  type ScriptPpvEntry,
} from '@/lib/scriptsPpv';
import ActivityStatusPill, { usePlatformMetrics } from '@/components/ActivityStatusPill';
import {
  FOLDER_GUIDES,
  SUBSCRIPTION_FOLDER_DEFINITIONS,
  formatBytes,
  formatDateTime,
  loadContent,
  loadNotes,
  loadOrders,
  loadSubscriptionPlatforms,
  newId,
  readMediaFile,
  saveContent,
  saveNotes,
  type CustomFanOrder,
  type FolderDefinition,
  type NoteCategory,
  type PageNote,
  type SubscriptionContentItem,
  type SubscriptionFolderKey,
} from '@/lib/modelSubscriptions';
import { PROMO_IDEAS_CUSTOM_TAG, loadPromoIdeas, formatPromoStamp, type PromoIdeaEntry } from '@/lib/promoIdeas';

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return <button
    onClick={async () => {
      if (await copyText(value)) {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      }
    }}
    className="flex min-h-[42px] items-center gap-2 rounded-xl border border-white/10 bg-[#111111] px-3 text-sm font-semibold text-white transition-colors hover:border-[#FF1493]/50"
  >
    {copied ? 'Copied' : 'Copy'} <Copy size={15} />
  </button>;
}

type Panel = 'vault' | 'scripts' | 'orders' | 'promos' | 'notes' | null;

type VaultTarget = { platform: string; folder: SubscriptionFolderKey } | null;

const QUICK_LINKS: Array<{ key: Exclude<Panel, null>; title: string; subtitle: string; icon: LucideIcon }> = [
  { key: 'vault', title: 'Subscription Vault', subtitle: 'Folders per platform for Feed, PPV sets, Customs & VIPs', icon: FolderOpen },
  { key: 'scripts', title: 'Scripts & PPV Flows', subtitle: 'Step-by-step chatting scripts & bundle ideas to shoot', icon: CirclePlay },
  { key: 'orders', title: 'Custom Fan Orders', subtitle: 'Pending custom PPV & sexting set requests', icon: Heart },
  { key: 'promos', title: 'Feed & Promo Ideas', subtitle: 'Categorized wall post, story & teaser prompts', icon: Lightbulb },
  { key: 'notes', title: 'Page Notes & Rules', subtitle: 'Account boundaries, pricing rules & chatter notes', icon: ScrollText },
];

const NOTE_CATEGORIES: NoteCategory[] = ['My Boundaries & Limits', 'Outfit & Look Updates', 'General Notes'];

export default function ModelSubscriptions() {
  const { creatorId } = useModelPortal();
  const effectiveCreatorId = creatorId ?? SANDBOX_CREATOR_ID;
  const [panel, setPanel] = useState<Panel>(null);
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [content, setContent] = useState<SubscriptionContentItem[]>([]);
  const [orders, setOrders] = useState<CustomFanOrder[]>([]);
  const [notes, setNotes] = useState<PageNote[]>([]);
  const [storageError, setStorageError] = useState('');
  const [vaultTarget, setVaultTarget] = useState<VaultTarget>(null);
  const statusMap = usePlatformMetrics(effectiveCreatorId);

  useEffect(() => {
    setPlatforms(loadSubscriptionPlatforms(effectiveCreatorId));
    setContent(loadContent(effectiveCreatorId));
    setOrders(loadOrders(effectiveCreatorId));
    setNotes(loadNotes(effectiveCreatorId));
  }, [effectiveCreatorId]);

  const addContent = (newItems: SubscriptionContentItem[]) => {
    setContent((current) => {
      const next = [...current, ...newItems];
      if (!saveContent(effectiveCreatorId, next)) setStorageError('Storage may be full. This upload is available for this session but could not be saved.');
      return next;
    });
  };

  const removeContent = (id: string) => {
    setContent((current) => {
      const item = current.find((entry) => entry.id === id);
      if (item?.src?.startsWith('blob:')) URL.revokeObjectURL(item.src);
      const next = current.filter((entry) => entry.id !== id);
      if (!saveContent(effectiveCreatorId, next)) setStorageError('Storage may be full. The item could not be removed from local storage.');
      return next;
    });
  };

  const saveOrderList = (next: CustomFanOrder[]) => {
    setOrders(next);
  };

  const saveNoteList = (next: PageNote[]) => {
    if (!saveNotes(effectiveCreatorId, next)) setStorageError('Storage may be full. This note could not be saved.');
    setNotes(next);
  };

  if (panel === 'vault') {
    return <SubscriptionVault platforms={platforms} items={content} target={vaultTarget} onTargetHandled={() => setVaultTarget(null)} onBack={() => setPanel(null)} onAddItems={addContent} onRemove={removeContent} />;
  }
  if (panel === 'scripts') return <ScriptsView onBack={() => setPanel(null)} />;
  if (panel === 'orders') return <OrdersView orders={orders} onBack={() => setPanel(null)} />;
  if (panel === 'promos') return <PromosView creatorId={effectiveCreatorId} onBack={() => setPanel(null)} />;
  if (panel === 'notes') return <NotesView notes={notes} onBack={() => setPanel(null)} onSave={saveNoteList} />;

  return (
    <div className="w-full space-y-8">
      {storageError && <button onClick={() => setStorageError('')} className="flex w-full items-center justify-between rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-left text-sm text-amber-200"><span>{storageError}</span><X size={17} /></button>}
      <section className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FF1493] text-black"><Heart size={23} /></span>
          <div className="min-w-0"><h1 className="text-[25px] font-bold leading-tight text-white">OnlyFans &amp; Subscriptions</h1><p className="mt-2 text-base leading-relaxed text-[#888888]">Upload vault sets, review scripts, and track custom PPV requests.</p></div>
        </div>
        <p className="mt-5 text-sm text-[#666666]">{effectiveCreatorId === SANDBOX_CREATOR_ID ? 'Sandbox preview' : 'Your private creator workspace'}</p>
        {platforms.length > 0 && (
          <div className="mt-5 border-t border-white/10 pt-5">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.24em] text-[#888888]">Platform Activity Status</p>
            <div className="flex flex-wrap gap-2">
              {platforms.map((name) => (
                <span key={name} className="flex items-center gap-2 rounded-full border border-white/10 bg-[#111111] py-1 pl-3 pr-1.5">
                  <span className="text-sm font-semibold text-white">{name}</span>
                  <ActivityStatusPill creatorId={effectiveCreatorId} platform={name} status={statusMap.byPlatform[name] ?? 'No activity'} interactive={false} />
                </span>
              ))}
            </div>
          </div>
        )}
      </section>
      <section><p className="mb-4 text-xs font-bold uppercase tracking-[0.24em] text-[#888888]">Quick Links</p><div className="grid grid-cols-2 gap-3 lg:grid-cols-3">{QUICK_LINKS.map((link) => { const Icon = link.icon; return <button key={link.key} onClick={() => setPanel(link.key)} className="group flex min-h-[142px] flex-col items-start justify-between rounded-2xl border border-white/10 bg-[#0A0A0A] p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[#FF1493]/60 hover:bg-[#111111] sm:min-h-[154px] sm:p-5"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF1493] text-black transition-transform group-hover:scale-105"><Icon size={20} /></span><span className="mt-5 block"><span className="block text-base font-bold leading-tight text-white sm:text-[17px]">{link.title}</span><span className="mt-1 block line-clamp-2 text-sm leading-snug text-[#888888]">{link.subtitle}</span></span></button>; })}</div></section>
    </div>
  );
}

function SubViewShell({ title, subtitle, onBack, children, action }: { title: string; subtitle: string; onBack: () => void; children: ReactNode; action?: ReactNode }) {
  return <div className="w-full space-y-6"><button onClick={onBack} className="flex min-h-[48px] items-center gap-2 rounded-xl px-1 text-base font-semibold text-[#FF1493] transition-colors hover:text-white"><ArrowLeft size={20} /> Back to Subscriptions</button><div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-[25px] font-bold leading-tight text-white">{title}</h1><p className="mt-2 max-w-2xl text-base leading-relaxed text-[#888888]">{subtitle}</p></div>{action}</div>{children}</div>;
}

function SubscriptionVault({ platforms, items, target, onTargetHandled, onBack, onAddItems, onRemove }: { platforms: string[]; items: SubscriptionContentItem[]; target: VaultTarget; onTargetHandled: () => void; onBack: () => void; onAddItems: (items: SubscriptionContentItem[]) => void; onRemove: (id: string) => void }) {
  const [platform, setPlatform] = useState<string | null>(null);
  const [folder, setFolder] = useState<FolderDefinition | null>(null);
  const [tierFolder, setTierFolder] = useState<FolderDefinition | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const { creatorId } = useModelPortal();
  const statusMap = usePlatformMetrics(creatorId ?? SANDBOX_CREATOR_ID);

  useEffect(() => {
    if (!target) return;
    const parent = SUBSCRIPTION_FOLDER_DEFINITIONS.find((definition) => definition.children?.some((child) => child.key === target.folder));
    const child = parent?.children?.find((entry) => entry.key === target.folder);
    if (parent && child) { setPlatform(target.platform); setTierFolder(parent); setFolder(child); setUploadOpen(true); onTargetHandled(); }
  }, [target, onTargetHandled]);

  const keysFor = (definition: FolderDefinition): SubscriptionFolderKey[] => definition.children ? [definition.key, ...definition.children.flatMap(keysFor)] : [definition.key];
  const countFor = (name: string, definition?: FolderDefinition) => items.filter((item) => item.platform === name && (!definition || keysFor(definition).includes(item.folder))).length;
  const grouped: Array<{ label: string; definitions: FolderDefinition[] }> = [
    { label: 'Wall & Free / Teaser Content', definitions: SUBSCRIPTION_FOLDER_DEFINITIONS.slice(0, 2) },
    { label: 'Monetized PPV Sets (Full Sets)', definitions: SUBSCRIPTION_FOLDER_DEFINITIONS.slice(2, 5) },
    { label: 'Audio', definitions: SUBSCRIPTION_FOLDER_DEFINITIONS.slice(5, 6) },
    { label: 'High-Tier Fan Folders', definitions: SUBSCRIPTION_FOLDER_DEFINITIONS.slice(6) },
  ];

  return <SubViewShell title="Subscription Vault" subtitle="Choose a platform first, then keep every feed, PPV, audio, VIP, and Whale file in its own folder." onBack={onBack}>
    {!platform ? <div className="space-y-3"><SectionLabel text="Platforms" />{platforms.map((name) => <button key={name} onClick={() => setPlatform(name)} className="flex min-h-[76px] w-full items-center justify-between rounded-2xl border border-white/10 bg-[#0A0A0A] px-5 text-left transition-colors hover:border-[#FF1493]/50"><span className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF1493] text-black"><FolderOpen size={18} /></span><span className="text-base font-semibold text-white">{name}</span></span><span className="flex items-center gap-3"><ActivityStatusPill creatorId={creatorId ?? SANDBOX_CREATOR_ID} platform={name} status={statusMap.byPlatform[name] ?? 'No activity'} interactive={false} /><span className="flex items-center gap-2 text-sm text-[#888888]">{countFor(name)} items <ChevronRight size={18} /></span></span></button>)}</div>
      : !folder ? <div className="space-y-6"><button onClick={() => setPlatform(null)} className="text-sm font-semibold text-[#FF1493]">{platform} / All folders</button>{grouped.map((group) => <section key={group.label}><h2 className="mb-3 text-lg font-bold text-white">{group.label}</h2><div className="space-y-3">{group.definitions.map((definition, index) => <FolderRow key={definition.key} definition={definition} index={index + 1} count={countFor(platform, definition)} onClick={() => { setFolder(definition); if (definition.children) setTierFolder(definition); }} />)}</div></section>)}</div>
      : folder.children ? <div className="space-y-4"><button onClick={() => setFolder(null)} className="text-sm font-semibold text-[#FF1493]">{platform} / Folders</button><FolderGuideCard folder={folder} /><div className="space-y-3">{folder.children.map((child, index) => <FolderRow key={child.key} definition={child} index={index + 1} count={countFor(platform, child)} onClick={() => setFolder(child)} />)}</div></div>
      : <div className="space-y-5"><button onClick={() => setFolder(tierFolder ?? null)} className="text-sm font-semibold text-[#FF1493]">{platform} / {tierFolder ? `${tierFolder.title} / ` : ''}{folder.title}</button><FolderGuideCard folder={folder} /><div className="flex items-center justify-between gap-3"><div><h2 className="text-xl font-bold text-white">{folder.title}</h2><p className="mt-1 text-sm text-[#888888]">{countFor(platform, folder)} uploaded items</p></div><button onClick={() => setUploadOpen(true)} className="flex min-h-[52px] items-center gap-2 rounded-xl bg-[#FF1493] px-4 text-sm font-bold text-black hover:opacity-90"><Upload size={17} /> Upload</button></div><ContentGallery platform={platform} folder={folder} items={items} onRemove={onRemove} />{uploadOpen && <UploadModal platform={platform} folder={folder} onClose={() => setUploadOpen(false)} onSave={(next) => { onAddItems(next); setUploadOpen(false); }} />}</div>}
  </SubViewShell>;
}

function FolderRow({ definition, index, count, onClick }: { definition: FolderDefinition; index: number; count: number; onClick: () => void }) {
  const Icon = definition.group === 'audio' ? Mic : definition.group === 'videos' ? Video : definition.group === 'photos' ? ImageIcon : FolderOpen;
  return <button onClick={onClick} className="flex min-h-[76px] w-full items-center gap-3 rounded-2xl border border-white/10 bg-[#0A0A0A] px-4 text-left transition-colors hover:border-[#FF1493]/50"><span className="w-6 text-sm font-bold text-[#666666]">{index}</span><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF1493]/15 text-[#FF1493]"><Icon size={18} /></span><span className="min-w-0 flex-1"><span className="block text-base font-semibold text-white">{definition.title}</span><span className="mt-1 block text-sm text-[#888888]">{definition.children ? 'Open sub-folders' : `${count} ${count === 1 ? 'item' : 'items'}`}</span></span><ChevronRight size={19} className="text-[#666666]" /></button>;
}

function FolderGuideCard({ folder }: { folder: FolderDefinition }) {
  const guide = FOLDER_GUIDES[folder.key];
  return <div className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5"><p className="text-base leading-relaxed text-white">{guide.short}</p><ul className="mt-4 space-y-2">{guide.checklist.map((line) => <li key={line} className="flex gap-2 text-sm leading-relaxed text-[#888888]"><span className="mt-1 text-[#FF1493]">•</span>{line}</li>)}</ul><details className="mt-4 rounded-xl border border-[#FF1493]/20 bg-[#FF1493]/5 p-4"><summary className="cursor-pointer list-none text-sm font-bold text-[#FF1493]">Detailed Description <ChevronDown size={16} className="ml-1 inline" /></summary><div className="mt-3 space-y-3">{guide.detailed.map((line) => <p key={line} className="text-sm leading-relaxed text-[#888888]">{line}</p>)}</div></details></div>;
}

function UploadModal({ platform, folder, onClose, onSave }: { platform: string; folder: FolderDefinition; onClose: () => void; onSave: (items: SubscriptionContentItem[]) => void }) {
  const [files, setFiles] = useState<File[]>([]);
  const [description, setDescription] = useState('');
  const [fanName, setFanName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const accept = folder.group === 'audio' ? 'audio/*' : folder.group === 'videos' ? 'video/*' : folder.group === 'photos' ? 'image/*' : 'image/*,video/*,audio/*';
  const save = async () => {
    if (!files.length || !description.trim() || (folder.fanRequired && !fanName.trim())) return;
    setSaving(true); setError('');
    const results: SubscriptionContentItem[] = [];
    for (const file of files) { const result = await readMediaFile(file); results.push({ id: newId(), platform, folder: folder.key, kind: result.kind, name: result.name, size: result.size, src: result.src, dataUrl: result.dataUrl, persisted: result.persisted, description: description.trim(), fanName: fanName.trim(), created_at: new Date().toISOString() }); }
    if (!results.length) setError('Those files could not be read. Please try again.'); else onSave(results);
    setSaving(false);
  };
  return <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"><button className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} aria-label="Close upload" /><div className="relative max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-white/10 bg-[#0A0A0A] p-6 sm:max-w-lg sm:rounded-3xl"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#FF1493]">{folder.title}</p><h2 className="mt-2 text-xl font-bold text-white">Upload vault content</h2></div><button onClick={onClose} className="rounded-xl p-2 text-[#888888] hover:bg-white/5 hover:text-white" aria-label="Close"><X size={20} /></button></div><label className="mt-6 flex min-h-[90px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#FF1493]/40 bg-[#FF1493]/5 px-4 text-center"><ImagePlus size={22} className="text-[#FF1493]" /><span className="mt-2 text-sm font-semibold text-white">Choose {folder.group === 'audio' ? 'voice notes' : 'files'}</span><span className="mt-1 text-xs text-[#888888]">{files.length ? `${files.length} selected` : 'Local files stay on this device'}</span><input type="file" multiple accept={accept} className="sr-only" onChange={(event) => setFiles(Array.from(event.target.files ?? []))} /></label>{folder.fanRequired && <div className="mt-4"><Field label="Fan Name / Username" value={fanName} onChange={setFanName} placeholder="Required for VIP and Whale content" /></div>}<label className="mt-4 block text-sm font-semibold text-white">Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Example: Red lace lingerie set — 6 photos + 2-min shower teaser video" rows={4} className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#111111] p-3 text-base font-normal text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]" /></label>{error && <p className="mt-3 text-sm text-red-300">{error}</p>}<button onClick={save} disabled={saving || !files.length || !description.trim() || (folder.fanRequired && !fanName.trim())} className="mt-5 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-[#FF1493] text-base font-bold text-black hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"><Upload size={18} />{saving ? 'Saving…' : 'Save / Upload'}</button></div></div>;
}

function ContentGallery({ platform, folder, items, onRemove }: { platform: string; folder: FolderDefinition; items: SubscriptionContentItem[]; onRemove: (id: string) => void }) {
  const folderItems = items.filter((item) => item.platform === platform && item.folder === folder.key);
  const visualItems = folderItems.filter((item) => item.kind !== 'audio');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  if (!folderItems.length) return <EmptyState icon={folder.group === 'audio' ? Mic : ImageIcon} text="No content uploaded here yet" />;
  return <div className="space-y-4"><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{folderItems.map((item) => <MediaCard key={item.id} item={item} onOpen={() => item.kind !== 'audio' && setLightboxIndex(visualItems.findIndex((visual) => visual.id === item.id))} onRemove={() => onRemove(item.id)} />)}</div>{lightboxIndex !== null && <Lightbox items={visualItems} index={lightboxIndex} onChange={setLightboxIndex} onClose={() => setLightboxIndex(null)} />}</div>;
}

function MediaCard({ item, onOpen, onRemove }: { item: SubscriptionContentItem; onOpen: () => void; onRemove: () => void }) {
  return <article className="overflow-hidden rounded-2xl border border-white/10 bg-[#0A0A0A]">{item.kind === 'audio' ? <div className="p-4"><div className="flex h-20 items-center justify-center rounded-xl bg-[#111111] text-[#FF1493]"><Mic size={26} /></div><audio controls src={item.src} className="mt-3 w-full" /></div> : <button onClick={onOpen} className="block aspect-square w-full bg-[#111111]" aria-label={`Open ${item.name}`}>{item.kind === 'video' ? <video src={item.src} className="h-full w-full object-cover" muted playsInline /> : <img src={item.src} alt={item.description} className="h-full w-full object-cover" />}</button>}<div className="p-4"><div className="flex flex-wrap gap-2">{item.fanName && <span className="rounded-full border border-[#FF1493]/30 bg-[#FF1493]/10 px-2 py-1 text-[11px] font-semibold text-[#FF1493]">{item.fanName}</span>}<span className="text-xs text-[#666666]">{formatDateTime(item.created_at)}</span></div><p className="mt-2 text-sm leading-relaxed text-white">{item.description}</p><p className="mt-1 text-xs text-[#666666]">{formatBytes(item.size)}{!item.persisted && ' · session only'}</p><button onClick={onRemove} className="mt-3 flex min-h-[42px] items-center gap-2 text-sm font-semibold text-red-300 hover:text-red-200"><Trash2 size={15} /> Remove</button></div></article>;
}

function Lightbox({ items, index, onChange, onClose }: { items: SubscriptionContentItem[]; index: number; onChange: (index: number) => void; onClose: () => void }) {
  const item = items[index];
  const previous = () => onChange((index - 1 + items.length) % items.length);
  const next = () => onChange((index + 1) % items.length);
  return <div className="fixed inset-0 z-[60] flex flex-col bg-black p-4 sm:p-8"><div className="flex items-center justify-between"><p className="text-sm text-[#888888]">{index + 1} of {items.length}</p><button onClick={onClose} className="rounded-xl p-3 text-white hover:bg-white/10" aria-label="Close gallery"><X size={22} /></button></div><div className="flex min-h-0 flex-1 items-center justify-center gap-3 py-5"><button onClick={previous} className="flex min-h-[48px] items-center rounded-xl border border-white/10 px-3 text-sm font-bold text-white hover:border-[#FF1493]">Previous</button><div className="flex h-full min-h-0 flex-1 items-center justify-center">{item.kind === 'video' ? <video src={item.src} controls autoPlay playsInline className="max-h-full max-w-full rounded-xl" /> : <img src={item.src} alt={item.description} className="max-h-full max-w-full rounded-xl object-contain" />}</div><button onClick={next} className="flex min-h-[48px] items-center rounded-xl border border-white/10 px-3 text-sm font-bold text-white hover:border-[#FF1493]">Next</button></div><div className="flex items-center gap-2 overflow-x-auto pb-2">{items.map((entry, entryIndex) => <button key={entry.id} onClick={() => onChange(entryIndex)} className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 ${entryIndex === index ? 'border-[#FF1493]' : 'border-white/10'}`}>{entry.kind === 'video' ? <video src={entry.src} className="h-full w-full object-cover" muted /> : <img src={entry.src} alt="" className="h-full w-full object-cover" />}</button>)}</div></div>;
}

function ScriptsView({ onBack }: { onBack: () => void }) {
  const { creatorId } = useModelPortal();
  const effectiveCreatorId = creatorId ?? SANDBOX_CREATOR_ID;
  const [entries, setEntries] = useState<ScriptPpvEntry[] | null>(null);

  useEffect(() => {
    const rebuild = () => {
      setEntries(loadAllScripts(effectiveCreatorId));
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
  }, [effectiveCreatorId]);

  const scripts = entries ?? [];
  return <SubViewShell title="Scripts & PPV Flows" subtitle="Shot sequences and scripts written by your agency. Follow each step to move chatters from a free hook into a structured, higher-value bundle." onBack={onBack}>{scripts.length === 0 ? <EmptyState icon={CirclePlay} text="No scripts or PPV flows added by your agency yet." /> : <div className="space-y-3">{scripts.map((entry) => {
    const stamp = formatScriptStamp(entry.updatedAt || entry.createdAt || '');
    const pill = entry.category === SCRIPT_PPV_CUSTOM_CATEGORY ? safeTrim(entry.customTag) || 'Custom' : entry.category;
    return <article key={entry.id} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex flex-wrap items-center gap-2"><span className="shrink-0 rounded-full border border-[#FF1493]/30 bg-[#FF1493]/10 px-2 py-1 text-xs font-semibold text-[#FF1493]">{pill}</span>{safeTrim(entry.title) && <h2 className="text-base font-bold text-white">{entry.title}</h2>}</div><CopyButton value={[entry.title, entry.text].filter(Boolean).join('\n\n')} /></div><p className="mt-3 whitespace-pre-wrap text-base leading-relaxed text-white">{entry.text}</p><p className="mt-3 text-xs text-[#666666]">{stamp}</p></article>;
  })}</div>}</SubViewShell>;
}

function OrdersView({ orders, onBack }: { orders: CustomFanOrder[]; onBack: () => void }) {
  const visible = orders;
  return <SubViewShell title="Custom Fan Orders" subtitle="Custom requests sent by your agency, including the agreed price for each order." onBack={onBack}>{visible.length === 0 ? <EmptyState icon={Heart} text="No custom fan orders from your agency yet" /> : <div className="space-y-3">{visible.map((order) => <article key={order.id} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-[#FF1493]/30 bg-[#FF1493]/10 px-2 py-1 text-xs font-semibold text-[#FF1493]">{order.platform}</span><span className="rounded-full border border-white/10 px-2 py-1 text-xs font-semibold text-[#888888]">{order.tier}</span>{safeTrim(order.tag) && <span className="rounded-full border border-[#FF1493]/30 bg-[#FF1493]/10 px-2 py-1 text-xs font-semibold text-[#FF1493]">{order.tag}</span>}{safeTrim(order.price) && <span className="rounded-full border border-[#FF1493]/30 bg-[#FF1493]/10 px-2 py-1 text-xs font-semibold text-[#FF1493]">{order.price}</span>}{order.completed && <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-1 text-xs font-semibold text-emerald-300">Completed</span>}</div><h2 className="mt-3 text-base font-bold text-white">{order.fanName}</h2><p className="mt-2 text-sm leading-relaxed text-white">{order.request}</p><p className="mt-3 text-sm text-[#888888]">Due {order.dueDate}</p></article>)}</div>}</SubViewShell>;
}

function PromosView({ creatorId, onBack }: { creatorId: string; onBack: () => void }) {
  const [ideas, setIdeas] = useState<PromoIdeaEntry[] | null>(null);

  useEffect(() => {
    const rebuild = () => setIdeas(loadPromoIdeas(creatorId));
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
  }, [creatorId]);

  const list = ideas ?? [];
  return <SubViewShell title="Feed & Promo Ideas" subtitle="Promo prompts written by your agency to keep the wall active and make each paid bundle feel like the next step." onBack={onBack}>{list.length === 0 ? <EmptyState icon={Lightbulb} text="No promo ideas added by your agency yet." /> : <div className="space-y-3">{list.map((idea) => {
    const stamp = formatPromoStamp(idea.updatedAt || idea.createdAt || '');
    const pill = idea.tag === PROMO_IDEAS_CUSTOM_TAG ? safeTrim(idea.customTag) || 'Custom' : idea.tag;
    return <article key={idea.id} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex flex-wrap items-center gap-2"><span className="shrink-0 rounded-full border border-[#FF1493]/30 bg-[#FF1493]/10 px-2 py-1 text-xs font-semibold text-[#FF1493]">{pill}</span>{safeTrim(idea.title) && <h2 className="text-base font-bold text-white">{idea.title}</h2>}</div><CopyButton value={[idea.title, idea.text].filter(Boolean).join('\n\n')} /></div><p className="mt-3 whitespace-pre-wrap text-base leading-relaxed text-white">{idea.text}</p><p className="mt-3 text-xs text-[#666666]">{stamp}</p></article>;
  })}</div>}</SubViewShell>;
}

function NotesView({ notes, onBack, onSave }: { notes: PageNote[]; onBack: () => void; onSave: (notes: PageNote[]) => void }) {
  const [active, setActive] = useState<NoteCategory>(NOTE_CATEGORIES[0]);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const visible = notes.filter((note) => note.category === active);
  const customNotes = notes.filter((note) => !NOTE_CATEGORIES.includes(note.category as NoteCategory));
  const add = () => { if (!title.trim() || !body.trim()) return; onSave([{ id: newId(), category: active, customTag: '', title: title.trim(), body: body.trim(), created_at: new Date().toISOString() }, ...notes]); setTitle(''); setBody(''); setAdding(false); };
  return <SubViewShell title="Page Notes & Rules" subtitle="Keep account boundaries, look updates, and chatter context easy to find." onBack={onBack} action={<button onClick={() => setAdding((value) => !value)} className="flex min-h-[50px] items-center gap-2 rounded-xl bg-[#FF1493] px-4 text-sm font-bold text-black"><Plus size={17} /> Add Note</button>}><Tabs items={NOTE_CATEGORIES} active={active} onChange={(value) => setActive(value as NoteCategory)} />{adding && <NoteForm title={title} body={body} onTitle={setTitle} onBody={setBody} onSave={add} />}{visible.length === 0 ? <EmptyState icon={FileText} text="No notes added in this category yet" /> : <div className="space-y-3">{visible.map((note) => <article key={note.id} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5"><div className="flex items-start justify-between gap-4"><div><h2 className="text-base font-bold text-white">{note.title}</h2><p className="mt-2 whitespace-pre-wrap text-base leading-relaxed text-[#888888]">{note.body}</p><p className="mt-3 text-xs text-[#666666]">{formatDateTime(note.created_at)}</p></div><button onClick={() => onSave(notes.filter((entry) => entry.id !== note.id))} className="rounded-xl p-2 text-[#888888] hover:text-red-300" aria-label="Delete note"><Trash2 size={17} /></button></div></article>)}</div>}{customNotes.length > 0 && <div className="space-y-3"><p className="text-xs font-bold uppercase tracking-[0.24em] text-[#888888]">Custom Notes from your agency</p>{customNotes.map((note) => <article key={note.id} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-[#FF1493]/30 bg-[#FF1493]/10 px-2 py-1 text-xs font-semibold text-[#FF1493]">{safeTrim(note.customTag) || 'Custom'}</span>{safeTrim(note.title) && <h2 className="text-base font-bold text-white">{note.title}</h2>}</div><p className="mt-2 whitespace-pre-wrap text-base leading-relaxed text-white">{note.body}</p><p className="mt-3 text-xs text-[#666666]">{formatDateTime(note.created_at)}</p></article>)}</div>}</SubViewShell>;
}

function NoteForm({ title, body, onTitle, onBody, onSave, submitLabel = 'Save Note' }: { title: string; body: string; onTitle: (value: string) => void; onBody: (value: string) => void; onSave: () => void; submitLabel?: string }) {
  return <div className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5"><Field label="Title" value={title} onChange={onTitle} placeholder="A short reminder" /><label className="mt-4 block text-sm font-semibold text-white">Details<textarea value={body} onChange={(event) => onBody(event.target.value)} rows={4} placeholder="Write the note here" className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#111111] p-3 text-base font-normal text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]" /></label><button onClick={onSave} disabled={!title.trim() || !body.trim()} className="mt-4 min-h-[50px] rounded-xl bg-[#FF1493] px-5 text-sm font-bold text-black disabled:opacity-40">{submitLabel}</button></div>;
}

function Tabs({ items, active, onChange }: { items: string[]; active: string; onChange: (value: string) => void }) {
  return <div className="flex gap-2 overflow-x-auto pb-1">{items.map((item) => <button key={item} onClick={() => onChange(item)} className={`min-h-[48px] shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors ${active === item ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]' : 'border-white/10 bg-[#0A0A0A] text-[#888888] hover:text-white'}`}>{item}</button>)}</div>;
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <label className="block text-sm font-semibold text-white">{label}<input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]" /></label>;
}

function SelectField({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return <label className="text-sm font-semibold text-white">{label}<select value={value} onChange={(event) => onChange(event.target.value)} className="mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal text-white outline-none focus:border-[#FF1493]">{options.map((option) => <option key={option}>{option}</option>)}</select></label>;
}

function SectionLabel({ text }: { text: string }) { return <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#888888]">{text}</p>; }

function EmptyState({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return <div className="flex min-h-[150px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-[#0A0A0A] p-8 text-center"><Icon size={25} className="text-[#FF1493]" /><p className="mt-3 text-base leading-relaxed text-[#888888]">{text}</p></div>;
}
