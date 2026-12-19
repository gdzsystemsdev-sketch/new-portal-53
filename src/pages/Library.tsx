import { useEffect, useMemo, useState } from 'react';
import { Download, Eye, FileText, Loader as Loader2, PencilLine, Plus, Search, Trash2, X, EyeOff, CloudUpload as UploadCloud } from 'lucide-react';
import {
  RESOURCE_CATEGORIES,
  VISIBILITY_LABEL,
  CATEGORY_PILL_CLASS,
  deleteResource,
  downloadResourceFile,
  fetchResourceFile,
  fmtFileSize,
  fmtUploadDate,
  insertResource,
  loadResources,
  updateResource,
  type LibraryResource,
  type NewResourceInput,
  type ResourceCategory,
} from '@/lib/library';
import UploadResourceModal from '@/components/library/UploadResourceModal';

type CategoryFilter = 'all' | ResourceCategory;

export default function Library() {
  const [resources, setResources] = useState<LibraryResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<LibraryResource | null>(null);
  const [preview, setPreview] = useState<{ resource: LibraryResource; content: string; fileType: string } | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const data = await loadResources();
      if (cancelled) return;
      setResources(data);
      setLoadError(false);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return resources.filter((r) => {
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (!term) return true;
      return (
        r.title.toLowerCase().includes(term) ||
        r.description.toLowerCase().includes(term) ||
        r.file_name.toLowerCase().includes(term)
      );
    });
  }, [resources, search, categoryFilter]);

  const categoriesCovered = useMemo(
    () => new Set(resources.map((r) => r.category)).size,
    [resources]
  );
  const visibleCount = useMemo(
    () => resources.filter((r) => r.visibility === 'all_creators').length,
    [resources]
  );

  const openCreate = () => {
    setEditTarget(null);
    setModalOpen(true);
  };

  const openEdit = (resource: LibraryResource) => {
    setEditTarget(resource);
    setModalOpen(true);
  };

  const handleCreate = async (input: NewResourceInput) => {
    const saved = await insertResource(input);
    if (!saved) return false;
    setResources((prev) => [saved, ...prev]);
    return true;
  };

  const handleUpdate = async (id: string, patch: Partial<NewResourceInput>) => {
    const saved = await updateResource(id, patch);
    if (!saved) return false;
    setResources((prev) => prev.map((r) => (r.id === id ? saved : r)));
    return true;
  };

  const handleDelete = async (id: string) => {
    const ok = await deleteResource(id);
    if (ok) setResources((prev) => prev.filter((r) => r.id !== id));
  };

  const handleToggleVisibility = async (resource: LibraryResource) => {
    const next = resource.visibility === 'all_creators' ? 'onboarding_only' : 'all_creators';
    const saved = await updateResource(resource.id, { visibility: next });
    if (saved) setResources((prev) => prev.map((r) => (r.id === resource.id ? saved : r)));
  };

  const handleDownload = async (resource: LibraryResource) => {
    setPreviewLoadingId(resource.id);
    const file = await fetchResourceFile(resource.id);
    setPreviewLoadingId(null);
    if (!file) return;
    downloadResourceFile(resource, file.content, file.fileType);
  };

  const handlePreview = async (resource: LibraryResource) => {
    setPreviewLoadingId(resource.id);
    const file = await fetchResourceFile(resource.id);
    setPreviewLoadingId(null);
    if (!file) return;
    if (file.fileType === 'application/pdf') {
      try {
        const binary = atob(file.content);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const blob = new Blob([bytes], { type: file.fileType });
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        return;
      } catch {
        // fall back to inline viewer below
      }
    }
    setPreview({ resource, content: file.content, fileType: file.fileType });
  };

  const previewText = useMemo(() => {
    if (!preview) return '';
    try {
      return atob(preview.content).slice(0, 4000);
    } catch {
      return '(Preview unavailable for this file)';
    }
  }, [preview]);

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center rounded-2xl border border-white/10 bg-[#0A0A0A]">
        <Loader2 size={20} className="animate-spin text-[#888888]" />
      </div>
    );
  }

  const kpis = [
    { label: 'TOTAL RESOURCES', value: String(resources.length), subtitle: 'Published guides & PDFs' },
    { label: 'CATEGORIES COVERED', value: categoriesCovered + ' / 4', subtitle: 'Active documentation hubs' },
    { label: 'VISIBLE TO CREATORS', value: String(visibleCount), subtitle: 'Live in creator portal' },
  ];

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold uppercase tracking-tight text-white">Creator Resource Library</h1>
          <p className="mt-2 text-sm text-[#888888]">
            Centralized repository for downloadable PDF guides, scripts, and setup documentation
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          <Plus size={15} />
          Upload Resource / PDF
        </button>
      </div>

      {loadError && (
        <div className="mb-6 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-300">
          Could not load library resources. Please refresh the page.
        </div>
      )}

      <div className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#666666]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search resources by title, description, or file name"
              className="w-full rounded-lg border border-white/10 bg-black/50 py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]/60"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="mr-1 text-xs font-medium uppercase tracking-wide text-[#888888]">Category</h3>
            {(['all', ...RESOURCE_CATEGORIES] as const).map((category) => (
              <button
                key={category}
                onClick={() => setCategoryFilter(category)}
                className={
                  'rounded-full border px-4 py-1.5 text-xs transition-colors ' +
                  (categoryFilter === category
                    ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                    : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                }
              >
                {category === 'all' ? 'All Resources' : category}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-6">
            <p className="text-[11px] tracking-wide text-[#888888]">{kpi.label}</p>
            <p className="mt-3 text-3xl font-semibold text-white">{kpi.value}</p>
            <p className="mt-2 text-xs text-[#666666]">{kpi.subtitle}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 rounded-2xl border border-white/10 bg-[#0A0A0A]">
        <div className="border-b border-white/10 px-6 py-4">
          <h2 className="text-lg font-semibold tracking-tight text-white">RESOURCE LIBRARY</h2>
          <p className="mt-1 text-xs text-[#888888]">
            {filtered.length} of {resources.length} resource{resources.length === 1 ? '' : 's'} shown
          </p>
        </div>

        {resources.length === 0 ? (
          <div className="flex min-h-[160px] items-center justify-center">
            <p className="text-sm text-[#666666]">
              No resources uploaded yet — click + Upload Resource / PDF to add your first guide
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex min-h-[160px] items-center justify-center">
            <p className="text-sm text-[#666666]">No resources match the current search or filters</p>
          </div>
        ) : (
          <div className="grid gap-4 p-6 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((resource) => {
              const isPdf =
                resource.file_type === 'application/pdf' ||
                resource.file_name.toLowerCase().endsWith('.pdf');
              return (
                <div
                  key={resource.id}
                  className="flex flex-col rounded-xl border border-white/10 bg-[#111111] p-5 transition-colors hover:border-white/25"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ' +
                        (isPdf ? 'bg-[#FF1493]/15 text-[#FF1493]' : 'bg-white/5 text-[#888888]')
                      }
                    >
                      <FileText size={18} />
                    </span>
                    <div className="flex flex-col items-end gap-1.5">
                      <span
                        className={
                          'inline-block rounded-full border px-3 py-1 text-[10px] ' +
                          (CATEGORY_PILL_CLASS[resource.category as ResourceCategory] ??
                            'border-white/15 bg-white/5 text-[#888888]')
                        }
                      >
                        {resource.category}
                      </span>
                      <span
                        className={
                          'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[10px] ' +
                          (resource.visibility === 'all_creators'
                            ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
                            : 'border-amber-400/30 bg-amber-400/10 text-amber-300')
                        }
                      >
                        {resource.visibility === 'all_creators' ? <Eye size={10} /> : <EyeOff size={10} />}
                        {VISIBILITY_LABEL[resource.visibility as 'all_creators' | 'onboarding_only'] ??
                          resource.visibility}
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-4 text-sm font-semibold text-white">{resource.title}</h3>
                  <p className="mt-1.5 line-clamp-3 min-h-[3.75rem] text-xs leading-relaxed text-[#888888]">
                    {resource.description || 'No description provided.'}
                  </p>
                  <p className="mt-3 text-[10px] text-[#666666]">
                    {resource.file_name} · {fmtFileSize(resource.file_size)} · Uploaded {fmtUploadDate(resource.created_at)}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/5 pt-4">
                    <button
                      onClick={() => handlePreview(resource)}
                      disabled={previewLoadingId === resource.id}
                      className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-[11px] text-[#888888] transition-colors hover:border-[#FF1493]/50 hover:text-white disabled:opacity-40"
                    >
                      {previewLoadingId === resource.id ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Eye size={12} />
                      )}
                      Preview
                    </button>
                    <button
                      onClick={() => handleDownload(resource)}
                      disabled={previewLoadingId === resource.id}
                      className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-[11px] text-[#888888] transition-colors hover:border-[#FF1493]/50 hover:text-white disabled:opacity-40"
                    >
                      <Download size={12} />
                      Download
                    </button>
                    <button
                      onClick={() => openEdit(resource)}
                      className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-[11px] text-[#888888] transition-colors hover:border-[#FF1493]/50 hover:text-white"
                    >
                      <PencilLine size={12} />
                      Edit Details
                    </button>
                    <button
                      onClick={() => handleToggleVisibility(resource)}
                      className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-[11px] text-[#888888] transition-colors hover:border-[#FF1493]/50 hover:text-white"
                    >
                      {resource.visibility === 'all_creators' ? <EyeOff size={12} /> : <Eye size={12} />}
                      Toggle Visibility
                    </button>
                    <button
                      onClick={() => handleDelete(resource.id)}
                      aria-label={'Delete ' + resource.title}
                      className="ml-auto rounded-lg p-1.5 text-[#666666] transition-colors hover:bg-white/5 hover:text-red-400"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {resources.length === 0 && !loading && (
        <div className="mt-6 flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/10 bg-[#0A0A0A] p-10 text-center">
          <UploadCloud size={24} className="text-[#FF1493]" />
          <p className="text-sm text-[#888888]">
            Upload your first onboarding guide, compliance document, or streaming script to start the library.
          </p>
        </div>
      )}

      {modalOpen && (
        <UploadResourceModal
          open
          existing={editTarget}
          onClose={() => setModalOpen(false)}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
        />
      )}

      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setPreview(null)} aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Resource preview"
            className="relative w-full max-w-2xl rounded-2xl border border-white/10 bg-[#0A0A0A] p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-semibold text-white">{preview.resource.title}</h3>
                <p className="mt-1 text-xs text-[#888888]">{preview.resource.file_name}</p>
              </div>
              <button
                onClick={() => setPreview(null)}
                aria-label="Close preview"
                className="rounded-lg p-2 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            <pre className="mt-5 max-h-[50vh] overflow-auto whitespace-pre-wrap rounded-xl border border-white/10 bg-[#111111] p-4 text-xs leading-relaxed text-[#888888]">
              {previewText}
            </pre>
            <div className="mt-4 flex justify-end">
              <button
                onClick={() => {
                  downloadResourceFile(preview.resource, preview.content, preview.fileType);
                }}
                className="flex items-center gap-2 rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
              >
                <Download size={14} />
                Download File
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
