import { useEffect, useRef, useState } from 'react';
import { X, CloudUpload as UploadCloud, Loader as Loader2, Trash2, FileText, PencilLine } from 'lucide-react';
import {
  RESOURCE_CATEGORIES,
  RESOURCE_VISIBILITY,
  VISIBILITY_LABEL,
  readUploadFile,
  fmtFileSize,
  type LibraryResource,
  type NewResourceInput,
  type ResourceCategory,
  type ResourceVisibility,
} from '@/lib/library';

interface UploadResourceModalProps {
  open: boolean;
  existing: LibraryResource | null;
  onClose: () => void;
  onCreate: (input: NewResourceInput) => Promise<boolean>;
  onUpdate: (id: string, patch: Partial<NewResourceInput>) => Promise<boolean>;
  onDelete: (id: string) => Promise<void>;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;

export default function UploadResourceModal({
  open,
  existing,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}: UploadResourceModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ResourceCategory>('Onboarding');
  const [visibility, setVisibility] = useState<ResourceVisibility>('all_creators');
  const [file, setFile] = useState<{ name: string; type: string; size: number; content: string } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (existing) {
      setTitle(existing.title);
      setDescription(existing.description);
      setCategory((existing.category as ResourceCategory) ?? 'Onboarding');
      setVisibility((existing.visibility as ResourceVisibility) ?? 'all_creators');
      setFile(null);
    } else {
      setTitle('');
      setDescription('');
      setCategory('Onboarding');
      setVisibility('all_creators');
      setFile(null);
    }
    setError(null);
  }, [open, existing]);

  if (!open) return null;

  const fieldClass =
    'w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]/60';

  const acceptFile = async (incoming: File | null | undefined) => {
    if (!incoming) return;
    if (incoming.size > MAX_FILE_BYTES) {
      setError('That file is larger than 10 MB. Please upload a smaller file.');
      return;
    }
    setError(null);
    setReading(true);
    try {
      const read = await readUploadFile(incoming);
      setFile(read);
      if (!title.trim()) setTitle(incoming.name.replace(/\.[^.]+$/, ''));
    } catch {
      setError('Could not read that file. Please try again.');
    } finally {
      setReading(false);
    }
  };

  const valid = title.trim() !== '' && (existing !== null || file !== null);

  const handleSave = async () => {
    if (saving || !valid) return;
    setSaving(true);
    setError(null);
    const ok =
      existing !== null
        ? await onUpdate(existing.id, {
            title: title.trim(),
            description: description.trim(),
            category,
            visibility,
          })
        : file !== null &&
          (await onCreate({
            title: title.trim(),
            description: description.trim(),
            category,
            visibility,
            file_name: file.name,
            file_type: file.type,
            file_size: file.size,
            file_content: file.content,
          }));
    setSaving(false);
    if (ok) {
      onClose();
    } else {
      setError('Could not save the resource. Please try again.');
    }
  };

  const handleDelete = async () => {
    if (!existing || deleting) return;
    setDeleting(true);
    await onDelete(existing.id);
    setDeleting(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={existing ? 'Edit resource' : 'Upload resource'}
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#0A0A0A] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">{existing ? 'Edit Resource' : 'Upload Resource / PDF'}</h3>
            <p className="mt-1 text-xs text-[#888888]">
              {existing
                ? 'Update the title, description, category, or visibility.'
                : 'Add a guide, script, or setup document to the library.'}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-2 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        {!existing && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              acceptFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={
              'mt-6 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-7 text-center transition-colors ' +
              (dragging ? 'border-[#FF1493] bg-[#FF1493]/10' : 'border-white/15 bg-black/40 hover:border-white/30')
            }
          >
            <UploadCloud size={24} className="text-[#FF1493]" />
            {reading ? (
              <p className="flex items-center gap-2 text-sm text-[#888888]">
                <Loader2 size={14} className="animate-spin" /> Reading file...
              </p>
            ) : file ? (
              <>
                <p className="flex items-center gap-2 text-sm text-white">
                  <FileText size={14} className="shrink-0 text-[#FF1493]" />
                  <span className="max-w-[240px] truncate">{file.name}</span>
                </p>
                <p className="text-xs text-[#888888]">{fmtFileSize(file.size)} — click to replace</p>
              </>
            ) : (
              <>
                <p className="text-sm text-white">Drag and drop a PDF or file here</p>
                <p className="text-xs text-[#888888]">or click to browse — up to 10 MB</p>
              </>
            )}
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                acceptFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>
        )}

        <div className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Title</label>
            <input
              className={fieldClass}
              placeholder="e.g. New Creator Onboarding Guide"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Description</label>
            <textarea
              className={fieldClass + ' min-h-[70px] resize-y'}
              placeholder="One or two lines describing what this resource covers"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Category</label>
            <div className="grid grid-cols-2 gap-2">
              {RESOURCE_CATEGORIES.map((c) => (
                <button
                  key={c}
                  onClick={() => setCategory(c)}
                  className={
                    'rounded-lg border px-3 py-2 text-xs transition-colors ' +
                    (category === c
                      ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                      : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                  }
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Visibility</label>
            <div className="grid grid-cols-2 gap-2">
              {RESOURCE_VISIBILITY.map((v) => (
                <button
                  key={v}
                  onClick={() => setVisibility(v)}
                  className={
                    'rounded-lg border px-3 py-2 text-xs transition-colors ' +
                    (visibility === v
                      ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                      : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                  }
                >
                  {VISIBILITY_LABEL[v]}
                </button>
              ))}
            </div>
          </div>
          {existing && (
            <p className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#111111] px-3 py-2.5 text-xs text-[#888888]">
              <FileText size={13} className="shrink-0 text-[#FF1493]" />
              {existing.file_name} — file cannot be replaced; delete and re-upload to change it
            </p>
          )}
        </div>

        {error && <p className="mt-4 text-xs text-red-400">{error}</p>}

        <div className="mt-6 flex items-center justify-between gap-3">
          {existing ? (
            <button
              onClick={handleDelete}
              disabled={deleting || saving}
              className="flex items-center gap-1.5 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2.5 text-sm text-red-300 transition-colors hover:border-red-400/60 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 size={14} />
              {deleting ? 'Removing...' : 'Delete Resource'}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="rounded-lg px-4 py-2.5 text-sm text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={!valid || saving}
              className="flex items-center gap-2 rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : existing ? <PencilLine size={14} /> : null}
              {saving ? 'Saving...' : existing ? 'Save Changes' : 'Upload Resource'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
