import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, CalendarClock, Check, ChevronDown, ChevronRight, Clock3, Copy, FolderOpen, Image as ImageIcon, Gift, ImagePlus, Lightbulb, Megaphone, Mic, PhoneCall, CirclePlay as PlayCircle, Plus, StickyNote, Trash2, Upload, Video, X } from 'lucide-react';
import { useModelPortal } from '@/components/ModelPortalProvider';
import { SANDBOX_CREATOR_ID } from '@/lib/creatorStore';
import { safeTrim } from '@/lib/strings';
import {
  PLAYBOOK_SECTIONS,
  formatPlaybookStamp,
  loadPlaybookEntries,
  onPlaybookChange,
  type PlaybookEntry,
  type PlaybookKind,
} from '@/lib/offPlatformPlaybook';
import ActivityStatusPill, { usePlatformMetrics } from '@/components/ActivityStatusPill';
import {
  AGENCY_IDEAS,
  FOLDER_GUIDES,
  OFF_PLATFORM_FOLDER_DEFINITIONS,
  formatBytes,
  formatDate,
  formatDateTime,
  loadCalls,
  loadContent,
  loadLiveUpdates,
  loadNotes,
  loadOffPlatformPlatforms,
  newId,
  readMediaFile,
  saveCalls,
  saveContent,
  saveLiveUpdates,
  saveNotes,
  type AgencyIdea,
  type ChatterNote,
  type FolderDefinition,
  type LiveUpdate,
  type MediaKind,
  type OffPlatformCall,
  type OffPlatformContentItem,
  type OffPlatformFolderKey,
} from '@/lib/modelOffPlatform';

type Panel = 'requests' | 'scripts' | 'promo' | 'content' | 'updates' | 'ideas' | 'notes' | 'calls' | null;

const QUICK_LINKS: Array<{
  key: Exclude<Panel, null>;
  title: string;
  subtitle: string;
  icon: typeof FolderOpen;
}> = [
  { key: 'requests', title: 'Custom Requests', subtitle: 'Custom fan orders & content requests from the agency', icon: Gift },
  { key: 'scripts', title: 'Scripts', subtitle: 'Scripts & PPV flows written for your apps', icon: PlayCircle },
  { key: 'promo', title: 'App Promo Content', subtitle: 'Promo ideas & hooks for your apps', icon: Megaphone },
  { key: 'content', title: 'Content Folder', subtitle: 'Upload daily photos, videos & voice notes per app', icon: FolderOpen },
  { key: 'updates', title: 'Live Updates', subtitle: 'Post what you’re doing right now for chatters', icon: PlayCircle },
  { key: 'ideas', title: 'Ideas', subtitle: 'Agency prompts & proven off-platform content ideas', icon: Lightbulb },
  { key: 'notes', title: 'Notes', subtitle: 'Important chatter notes, boundaries & fan context', icon: StickyNote },
  { key: 'calls', title: 'Voice & Video Calls', subtitle: 'Upcoming scheduled calls & availability', icon: PhoneCall },
];

const PLAYBOOK_PANELS: Record<
  'requests' | 'scripts' | 'promo',
  { kind: PlaybookKind; title: string; subtitle: string; empty: string; icon: typeof FolderOpen }
> = {
  requests: { kind: 'orders', title: 'Custom Requests', subtitle: 'Custom fan orders and content requests the agency wrote for your apps.', empty: 'No custom requests from the agency yet', icon: Gift },
  scripts: { kind: 'scripts', title: 'Scripts', subtitle: 'Scripts and chat flows the agency wrote for your apps.', empty: 'No scripts from the agency yet', icon: PlayCircle },
  promo: { kind: 'promo', title: 'App Promo Content', subtitle: 'Promo ideas and hooks the agency wrote for your apps.', empty: 'No promo content from the agency yet', icon: Megaphone },
};

export default function ModelOffPlatform() {
  const { creatorId } = useModelPortal();
  const effectiveCreatorId = creatorId ?? SANDBOX_CREATOR_ID;
  const [panel, setPanel] = useState<Panel>(null);
  const [platforms, setPlatforms] = useState<string[]>([]);
  const statusMap = usePlatformMetrics(effectiveCreatorId);
  const [content, setContent] = useState<OffPlatformContentItem[]>([]);
  const [updates, setUpdates] = useState<LiveUpdate[]>([]);
  const [notes, setNotes] = useState<ChatterNote[]>([]);
  const [calls, setCalls] = useState<OffPlatformCall[]>([]);
  const [playbookPlatforms, setPlaybookPlatforms] = useState<string[]>([]);
  const [playbookEntries, setPlaybookEntries] = useState<Record<string, PlaybookEntry[]>>({});

  useEffect(() => {
    const rebuildPlaybook = () => {
      const roster = loadOffPlatformPlatforms(effectiveCreatorId);
      setPlaybookPlatforms(roster);
      const next: Record<string, PlaybookEntry[]> = {};
      roster.forEach((platform) => {
        next[platform] = PLAYBOOK_SECTIONS.flatMap((section) => loadPlaybookEntries(effectiveCreatorId, platform, section.kind));
      });
      setPlaybookEntries(next);
    };
    setPlatforms(loadOffPlatformPlatforms(effectiveCreatorId));
    setContent(loadContent(effectiveCreatorId));
    setUpdates(loadLiveUpdates(effectiveCreatorId));
    setNotes(loadNotes(effectiveCreatorId));
    setCalls(loadCalls(effectiveCreatorId));
    rebuildPlaybook();
    return onPlaybookChange(rebuildPlaybook);
  }, [effectiveCreatorId]);

  const addContent = (items: OffPlatformContentItem[]) => {
    setContent((current) => {
      const next = [...current, ...items];
      saveContent(effectiveCreatorId, next);
      return next;
    });
  };

  const removeContent = (id: string) => {
    setContent((current) => {
      const item = current.find((entry) => entry.id === id);
      if (item?.src.startsWith('blob:')) URL.revokeObjectURL(item.src);
      const next = current.filter((entry) => entry.id !== id);
      saveContent(effectiveCreatorId, next);
      return next;
    });
  };

  const saveUpdateList = (next: LiveUpdate[]) => {
    saveLiveUpdates(effectiveCreatorId, next);
    setUpdates(next);
  };

  const saveNoteList = (next: ChatterNote[]) => {
    saveNotes(effectiveCreatorId, next);
    setNotes(next);
  };

  const saveCallList = (next: OffPlatformCall[]) => {
    saveCalls(effectiveCreatorId, next);
    setCalls(next);
  };

  if (panel === 'requests' || panel === 'scripts' || panel === 'promo') {
    return <PlaybookReadonlyView config={PLAYBOOK_PANELS[panel]} platforms={playbookPlatforms} playbook={playbookEntries} onBack={() => setPanel(null)} />;
  }
  if (panel === 'content') {
    return (
      <ContentFolderView
        platforms={platforms}
        items={content}
        onBack={() => setPanel(null)}
        onAddItems={addContent}
        onRemove={removeContent}
      />
    );
  }

  if (panel === 'updates') return <LiveUpdatesView updates={updates} onSave={saveUpdateList} onBack={() => setPanel(null)} />;
  if (panel === 'ideas') return <AgencyIdeasView onBack={() => setPanel(null)} onOpenContent={() => setPanel('content')} />;
  if (panel === 'notes') return <NotesView notes={notes} onSave={saveNoteList} onBack={() => setPanel(null)} />;
  if (panel === 'calls') return <CallsView calls={calls} platforms={platforms} onSave={saveCallList} onBack={() => setPanel(null)} />;

  return (
    <div className="w-full space-y-8">
      <section className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FF1493] text-black">
            <PhoneCall size={23} />
          </span>
          <div className="min-w-0">
            <h1 className="text-[25px] font-bold leading-tight text-white">Off-Platform Apps</h1>
            <p className="mt-2 text-base leading-relaxed text-[#888888]">Daily snaps, voice notes, live updates, and VIP content for your chatters.</p>
          </div>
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
      <button onClick={onBack} className="flex min-h-[48px] items-center gap-2 rounded-xl px-1 text-base font-semibold text-[#FF1493] transition-colors hover:text-white">
        <ArrowLeft size={20} /> Back
      </button>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[25px] font-bold text-white">{title}</h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-[#888888]">{subtitle}</p>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

function ContentFolderView({ platforms, items, onBack, onAddItems, onRemove }: { platforms: string[]; items: OffPlatformContentItem[]; onBack: () => void; onAddItems: (items: OffPlatformContentItem[]) => void; onRemove: (id: string) => void }) {
  const [platform, setPlatform] = useState<string | null>(null);
  const [folder, setFolder] = useState<FolderDefinition | null>(null);
  const [tierFolder, setTierFolder] = useState<FolderDefinition | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const { creatorId } = useModelPortal();
  const statusMap = usePlatformMetrics(creatorId ?? SANDBOX_CREATOR_ID);

  const countsFor = (platformName: string, folderKey?: OffPlatformFolderKey) => items.filter((item) => item.platform === platformName && (!folderKey || item.folder === folderKey)).length;
  const folderTitle = folder?.title ?? 'Content Folder';

  return (
    <SubViewShell title="Content Folder" subtitle="Choose an app, then keep each daily content type in its own folder." onBack={onBack}>
      {!platform ? (
        <div className="space-y-3">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#888888]">Apps</p>
          {platforms.map((name) => (
            <button key={name} onClick={() => setPlatform(name)} className="flex min-h-[72px] w-full items-center justify-between rounded-2xl border border-white/10 bg-[#0A0A0A] px-5 text-left transition-colors hover:border-[#FF1493]/50">
              <span className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF1493] text-black"><FolderOpen size={18} /></span><span className="text-base font-semibold text-white">{name}</span></span>
              <span className="flex items-center gap-3"><ActivityStatusPill creatorId={creatorId ?? SANDBOX_CREATOR_ID} platform={name} status={statusMap.byPlatform[name] ?? 'No activity'} interactive={false} /><span className="flex items-center gap-2 text-sm text-[#888888]">{countsFor(name)} items <ChevronRight size={18} /></span></span>
            </button>
          ))}
        </div>
      ) : !folder ? (
        <div className="space-y-4">
          <button onClick={() => setPlatform(null)} className="text-sm font-semibold text-[#FF1493]">{platform} / All folders</button>
          <div className="space-y-3">
            {OFF_PLATFORM_FOLDER_DEFINITIONS.map((definition, index) => (
              <FolderRow key={definition.key} definition={definition} index={index + 1} count={countsFor(platform, definition.key)} onClick={() => { setFolder(definition); setTierFolder(definition.children ? definition : null); }} />
            ))}
          </div>
        </div>
      ) : folder.children ? (
        <div className="space-y-4">
          <button onClick={() => setFolder(null)} className="text-sm font-semibold text-[#FF1493]">{platform} / Folders</button>
          <FolderGuideCard folder={folder} />
          <div className="space-y-3">
            {folder.children.map((child, index) => <FolderRow key={child.key} definition={child} index={index + 1} count={countsFor(platform, child.key)} onClick={() => setFolder(child)} />)}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <button onClick={() => setFolder(tierFolder ?? null)} className="text-sm font-semibold text-[#FF1493]">{platform} / {tierFolder ? `${tierFolder.title} / ` : ''}{folderTitle}</button>
          <FolderGuideCard folder={folder} />
          <div className="flex items-center justify-between gap-3">
            <div><h2 className="text-xl font-bold text-white">{folder.title}</h2><p className="mt-1 text-sm text-[#888888]">{countsFor(platform, folder.key)} uploaded items</p></div>
            <button onClick={() => setUploadOpen(true)} className="flex min-h-[52px] items-center gap-2 rounded-xl bg-[#FF1493] px-4 text-sm font-bold text-black transition-opacity hover:opacity-90"><Upload size={17} /> Upload</button>
          </div>
          <ContentGallery platform={platform} folder={folder} items={items} onRemove={onRemove} />
          {uploadOpen && <UploadModal platform={platform} folder={folder} onClose={() => setUploadOpen(false)} onSave={(next) => { onAddItems(next); setUploadOpen(false); }} />}
        </div>
      )}
    </SubViewShell>
  );
}

function FolderRow({ definition, index, count, onClick }: { definition: FolderDefinition; index: number; count: number; onClick: () => void }) {
  const Icon = definition.group === 'photos' ? ImageIcon : definition.group === 'videos' ? Video : definition.group === 'audio' ? Mic : FolderOpen;
  return <button onClick={onClick} className="flex min-h-[72px] w-full items-center gap-3 rounded-2xl border border-white/10 bg-[#0A0A0A] px-4 text-left transition-colors hover:border-[#FF1493]/50"><span className="w-6 text-sm font-bold text-[#666666]">{index}</span><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF1493]/15 text-[#FF1493]"><Icon size={18} /></span><span className="min-w-0 flex-1"><span className="block text-base font-semibold text-white">{definition.title}</span><span className="mt-1 block text-sm text-[#888888]">{definition.children ? 'Open sub-folders' : `${count} ${count === 1 ? 'item' : 'items'}`}</span></span><ChevronRight size={19} className="text-[#666666]" /></button>;
}

function FolderGuideCard({ folder }: { folder: FolderDefinition }) {
  const guide = FOLDER_GUIDES[folder.key];
  return <div className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5"><p className="text-base leading-relaxed text-white">{guide.short}</p><ul className="mt-4 space-y-2">{guide.checklist.map((line) => <li key={line} className="flex gap-2 text-sm leading-relaxed text-[#888888]"><span className="mt-1 text-[#FF1493]">•</span>{line}</li>)}</ul><details className="mt-4 rounded-xl border border-[#FF1493]/20 bg-[#FF1493]/5 p-4"><summary className="cursor-pointer list-none text-sm font-bold text-[#FF1493]">Detailed Description <ChevronDown size={16} className="ml-1 inline" /></summary><div className="mt-3 space-y-3">{guide.detailed.map((line) => <p key={line} className="text-sm leading-relaxed text-[#888888]">{line}</p>)}</div></details></div>;
}

function UploadModal({ platform, folder, onClose, onSave }: { platform: string; folder: FolderDefinition; onClose: () => void; onSave: (items: OffPlatformContentItem[]) => void }) {
  const [files, setFiles] = useState<File[]>([]);
  const [description, setDescription] = useState('');
  const [fanName, setFanName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const isTier = folder.fanRequired;
  const accept = folder.group === 'photos' ? 'image/*' : folder.group === 'videos' ? 'video/*' : folder.group === 'audio' ? 'audio/*' : 'image/*,video/*,audio/*';

  const save = async () => {
    if (!files.length || !description.trim() || (isTier && !fanName.trim())) return;
    setSaving(true);
    setError('');
    const results: OffPlatformContentItem[] = [];
    for (const file of files) {
      const result = await readMediaFile(file);
      results.push({ id: newId(), platform, folder: folder.key, kind: result.kind, name: result.name, size: result.size, src: result.src, dataUrl: result.dataUrl, persisted: result.persisted, description: description.trim(), fanName: fanName.trim(), created_at: new Date().toISOString() });
    }
    if (!results.length) setError('Those files could not be read. Please try again.');
    else onSave(results);
    setSaving(false);
  };

  return <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"><button className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} aria-label="Close upload" /><div className="relative max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-white/10 bg-[#0A0A0A] p-6 sm:max-w-lg sm:rounded-3xl"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#FF1493]">{folder.title}</p><h2 className="mt-2 text-xl font-bold text-white">Upload content</h2></div><button onClick={onClose} className="rounded-xl p-2 text-[#888888] hover:bg-white/5 hover:text-white" aria-label="Close"><X size={20} /></button></div><label className="mt-6 flex min-h-[90px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#FF1493]/40 bg-[#FF1493]/5 px-4 text-center"><ImagePlus size={22} className="text-[#FF1493]" /><span className="mt-2 text-sm font-semibold text-white">Choose {folder.group === 'audio' ? 'voice notes' : 'files'}</span><span className="mt-1 text-xs text-[#888888]">{files.length ? `${files.length} selected` : 'Local files stay on this device'}</span><input type="file" multiple accept={accept} className="sr-only" onChange={(event) => setFiles(Array.from(event.target.files ?? []))} /></label>{isTier && <Field label="Fan Name / Username" value={fanName} onChange={setFanName} placeholder="Required for VIP and Whale content" /> }<label className="mt-4 block text-sm font-semibold text-white">Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What is in this photo, video, or voice note?" rows={4} className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#111111] p-3 text-base text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]" /></label>{error && <p className="mt-3 text-sm text-red-300">{error}</p>}<button onClick={save} disabled={saving || !files.length || !description.trim() || (isTier && !fanName.trim())} className="mt-5 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-[#FF1493] text-base font-bold text-black transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"><Upload size={18} />{saving ? 'Saving…' : 'Save / Upload'}</button></div></div>;
}

function ContentGallery({ platform, folder, items, onRemove }: { platform: string; folder: FolderDefinition; items: OffPlatformContentItem[]; onRemove: (id: string) => void }) {
  const folderItems = items.filter((item) => item.platform === platform && item.folder === folder.key);
  const visualItems = folderItems.filter((item) => item.kind !== 'audio');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  if (!folderItems.length) return <EmptyState icon={folder.group === 'audio' ? Mic : ImageIcon} text="No content uploaded here yet" />;
  return <div className="space-y-4"><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{folderItems.map((item) => <MediaCard key={item.id} item={item} visualIndex={visualItems.findIndex((visual) => visual.id === item.id)} onOpen={() => item.kind !== 'audio' && setLightboxIndex(visualItems.findIndex((visual) => visual.id === item.id))} onRemove={() => onRemove(item.id)} />)}</div>{lightboxIndex !== null && <Lightbox items={visualItems} index={lightboxIndex} onChange={setLightboxIndex} onClose={() => setLightboxIndex(null)} />}</div>;
}

function MediaCard({ item, visualIndex, onOpen, onRemove }: { item: OffPlatformContentItem; visualIndex: number; onOpen: () => void; onRemove: () => void }) {
  return <article className="overflow-hidden rounded-2xl border border-white/10 bg-[#0A0A0A]">{item.kind === 'audio' ? <div className="p-4"><div className="flex h-20 items-center justify-center rounded-xl bg-[#111111] text-[#FF1493]"><Mic size={26} /></div><audio controls src={item.src} className="mt-3 w-full" /></div> : <button onClick={onOpen} className="block aspect-square w-full bg-[#111111]" aria-label={`Open ${item.name}`}>{item.kind === 'video' ? <video src={item.src} className="h-full w-full object-cover" muted playsInline /> : <img src={item.src} alt={item.description} className="h-full w-full object-cover" />}</button>}<div className="p-4"><div className="flex flex-wrap gap-2">{item.fanName && <span className="rounded-full border border-[#FF1493]/30 bg-[#FF1493]/10 px-2 py-1 text-[11px] font-semibold text-[#FF1493]">{item.fanName}</span>}<span className="text-xs text-[#666666]">{formatDateTime(item.created_at)}</span></div><p className="mt-2 text-sm leading-relaxed text-white">{item.description}</p><p className="mt-1 text-xs text-[#666666]">{formatBytes(item.size)}</p><button onClick={onRemove} className="mt-3 flex min-h-[42px] items-center gap-2 text-sm font-semibold text-red-300 hover:text-red-200"><Trash2 size={15} /> Remove</button></div></article>;
}

function Lightbox({ items, index, onChange, onClose }: { items: OffPlatformContentItem[]; index: number; onChange: (index: number) => void; onClose: () => void }) {
  const item = items[index];
  const previous = () => onChange((index - 1 + items.length) % items.length);
  const next = () => onChange((index + 1) % items.length);
  return <div className="fixed inset-0 z-[60] flex flex-col bg-black p-4 sm:p-8"><div className="flex items-center justify-between"><p className="text-sm text-[#888888]">{index + 1} of {items.length}</p><button onClick={onClose} className="rounded-xl p-3 text-white hover:bg-white/10" aria-label="Close gallery"><X size={22} /></button></div><div className="flex min-h-0 flex-1 items-center justify-center gap-3 py-5"><button onClick={previous} className="flex min-h-[48px] items-center rounded-xl border border-white/10 px-3 text-sm font-bold text-white hover:border-[#FF1493]">Previous</button><div className="flex h-full min-h-0 flex-1 items-center justify-center">{item.kind === 'video' ? <video src={item.src} controls autoPlay playsInline className="max-h-full max-w-full rounded-xl" /> : <img src={item.src} alt={item.description} className="max-h-full max-w-full rounded-xl object-contain" />}</div><button onClick={next} className="flex min-h-[48px] items-center rounded-xl border border-white/10 px-3 text-sm font-bold text-white hover:border-[#FF1493]">Next</button></div><div className="flex items-center gap-2 overflow-x-auto pb-2">{items.map((entry, entryIndex) => <button key={entry.id} onClick={() => onChange(entryIndex)} className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 ${entryIndex === index ? 'border-[#FF1493]' : 'border-white/10'}`}>{entry.kind === 'video' ? <video src={entry.src} className="h-full w-full object-cover" muted /> : <img src={entry.src} alt="" className="h-full w-full object-cover" />}</button>)}</div></div>;
}

function LiveUpdatesView({ updates, onSave, onBack }: { updates: LiveUpdate[]; onSave: (next: LiveUpdate[]) => void; onBack: () => void }) {
  const chips = ['Just Woke Up', 'At the Gym', 'Getting Ready', 'Out for Coffee / Food', 'Chilling in Bed', 'About to Sleep'];
  const [text, setText] = useState('');
  const [selfie, setSelfie] = useState<File | null>(null);
  const [posting, setPosting] = useState(false);
  const post = async () => { if (!text.trim()) return; setPosting(true); const media = selfie ? await readMediaFile(selfie) : null; const next: LiveUpdate = { id: newId(), text: text.trim(), src: media?.src, dataUrl: media?.dataUrl, created_at: new Date().toISOString() }; onSave([next, ...updates]); setText(''); setSelfie(null); setPosting(false); };
  return <SubViewShell title="Live Updates" subtitle="Share a small, real moment so your chatters know what you are doing right now." onBack={onBack}><div className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5"><label className="block text-base font-semibold text-white">What are you doing right now?<textarea value={text} onChange={(event) => setText(event.target.value)} rows={3} placeholder="Write a quick update…" className="mt-3 w-full resize-none rounded-xl border border-white/10 bg-[#111111] p-3 text-base text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]" /></label><div className="mt-4 flex flex-wrap gap-2">{chips.map((chip) => <button key={chip} onClick={() => setText(chip)} className="min-h-[44px] rounded-full border border-[#FF1493]/30 bg-[#FF1493]/10 px-3 text-sm font-semibold text-[#FF1493] hover:bg-[#FF1493]/20">{chip}</button>)}</div><div className="mt-4 flex flex-wrap items-center justify-between gap-3"><label className="flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#111111] px-4 text-sm font-semibold text-[#888888] hover:text-white"><ImagePlus size={17} /> {selfie ? selfie.name : 'Add a quick selfie'}<input type="file" accept="image/*" className="sr-only" onChange={(event) => setSelfie(event.target.files?.[0] ?? null)} /></label><button onClick={post} disabled={posting || !text.trim()} className="min-h-[52px] rounded-xl bg-[#FF1493] px-5 text-base font-bold text-black disabled:opacity-40">{posting ? 'Posting…' : 'Post Update'}</button></div></div><div className="space-y-3">{updates.length === 0 ? <EmptyState icon={PlayCircle} text="No live updates posted today" /> : updates.map((update) => <article key={update.id} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">{update.src && <img src={update.src} alt="Live update" className="mb-4 max-h-72 w-full rounded-xl object-cover" />}<div className="flex items-start justify-between gap-4"><div><p className="text-base leading-relaxed text-white">{update.text}</p><p className="mt-2 text-sm text-[#666666]">{formatDateTime(update.created_at)}</p></div><button onClick={() => onSave(updates.filter((entry) => entry.id !== update.id))} className="rounded-xl p-2 text-[#888888] hover:bg-white/5 hover:text-red-300" aria-label="Delete update"><Trash2 size={17} /></button></div></article>)}</div></SubViewShell>;
}

function AgencyIdeasView({ onBack, onOpenContent }: { onBack: () => void; onOpenContent: () => void }) {
  const [copied, setCopied] = useState<string | null>(null);
  const categories = ['Morning', 'Afternoon', 'Night', 'VIP / Whale Upsells'] as const;
  const copyIdea = async (idea: AgencyIdea) => { try { await navigator.clipboard.writeText(`${idea.title}: ${idea.body}`); } catch { /* Clipboard may be unavailable in preview mode. */ } setCopied(idea.id); window.setTimeout(() => setCopied(null), 1600); };
  return <SubViewShell title="Ideas" subtitle="Use these agency prompts as a starting point, then make the moment your own." onBack={onBack}><div className="space-y-6">{categories.map((category) => <section key={category}><h2 className="mb-3 text-xl font-bold text-white">{category}</h2><div className="space-y-3">{AGENCY_IDEAS.filter((idea) => idea.category === category).map((idea) => <article key={idea.id} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5"><div className="flex items-start justify-between gap-3"><div><span className="rounded-full border border-[#FF1493]/30 bg-[#FF1493]/10 px-2 py-1 text-xs font-semibold text-[#FF1493]">{idea.kind}</span><h3 className="mt-3 text-base font-bold text-white">{idea.title}</h3></div><Lightbulb size={19} className="text-[#FF1493]" /></div><p className="mt-2 text-sm leading-relaxed text-[#888888]">{idea.body}</p><div className="mt-4 grid grid-cols-2 gap-3"><button onClick={() => copyIdea(idea)} className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#111111] text-sm font-semibold text-white hover:border-[#FF1493]/50">{copied === idea.id ? <Check size={16} /> : <Copy size={16} />}{copied === idea.id ? 'Copied' : 'Copy'}</button><button onClick={onOpenContent} className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#FF1493] text-sm font-bold text-black"><Upload size={16} /> Upload</button></div></article>)}</div></section>)}</div></SubViewShell>;
}

function PlaybookReadonlyView({ config, platforms, playbook, onBack }: { config: { kind: PlaybookKind; title: string; subtitle: string; empty: string; icon: typeof FolderOpen }; platforms: string[]; playbook: Record<string, PlaybookEntry[]>; onBack: () => void }) {
  const [filter, setFilter] = useState<string | null>(null);
  const Icon = config.icon;
  const activeFilter = filter && platforms.includes(filter) ? filter : null;
  const section = PLAYBOOK_SECTIONS.find((entry) => entry.kind === config.kind);
  const visiblePlatforms = activeFilter ? [activeFilter] : platforms;
  const total = platforms.reduce((sum, platform) => sum + (playbook[platform] ?? []).filter((entry) => entry.kind === config.kind).length, 0);
  return (
    <SubViewShell title={config.title} subtitle={config.subtitle} onBack={onBack}>
      {platforms.length > 1 && (
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setFilter(null)} className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold transition-colors ${activeFilter === null ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]' : 'border-white/10 bg-[#111111] text-[#888888] hover:text-white'}`}>All Apps</button>
          {platforms.map((name) => (
            <button key={name} onClick={() => setFilter(name)} className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold transition-colors ${activeFilter === name ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]' : 'border-white/10 bg-[#111111] text-[#888888] hover:text-white'}`}>{name}</button>
          ))}
        </div>
      )}
      {total === 0 ? (
        <EmptyState icon={Icon} text={config.empty} />
      ) : (
        <div className="space-y-8">
          {visiblePlatforms.map((platform) => {
            const entries = (playbook[platform] ?? []).filter((entry) => entry.kind === config.kind);
            if (entries.length === 0) return null;
            return (
              <section key={platform} className="space-y-3">
                <div className="flex items-center gap-3">
                  <span className="rounded-full border border-[#FF1493]/60 bg-[#FF1493]/15 px-3 py-1 text-[13px] font-bold text-[#FF1493]">{platform}</span>
                  <span className="text-sm text-[#666666]">{entries.length} {entries.length === 1 ? 'item' : 'items'}</span>
                </div>
                {entries.map((entry) => (
                  <article key={entry.id} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        {safeTrim(entry.title) && <h3 className="text-[15px] font-bold text-white sm:text-[18px]">{entry.title}</h3>}
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-[#FF1493]/60 bg-[#FF1493]/15 px-2 py-1 text-[11px] font-bold text-[#FF1493]">{platform}</span>
                          <span className="rounded-full border border-white/10 bg-[#111111] px-2 py-1 text-[11px] font-semibold text-[#888888]">{safeTrim(entry.customTag) || safeTrim(entry.category) || (section?.noun ?? 'Item')}</span>
                        </div>
                      </div>
                      <Icon size={19} className="shrink-0 text-[#FF1493]" />
                    </div>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#888888]">{entry.text}</p>
                    <p className="mt-3 text-xs text-[#666666]">{formatPlaybookStamp(entry.updatedAt || entry.createdAt || '')}</p>
                  </article>
                ))}
              </section>
            );
          })}
        </div>
      )}
    </SubViewShell>
  );
}

function NotesView({ notes, onSave, onBack }: { notes: ChatterNote[]; onSave: (next: ChatterNote[]) => void; onBack: () => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const add = () => { if (!title.trim() || !body.trim()) return; onSave([{ id: newId(), title: title.trim(), body: body.trim(), created_at: new Date().toISOString() }, ...notes]); setTitle(''); setBody(''); setOpen(false); };
  return <SubViewShell title="Notes" subtitle="Keep boundaries, preferences, travel days, and useful chatter context close at hand." onBack={onBack} action={<button onClick={() => setOpen((value) => !value)} className="flex min-h-[50px] items-center gap-2 rounded-xl bg-[#FF1493] px-4 text-sm font-bold text-black"><Plus size={17} /> Add Note</button>}>{open && <div className="mb-5 rounded-2xl border border-white/10 bg-[#0A0A0A] p-5"><Field label="Note title" value={title} onChange={setTitle} placeholder="Travel day, boundaries, outfit…" /><label className="mt-4 block text-sm font-semibold text-white">Details<textarea value={body} onChange={(event) => setBody(event.target.value)} rows={4} className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#111111] p-3 text-base text-white outline-none focus:border-[#FF1493]" /></label><button onClick={add} disabled={!title.trim() || !body.trim()} className="mt-4 min-h-[50px] rounded-xl bg-[#FF1493] px-5 text-sm font-bold text-black disabled:opacity-40">Save Note</button></div>}<div className="space-y-3">{notes.length === 0 ? <EmptyState icon={StickyNote} text="No notes added yet" /> : notes.map((note) => <article key={note.id} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5"><div className="flex items-start justify-between gap-4"><div><h2 className="text-base font-bold text-white">{note.title}</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#888888]">{note.body}</p><p className="mt-3 text-xs text-[#666666]">{formatDateTime(note.created_at)}</p></div><button onClick={() => onSave(notes.filter((entry) => entry.id !== note.id))} className="rounded-xl p-2 text-[#888888] hover:text-red-300" aria-label="Delete note"><Trash2 size={17} /></button></div></article>)}</div></SubViewShell>;
}

function CallsView({ calls, platforms, onSave, onBack }: { calls: OffPlatformCall[]; platforms: string[]; onSave: (next: OffPlatformCall[]) => void; onBack: () => void }) {
  const [open, setOpen] = useState(false);
  const [fanName, setFanName] = useState('');
  const [platform, setPlatform] = useState(platforms[0] ?? 'WhatsApp');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [duration, setDuration] = useState('30 minutes');
  const [notes, setNotes] = useState('');
  const add = () => { if (!fanName.trim() || !date || !time) return; onSave([...calls, { id: newId(), fanName: fanName.trim(), platform, date, time, duration, notes: notes.trim(), completed: false, created_at: new Date().toISOString() }].sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))); setFanName(''); setDate(''); setTime(''); setNotes(''); setOpen(false); };
  return <SubViewShell title="Voice & Video Calls" subtitle="Keep one-to-one call slots, notes, and follow-ups organized in one private list." onBack={onBack} action={<button onClick={() => setOpen((value) => !value)} className="flex min-h-[50px] items-center gap-2 rounded-xl bg-[#FF1493] px-4 text-sm font-bold text-black"><Plus size={17} /> Log / Request Call Slot</button>}>{open && <div className="mb-5 rounded-2xl border border-white/10 bg-[#0A0A0A] p-5"><div className="grid gap-4 sm:grid-cols-2"><Field label="Fan Name" value={fanName} onChange={setFanName} placeholder="Name or username" /><label className="text-sm font-semibold text-white">Platform<select value={platform} onChange={(event) => setPlatform(event.target.value)} className="mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base text-white outline-none focus:border-[#FF1493]">{platforms.map((name) => <option key={name}>{name}</option>)}</select></label><label className="text-sm font-semibold text-white">Date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base text-white outline-none focus:border-[#FF1493]" /></label><label className="text-sm font-semibold text-white">Time<input type="time" value={time} onChange={(event) => setTime(event.target.value)} className="mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base text-white outline-none focus:border-[#FF1493]" /></label></div><label className="mt-4 block text-sm font-semibold text-white">Duration<select value={duration} onChange={(event) => setDuration(event.target.value)} className="mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base text-white outline-none focus:border-[#FF1493]"><option>15 minutes</option><option>30 minutes</option><option>45 minutes</option><option>60 minutes</option></select></label><label className="mt-4 block text-sm font-semibold text-white">Call Notes<textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#111111] p-3 text-base text-white outline-none focus:border-[#FF1493]" /></label><button onClick={add} disabled={!fanName.trim() || !date || !time} className="mt-4 min-h-[50px] rounded-xl bg-[#FF1493] px-5 text-sm font-bold text-black disabled:opacity-40">Save Call Slot</button></div>}<div className="space-y-3">{calls.length === 0 ? <EmptyState icon={CalendarClock} text="No voice or video calls scheduled yet" /> : calls.map((call) => <article key={call.id} className={`rounded-2xl border bg-[#0A0A0A] p-5 ${call.completed ? 'border-emerald-400/20 opacity-60' : 'border-white/10'}`}><div className="flex items-start justify-between gap-4"><div><div className="flex flex-wrap gap-2"><span className="rounded-full border border-[#FF1493]/30 bg-[#FF1493]/10 px-2 py-1 text-xs font-semibold text-[#FF1493]">{call.platform}</span>{call.completed && <span className="rounded-full bg-emerald-400/10 px-2 py-1 text-xs font-semibold text-emerald-300">Completed</span>}</div><h2 className="mt-3 text-base font-bold text-white">{call.fanName}</h2><p className="mt-1 flex items-center gap-2 text-sm text-[#888888]"><Clock3 size={15} />{formatDate(call.date)} at {call.time} · {call.duration}</p>{call.notes && <p className="mt-3 text-sm leading-relaxed text-[#888888]">{call.notes}</p>}</div><button onClick={() => onSave(calls.filter((entry) => entry.id !== call.id))} className="rounded-xl p-2 text-[#888888] hover:text-red-300" aria-label="Remove call"><Trash2 size={17} /></button></div><button onClick={() => onSave(calls.map((entry) => entry.id === call.id ? { ...entry, completed: !entry.completed } : entry))} className="mt-4 flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#FF1493]">{call.completed ? 'Mark as upcoming' : 'Mark complete'}</button></article>)}</div></SubViewShell>;
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <label className="block text-sm font-semibold text-white">{label}<input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="mt-2 min-h-[50px] w-full rounded-xl border border-white/10 bg-[#111111] px-3 text-base font-normal text-white outline-none placeholder:text-[#555555] focus:border-[#FF1493]" /></label>;
}

function EmptyState({ icon: Icon, text }: { icon: typeof FolderOpen; text: string }) {
  return <div className="flex min-h-[150px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-[#0A0A0A] p-8 text-center"><Icon size={25} className="text-[#FF1493]" /><p className="mt-3 text-sm leading-relaxed text-[#888888]">{text}</p></div>;
}
