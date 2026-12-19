import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Trash2, X } from 'lucide-react';
import type { ContentItem } from '@/lib/modelStreaming';

interface LightboxProps {
  items: ContentItem[];
  index: number;
  onIndexChange: (index: number) => void;
  onRemove: (item: ContentItem) => void;
  onClose: () => void;
}

export default function Lightbox({ items, index, onIndexChange, onRemove, onClose }: LightboxProps) {
  const stripRef = useRef<HTMLDivElement>(null);
  const item = items[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onIndexChange((index + 1) % items.length);
      if (e.key === 'ArrowLeft') onIndexChange((index - 1 + items.length) % items.length);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [index, items.length, onClose, onIndexChange]);

  useEffect(() => {
    const strip = stripRef.current;
    const thumb = strip?.children[index] as HTMLElement | undefined;
    thumb?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [index]);

  if (!item) return null;

  const prev = () => onIndexChange((index - 1 + items.length) % items.length);
  const next = () => onIndexChange((index + 1) % items.length);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black">
      {/* Top bar */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <span className="text-sm font-medium text-white">
          {index + 1} of {items.length}
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onRemove(item)}
            aria-label="Remove item"
            className="flex items-center gap-1.5 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2 text-xs font-medium text-red-300 transition-colors hover:border-red-400/60"
          >
            <Trash2 size={14} />
            Remove
          </button>
          <button
            onClick={onClose}
            aria-label="Close gallery"
            className="rounded-lg p-2 text-white transition-colors hover:bg-white/10"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Main viewer */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2">
        <button
          onClick={prev}
          aria-label="Previous"
          className="absolute left-2 z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white transition-colors hover:bg-black/80"
        >
          <ChevronLeft size={22} />
        </button>

        {item.kind === 'video' ? (
          <video
            key={item.id}
            src={item.src}
            controls
            autoPlay
            playsInline
            className="max-h-full max-w-full rounded-xl"
          />
        ) : (
          <img src={item.src} alt={item.name} className="max-h-full max-w-full rounded-xl object-contain" />
        )}

        <button
          onClick={next}
          aria-label="Next"
          className="absolute right-2 z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white transition-colors hover:bg-black/80"
        >
          <ChevronRight size={22} />
        </button>
      </div>

      {/* Thumbnail strip */}
      <div
        ref={stripRef}
        className="flex gap-2 overflow-x-auto border-t border-white/10 px-4 py-3"
        style={{ scrollbarWidth: 'thin' }}
      >
        {items.map((thumb, i) => (
          <button
            key={thumb.id}
            onClick={() => onIndexChange(i)}
            aria-label={'Go to item ' + (i + 1)}
            className={
              'relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition-colors ' +
              (i === index ? 'border-[#FF1493]' : 'border-transparent opacity-50 hover:opacity-90')
            }
          >
            {thumb.kind === 'video' ? (
              <video src={thumb.src} muted playsInline className="h-full w-full object-cover" />
            ) : (
              <img src={thumb.src} alt="" className="h-full w-full object-cover" />
            )}
            {thumb.kind === 'video' && (
              <span className="absolute bottom-0.5 right-0.5 rounded bg-black/70 px-1 text-[8px] font-semibold uppercase text-white">
                Vid
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
