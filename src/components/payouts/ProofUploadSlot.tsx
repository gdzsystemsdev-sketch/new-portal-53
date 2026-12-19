import { useRef, useState, type DragEvent } from 'react';
import { Download, ImageUp, RefreshCw, Trash2, X, ZoomIn } from 'lucide-react';
import { compressImageBlob, compressImageFile, dataUrlBytes, formatBytes, type ProofAttachment } from '@/lib/proofScreenshot';

const ACCEPT = 'image/png,image/jpeg,image/webp';

interface ProofUploadSlotProps {
  label: string;
  hint: string;
  attachment: ProofAttachment | null;
  onChange: (attachment: ProofAttachment | null) => void;
  onWarning: (message: string) => void;
  onPreview: (attachment: ProofAttachment) => void;
}

/* One drag-and-drop / click-to-upload / paste upload slot with preview,
   replace and remove actions. Compression happens here so the parent only
   receives the lightweight data URL. */
export default function ProofUploadSlot({ label, hint, attachment, onChange, onWarning, onPreview }: ProofUploadSlotProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);

  const ingest = async (file: File | Blob | null) => {
    if (!file) return;
    setBusy(true);
    try {
      const compressed = await compressImageBlob(file);
      if (!compressed) {
        onWarning('That file is not a supported image (PNG, JPG or WebP).');
        return;
      }
      onChange(compressed);
      onWarning('');
    } catch (error) {
      onWarning(
        error instanceof Error && error.message === 'size'
          ? 'That image is too large (over 8 MB). Please pick a smaller screenshot.'
          : 'The image could not be read. Please try a different file.'
      );
    } finally {
      setBusy(false);
    }
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    void ingest(event.dataTransfer.files?.[0] ?? null);
  };

  const size = attachment ? formatBytes(dataUrlBytes(attachment.dataUrl)) : '';

  return (
    <div className="rounded-xl border border-white/10 bg-[#111111] p-4">
      <p className="text-sm font-bold text-white">{label}</p>
      <p className="mt-1 text-xs leading-snug text-[#888888]">{hint}</p>

      {attachment ? (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => onPreview(attachment)}
            className="group relative block w-full overflow-hidden rounded-lg border border-white/10"
            title="Preview full-size"
          >
            <img src={attachment.dataUrl} alt={label} className="h-36 w-full object-cover" />
            <span className="absolute inset-0 hidden items-center justify-center bg-black/60 group-hover:flex">
              <ZoomIn size={22} className="text-white" />
            </span>
          </button>
          <p className="mt-2 truncate text-xs text-[#888888]">
            {attachment.fileName} · {size}
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-black/40 text-xs text-[#888888] transition-colors hover:border-[#FF1493]/50 hover:text-white"
            >
              <RefreshCw size={13} /> Replace
            </button>
            <button
              type="button"
              onClick={() => onChange(null)}
              className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-black/40 text-xs text-[#888888] transition-colors hover:border-red-400/50 hover:text-red-300"
            >
              <Trash2 size={13} /> Remove
            </button>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          aria-label={'Upload ' + label}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          className={
            'mt-3 flex min-h-[110px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-4 py-5 text-center transition-colors ' +
            (dragOver
              ? 'border-[#FF1493] bg-[#FF1493]/10'
              : 'border-white/20 bg-black/40 hover:border-[#FF1493]/50')
          }
        >
          <ImageUp size={20} className={busy ? 'animate-pulse text-[#FF1493]' : 'text-[#666666]'} />
          <span className="text-xs font-semibold text-[#888888]">
            {busy ? 'Compressing…' : 'Click, drag & drop, or paste (Ctrl+V)'}
          </span>
          <span className="text-[10px] text-[#555555]">PNG · JPG · WebP — compressed automatically</span>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0] ?? null;
          event.target.value = '';
          void ingest(file);
        }}
      />
    </div>
  );
}

/* Small thumbnail badges shown on issued/archived payout rows: one per
   attached screenshot. Clicking opens the lightbox. */
export function ProofBadges({
  payment,
  transaction,
  onOpen,
}: {
  payment: ProofAttachment | null;
  transaction: ProofAttachment | null;
  onOpen: (attachment: ProofAttachment, title: string) => void;
}) {
  if (!payment && !transaction) return null;
  const badge = (attachment: ProofAttachment, title: string, label: string) => (
    <button
      key={title}
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onOpen(attachment, title);
      }}
      title={'View ' + title}
      className="group relative h-9 w-9 overflow-hidden rounded-lg border border-white/15 transition-colors hover:border-[#FF1493]"
    >
      <img src={attachment.dataUrl} alt={title} className="h-full w-full object-cover" />
      <span className="absolute inset-x-0 bottom-0 bg-black/70 text-[8px] font-bold uppercase tracking-wide text-white">
        {label}
      </span>
    </button>
  );
  return (
    <span className="inline-flex items-center gap-1.5">
      {payment && badge(payment, 'Payment Screenshot', 'Pay')}
      {transaction && badge(transaction, 'Transaction Screenshot', 'Tx')}
    </span>
  );
}

/* Full-screen dark lightbox with zoom toggle, download and close. */
export function ProofLightbox({ attachment, title, onClose }: { attachment: ProofAttachment; title: string; onClose: () => void }) {
  const [zoomed, setZoomed] = useState(false);

  const download = () => {
    const anchor = document.createElement('a');
    anchor.href = attachment.dataUrl;
    anchor.download = attachment.fileName || 'proof-screenshot';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black/95">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <p className="min-w-0 truncate text-sm font-bold text-white">{title}</p>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() => setZoomed((prev) => !prev)}
            className="rounded-lg border border-white/10 bg-[#111111] px-3 py-1.5 text-xs text-[#888888] transition-colors hover:text-white"
          >
            {zoomed ? 'Actual size' : 'Zoom'}
          </button>
          <button
            onClick={download}
            className="flex items-center gap-1.5 rounded-lg border border-[#FF1493]/40 bg-[#FF1493]/10 px-3 py-1.5 text-xs text-[#FF1493] transition-colors hover:bg-[#FF1493]/20"
          >
            <Download size={13} /> Download
          </button>
          <button
            onClick={onClose}
            aria-label="Close preview"
            className="rounded-lg p-2 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>
      </div>
      <div
        className="flex flex-1 items-center justify-center overflow-auto p-4"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <img
          src={attachment.dataUrl}
          alt={title}
          onClick={() => setZoomed((prev) => !prev)}
          className={
            zoomed ? 'max-w-none cursor-zoom-out object-contain' : 'max-h-full max-w-full cursor-zoom-in object-contain'
          }
        />
      </div>
    </div>
  );
}
