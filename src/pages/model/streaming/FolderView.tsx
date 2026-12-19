import { useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Film,
  Folder as FolderIcon,
  Loader as Loader2,
  X,
} from 'lucide-react';
import {
  FOLDER_GUIDE,
  FOLDER_TITLE,
  STREAM_FOLDERS,
  loadStreamingPlatforms,
  type ContentItem,
  type StreamFolderKey,
} from '@/lib/modelStreaming';
import { PlatformFolderGrid } from '@/pages/model/ModelStreaming';
import { useModelPortal } from '@/components/ModelPortalProvider';
import { SANDBOX_CREATOR_ID } from '@/lib/creatorStore';
import Lightbox from '@/pages/model/streaming/Lightbox';

interface FolderViewProps {
  platform: string | null;
  folder: StreamFolderKey | null;
  items: ContentItem[];
  uploading: boolean;
  uploadError: string | null;
  onOpenPlatform: (platform: string) => void;
  onOpenFolder: (folder: StreamFolderKey) => void;
  onBack: () => void;
  onUpload: (folder: StreamFolderKey, files: FileList | null) => void;
  onRemove: (item: ContentItem) => void;
}

export default function FolderView(props: FolderViewProps) {
  const { platform, folder } = props;
  if (!platform) return <PlatformLevel {...props} />;
  if (!folder) return <SubFolderLevel {...props} platform={platform} />;
  return <ContentLevel {...props} platform={platform} folder={folder} />;
}

/* ---------- Level 1: platform folders ---------- */

function PlatformLevel({ items, onOpenPlatform }: FolderViewProps) {
  const { creatorId } = useModelPortal();
  const effectiveCreatorId = creatorId ?? SANDBOX_CREATOR_ID;
  return (
    <div>
      <p className="text-base leading-relaxed text-[#888888]">
        Pick a platform to open its content sub-folders.
      </p>
      <div className="mt-5">
        <PlatformFolderGrid items={items} platforms={loadStreamingPlatforms(effectiveCreatorId)} onOpenPlatform={onOpenPlatform} />
      </div>
    </div>
  );
}

/* ---------- Level 2: the 5 sub-folders ---------- */

function SubFolderLevel({
  platform,
  items,
  onOpenFolder,
  onBack,
}: FolderViewProps & { platform: string }) {
  return (
    <div>
      <BackRow label="All Sub-Folders" sub={platform} onBack={onBack} />
      <div className="mt-4 space-y-3">
        {STREAM_FOLDERS.map((folder) => {
          const count = items.filter((i) => i.platform === platform && i.folder === folder).length;
          return (
            <button
              key={folder}
              onClick={() => onOpenFolder(folder)}
              className="flex min-h-[64px] w-full items-center gap-4 rounded-2xl border border-white/10 bg-[#0A0A0A] px-5 py-4 text-left transition-colors hover:border-[#FF1493]/50"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FF1493]/15 text-[#FF1493]">
                <FolderIcon size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold text-white">{FOLDER_TITLE[folder]}</span>
                <span className="mt-0.5 block text-sm text-[#888888]">
                  {count} item{count === 1 ? '' : 's'}
                </span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-[#888888]" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Level 3: guide + gallery inside a sub-folder ---------- */

function ContentLevel({
  platform,
  folder,
  items,
  uploading,
  uploadError,
  onBack,
  onUpload,
  onRemove,
}: FolderViewProps & { platform: string; folder: StreamFolderKey }) {
  const [guideOpen, setGuideOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const guide = FOLDER_GUIDE[folder];
  const folderItems = items.filter((i) => i.platform === platform && i.folder === folder);

  const handleRemoveFromLightbox = (item: ContentItem) => {
    const wasLast = folderItems.length <= 1;
    onRemove(item);
    if (wasLast) setLightboxIndex(null);
    else setLightboxIndex((prev) => Math.min(prev ?? 0, folderItems.length - 2));
  };

  return (
    <div>
      <BackRow label={FOLDER_TITLE[folder]} sub={platform} onBack={onBack} />

      <div className="mt-4 rounded-2xl border border-white/10 bg-[#111111] p-5">
        <p className="text-sm leading-relaxed text-white">{guide.short}</p>
        <ul className="mt-3 space-y-1.5">
          {guide.checklist.map((line) => (
            <li key={line} className="flex items-start gap-2 text-sm text-[#888888]">
              <Check size={14} className="mt-0.5 shrink-0 text-emerald-400" />
              <span className="leading-relaxed">{line}</span>
            </li>
          ))}
        </ul>
        <button
          onClick={() => setGuideOpen((prev) => !prev)}
          className="mt-4 flex min-h-[48px] w-full items-center justify-between rounded-xl border border-[#FF1493]/40 bg-[#FF1493]/10 px-4 py-3 text-sm font-semibold text-[#FF1493] transition-colors hover:border-[#FF1493]/70"
        >
          Detailed Description
          <ChevronDown size={16} className={'transition-transform ' + (guideOpen ? 'rotate-180' : '')} />
        </button>
        {guideOpen && (
          <div className="mt-3 space-y-3 rounded-xl border border-white/10 bg-black/50 p-4">
            {guide.detailed.map((para, i) => (
              <p key={i} className="text-sm leading-relaxed text-[#888888]">
                {para}
              </p>
            ))}
          </div>
        )}
      </div>

      <button
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className="mt-4 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl bg-[#FF1493] px-6 text-base font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {uploading ? <Loader2 size={18} className="animate-spin" /> : <CloudUpload size={18} />}
        {uploading ? 'Reading files...' : '+ Upload Content'}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          onUpload(folder, e.target.files);
          e.target.value = '';
        }}
      />
      {uploadError && <p className="mt-3 text-sm text-red-400">{uploadError}</p>}
      <p className="mt-2 text-xs text-[#666666]">
        Photos and videos from your phone or computer. Files stay on this device.
      </p>

      {folderItems.length === 0 ? (
        <div className="mt-5 flex min-h-[140px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/10 bg-[#0A0A0A] p-8 text-center">
          <Film size={24} className="text-[#888888]" />
          <p className="text-sm leading-relaxed text-[#888888]">
            Nothing uploaded here yet — your gallery lives here once you add content.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {folderItems.map((item, index) => (
            <div
              key={item.id}
              className="relative aspect-square overflow-hidden rounded-xl border border-white/10 bg-[#111111]"
            >
              <button
                onClick={() => setLightboxIndex(index)}
                aria-label={'Open ' + item.name}
                className="block h-full w-full"
              >
                {item.kind === 'video' ? (
                  <video src={item.src} muted playsInline className="h-full w-full object-cover" />
                ) : (
                  <img src={item.src} alt={item.name} className="h-full w-full object-cover" />
                )}
              </button>
              {item.kind === 'video' && (
                <span className="pointer-events-none absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[9px] font-semibold uppercase text-white">
                  <Film size={9} />
                  Video
                </span>
              )}
              <button
                onClick={() => onRemove(item)}
                aria-label={'Remove ' + item.name}
                className="absolute right-1.5 top-1.5 rounded-full bg-black/70 p-1.5 text-white/90 transition-colors hover:bg-red-500 hover:text-white"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      {lightboxIndex !== null && (
        <Lightbox
          items={folderItems}
          index={lightboxIndex}
          onIndexChange={setLightboxIndex}
          onRemove={handleRemoveFromLightbox}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  );
}

/* ---------- Shared back-navigation row ---------- */

function BackRow({ label, sub, onBack }: { label: string; sub?: string; onBack: () => void }) {
  return (
    <button
      onClick={onBack}
      className="flex min-h-[48px] w-full items-center gap-2 rounded-xl border border-white/10 bg-[#111111] px-4 py-3 text-left transition-colors hover:border-white/25"
    >
      <ChevronLeft size={18} className="shrink-0 text-[#FF1493]" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-white">{label}</span>
        {sub && <span className="block text-xs text-[#888888]">{sub}</span>}
      </span>
      <span className="ml-auto text-xs text-[#666666]">Back</span>
    </button>
  );
}
