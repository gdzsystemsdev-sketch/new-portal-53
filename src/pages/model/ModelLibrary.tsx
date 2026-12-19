import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Download,
  ListChecks,
  MonitorSmartphone,
  Radio,
  Search,
  ShieldCheck,
  TrendingUp,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useModelPortal } from '@/components/ModelPortalProvider';
import { SANDBOX_CREATOR_ID } from '@/lib/creatorStore';
import {
  LIBRARY_CATEGORIES,
  allResources,
  downloadResourceTextFile,
  loadBookmarks,
  loadDownloadHistory,
  resourcesForCategory,
  saveBookmarks,
  saveDownloadHistory,
  type LibraryCategoryKey,
  type LibraryResource,
} from '@/lib/modelLibrary';

type Panel = LibraryCategoryKey | 'saved' | null;

const CATEGORY_ICONS: Record<LibraryCategoryKey, LucideIcon> = {
  platform_setup: MonitorSmartphone,
  streaming: Radio,
  compliance: ShieldCheck,
  operations: ListChecks,
  funnel: TrendingUp,
};

const FORMAT_BADGE: Record<string, string> = {
  Guide: 'bg-[#FF1493]/15 text-[#FF1493]',
  Checklist: 'bg-emerald-500/15 text-emerald-400',
  Walkthrough: 'bg-sky-500/15 text-sky-400',
  Manual: 'bg-amber-500/15 text-amber-400',
};

const INPUT_CLASS =
  'min-h-[52px] w-full rounded-xl border border-white/10 bg-[#111111] px-4 text-base text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]';

export default function ModelLibrary() {
  const { creatorId } = useModelPortal();
  const activeCreatorId = creatorId ?? SANDBOX_CREATOR_ID;
  const [panel, setPanel] = useState<Panel>(null);
  const [query, setQuery] = useState('');
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [downloads, setDownloads] = useState<string[]>([]);
  const [storageError, setStorageError] = useState(false);
  const [reading, setReading] = useState<LibraryResource | null>(null);

  useEffect(() => {
    setBookmarks(loadBookmarks(activeCreatorId));
    setDownloads(loadDownloadHistory(activeCreatorId));
    setPanel(null);
    setQuery('');
  }, [activeCreatorId]);

  const toggleBookmark = (resource: LibraryResource) => {
    const next = bookmarks.includes(resource.id)
      ? bookmarks.filter((id) => id !== resource.id)
      : [...bookmarks, resource.id];
    if (saveBookmarks(activeCreatorId, next)) {
      setBookmarks(next);
      setStorageError(false);
    } else {
      setStorageError(true);
    }
  };

  const handleDownload = (resource: LibraryResource) => {
    if (!downloadResourceTextFile(resource)) {
      setStorageError(true);
      return;
    }
    if (!downloads.includes(resource.id)) {
      const next = [...downloads, resource.id];
      if (saveDownloadHistory(activeCreatorId, next)) setDownloads(next);
    }
  };

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return allResources().filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        r.sections.some((s) => s.heading.toLowerCase().includes(q))
    );
  }, [query]);

  if (panel === 'saved')
    return (
      <SavedView
        bookmarks={bookmarks}
        downloads={downloads}
        onToggle={toggleBookmark}
        onDownload={handleDownload}
        onRead={setReading}
        onBack={() => setPanel(null)}
      />
    );
  if (panel)
    return (
      <CategoryView
        categoryKey={panel}
        bookmarks={bookmarks}
        onToggle={toggleBookmark}
        onDownload={handleDownload}
        onRead={setReading}
        onBack={() => setPanel(null)}
      />
    );

  return (
    <div className="w-full space-y-8">
      {storageError && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
          Your device storage is full — your save may not have gone through. Free up space or remove
          a few saved items and try again.
        </div>
      )}

      <section className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FF1493] text-black">
            <BookOpen size={23} />
          </span>
          <div className="min-w-0">
            <h1 className="text-[25px] font-bold leading-tight text-white">
              Creator Resource Library
            </h1>
            <p className="mt-2 text-base leading-relaxed text-[#888888]">
              Searchable guides, compliance walkthroughs, setup manuals, and streaming playbooks.
            </p>
          </div>
        </div>
        <div className="relative mt-6">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#666666]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search guides, checklists & manuals..."
            className={INPUT_CLASS + ' pl-11'}
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[#888888] hover:text-white"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </section>

      {query.trim() ? (
        <SearchResults results={results} query={query} onRead={setReading} />
      ) : (
        <section>
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.24em] text-[#888888]">
            Quick Links
          </p>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {LIBRARY_CATEGORIES.map((cat) => {
              const Icon = CATEGORY_ICONS[cat.key];
              return (
                <button
                  key={cat.key}
                  onClick={() => setPanel(cat.key)}
                  className="group flex min-h-[142px] flex-col items-start justify-between rounded-2xl border border-white/10 bg-[#0A0A0A] p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[#FF1493]/60 hover:bg-[#111111] sm:min-h-[154px] sm:p-5"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF1493] text-black transition-transform group-hover:scale-105">
                    <Icon size={20} />
                  </span>
                  <span className="mt-5 block">
                    <span className="block text-base font-bold leading-tight text-white sm:text-[17px]">
                      {cat.title}
                    </span>
                    <span className="mt-1 block line-clamp-2 text-sm leading-snug text-[#888888]">
                      {cat.subtitle}
                    </span>
                  </span>
                </button>
              );
            })}
            <button
              onClick={() => setPanel('saved')}
              className="group flex min-h-[142px] flex-col items-start justify-between rounded-2xl border border-white/10 bg-[#0A0A0A] p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[#FF1493]/60 hover:bg-[#111111] sm:min-h-[154px] sm:p-5"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF1493] text-black transition-transform group-hover:scale-105">
                <Bookmark size={20} />
              </span>
              <span className="mt-5 block">
                <span className="block text-base font-bold leading-tight text-white sm:text-[17px]">
                  Saved &amp; Downloaded Tools
                </span>
                <span className="mt-1 block line-clamp-2 text-sm leading-snug text-[#888888]">
                  Your bookmarked guides and downloaded resources
                </span>
              </span>
            </button>
          </div>
        </section>
      )}

      {reading && (
        <ReaderModal resource={reading} onClose={() => setReading(null)} onDownload={handleDownload} />
      )}
    </div>
  );
}

function SubViewShell({ onBack, children }: { onBack: () => void; children: ReactNode }) {
  return (
    <div className="w-full space-y-6">
      <button
        onClick={onBack}
        className="flex min-h-[48px] items-center gap-2 rounded-xl px-1 text-base font-semibold text-[#FF1493] transition-colors hover:text-white"
      >
        <ArrowLeft size={20} /> Back to Resource Library
      </button>
      {children}
    </div>
  );
}

function CategoryView({
  categoryKey,
  bookmarks,
  onToggle,
  onDownload,
  onRead,
  onBack,
}: {
  categoryKey: LibraryCategoryKey;
  bookmarks: string[];
  onToggle: (r: LibraryResource) => void;
  onDownload: (r: LibraryResource) => void;
  onRead: (r: LibraryResource) => void;
  onBack: () => void;
}) {
  const cat = LIBRARY_CATEGORIES.find((c) => c.key === categoryKey)!;
  const Icon = CATEGORY_ICONS[categoryKey];
  const list = resourcesForCategory(categoryKey);
  return (
    <SubViewShell onBack={onBack}>
      <div className="flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FF1493]/15 text-[#FF1493]">
          <Icon size={22} />
        </span>
        <div>
          <h1 className="text-[25px] font-bold leading-tight text-white">{cat.title}</h1>
          <p className="mt-2 max-w-xl text-base leading-relaxed text-[#888888]">{cat.subtitle}</p>
        </div>
      </div>

      <div className="space-y-4">
        {list.map((resource) => (
          <ResourceCard
            key={resource.id}
            resource={resource}
            saved={bookmarks.includes(resource.id)}
            onToggle={onToggle}
            onDownload={onDownload}
            onRead={onRead}
          />
        ))}
      </div>
    </SubViewShell>
  );
}

function ResourceCard({
  resource,
  saved,
  onToggle,
  onDownload,
  onRead,
}: {
  resource: LibraryResource;
  saved: boolean;
  onToggle: (r: LibraryResource) => void;
  onDownload: (r: LibraryResource) => void;
  onRead: (r: LibraryResource) => void;
}) {
  return (
    <article className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={'rounded-full px-3 py-1 text-xs font-bold ' + FORMAT_BADGE[resource.format]}>
          {resource.format}
        </span>
        <span className="text-sm text-[#888888]">{resource.readTime}</span>
        {saved && (
          <span className="ml-auto flex items-center gap-1 text-xs font-semibold text-[#FF1493]">
            <BookmarkCheck size={14} /> Saved
          </span>
        )}
      </div>
      <h2 className="mt-3 text-lg font-bold leading-snug text-white">{resource.title}</h2>
      <p className="mt-1.5 text-base leading-relaxed text-[#888888]">{resource.summary}</p>
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_auto]">
        <button
          onClick={() => onRead(resource)}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#FF1493] px-5 text-base font-semibold text-white transition-opacity hover:opacity-90"
        >
          <BookOpen size={17} /> Read Guide
        </button>
        <button
          onClick={() => onDownload(resource)}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#111111] px-5 text-base font-semibold text-white transition-colors hover:border-white/25"
        >
          <Download size={17} /> Download Copy
        </button>
        <button
          onClick={() => onToggle(resource)}
          className={
            'flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-5 text-base font-semibold transition-colors ' +
            (saved
              ? 'border-[#FF1493] bg-[#FF1493]/10 text-[#FF1493]'
              : 'border-white/10 bg-[#111111] text-white hover:border-white/25')
          }
        >
          {saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
          {saved ? 'Saved' : 'Save'}
        </button>
      </div>
    </article>
  );
}

function SearchResults({
  results,
  query,
  onRead,
}: {
  results: LibraryResource[];
  query: string;
  onRead: (r: LibraryResource) => void;
}) {
  if (!results.length)
    return (
      <div className="flex min-h-[240px] flex-col items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#0A0A0A] p-10 text-center">
        <Search size={22} className="text-[#666666]" />
        <p className="text-base font-medium text-white">No matches for "{query}"</p>
        <p className="max-w-sm text-sm leading-relaxed text-[#666666]">
          Try a shorter word, or browse a Quick Link category above.
        </p>
      </div>
    );
  return (
    <section>
      <p className="mb-4 text-xs font-bold uppercase tracking-[0.24em] text-[#888888]">
        {results.length} result{results.length === 1 ? '' : 's'}
      </p>
      <div className="space-y-4">
        {results.map((resource) => (
          <article
            key={resource.id}
            className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className={'rounded-full px-3 py-1 text-xs font-bold ' + FORMAT_BADGE[resource.format]}>
                {resource.format}
              </span>
              <span className="text-sm text-[#888888]">{resource.readTime}</span>
            </div>
            <h2 className="mt-3 text-lg font-bold leading-snug text-white">{resource.title}</h2>
            <p className="mt-1.5 text-base leading-relaxed text-[#888888]">{resource.summary}</p>
            <button
              onClick={() => onRead(resource)}
              className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#FF1493] px-5 text-base font-semibold text-white transition-opacity hover:opacity-90"
            >
              <BookOpen size={17} /> Read Guide
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

function SavedView({
  bookmarks,
  downloads,
  onToggle,
  onDownload,
  onRead,
  onBack,
}: {
  bookmarks: string[];
  downloads: string[];
  onToggle: (r: LibraryResource) => void;
  onDownload: (r: LibraryResource) => void;
  onRead: (r: LibraryResource) => void;
  onBack: () => void;
}) {
  const all = allResources();
  const savedList = bookmarks
    .map((id) => all.find((r) => r.id === id))
    .filter((r): r is LibraryResource => Boolean(r));
  const downloadedList = downloads
    .filter((id) => !bookmarks.includes(id))
    .map((id) => all.find((r) => r.id === id))
    .filter((r): r is LibraryResource => Boolean(r));

  return (
    <SubViewShell onBack={onBack}>
      <div className="flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FF1493]/15 text-[#FF1493]">
          <Bookmark size={22} />
        </span>
        <div>
          <h1 className="text-[25px] font-bold leading-tight text-white">
            Saved &amp; Downloaded Tools
          </h1>
          <p className="mt-2 max-w-xl text-base leading-relaxed text-[#888888]">
            Your bookmarked guides and downloaded resources
          </p>
        </div>
      </div>

      {!savedList.length && !downloadedList.length ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#0A0A0A] p-10 text-center">
          <Bookmark size={22} className="text-[#666666]" />
          <p className="max-w-sm text-base leading-relaxed text-[#888888]">
            No saved guides yet — tap Save on any resource to bookmark it here
          </p>
        </div>
      ) : (
        <>
          {savedList.length > 0 && (
            <section>
              <p className="mb-4 text-xs font-bold uppercase tracking-[0.24em] text-[#888888]">
                Bookmarked Guides
              </p>
              <div className="space-y-4">
                {savedList.map((resource) => (
                  <ResourceCard
                    key={resource.id}
                    resource={resource}
                    saved
                    onToggle={onToggle}
                    onDownload={onDownload}
                    onRead={onRead}
                  />
                ))}
              </div>
            </section>
          )}
          {downloadedList.length > 0 && (
            <section>
              <p className="mb-4 text-xs font-bold uppercase tracking-[0.24em] text-[#888888]">
                Downloaded Copies
              </p>
              <div className="space-y-3">
                {downloadedList.map((resource) => (
                  <div
                    key={resource.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0A0A0A] p-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-base font-bold text-white">{resource.title}</p>
                      <p className="mt-0.5 text-sm text-[#888888]">
                        {resource.format} · {resource.readTime}
                      </p>
                    </div>
                    <button
                      onClick={() => onDownload(resource)}
                      aria-label={'Download ' + resource.title + ' again'}
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#111111] text-white transition-colors hover:border-[#FF1493]/60 hover:text-[#FF1493]"
                    >
                      <Download size={18} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </SubViewShell>
  );
}

function ReaderModal({
  resource,
  onClose,
  onDownload,
}: {
  resource: LibraryResource;
  onClose: () => void;
  onDownload: (r: LibraryResource) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-black">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-white/10 bg-black/95 px-4 py-3 backdrop-blur">
        <span className={'rounded-full px-3 py-1 text-xs font-bold ' + FORMAT_BADGE[resource.format]}>
          {resource.format}
        </span>
        <button
          onClick={onClose}
          aria-label="Close reader"
          className="rounded-lg p-2.5 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
        >
          <X size={20} />
        </button>
      </div>
      <article className="mx-auto max-w-2xl px-5 pb-16 pt-6">
        <h1 className="text-[26px] font-bold leading-tight text-white">{resource.title}</h1>
        <p className="mt-2 text-sm text-[#888888]">{resource.readTime}</p>
        <p className="mt-4 text-base leading-relaxed text-[#cccccc]">{resource.summary}</p>

        {resource.sections.map((section) => (
          <section key={section.heading} className="mt-8">
            <h2 className="text-xl font-bold text-white">{section.heading}</h2>
            <ul className="mt-3 space-y-2.5">
              {section.bullets.map((bullet, i) => (
                <li key={i} className="flex gap-3 text-base leading-relaxed text-[#cccccc]">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF1493]" />
                  {bullet}
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section className="mt-8 rounded-2xl border border-[#FF1493]/30 bg-[#FF1493]/5 p-5">
          <h2 className="text-xl font-bold text-[#FF1493]">Key Takeaways</h2>
          <ul className="mt-3 space-y-2.5">
            {resource.takeaways.map((takeaway, i) => (
              <li key={i} className="flex gap-3 text-base font-medium leading-relaxed text-white">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF1493]" />
                {takeaway}
              </li>
            ))}
          </ul>
        </section>

        <button
          onClick={() => onDownload(resource)}
          className="mt-8 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#111111] px-6 text-base font-semibold text-white transition-colors hover:border-white/25"
        >
          <Download size={18} /> Download Copy (.txt)
        </button>
      </article>
    </div>
  );
}
