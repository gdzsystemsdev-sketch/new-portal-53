import { useEffect, useRef, useState } from 'react';
import { CalendarRange, ChevronDown, Database, Download, RotateCcw, Upload, UserRound, X } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { NAV_ITEMS } from '@/lib/pages';
import { MODEL_PAGES } from '@/lib/modelPages';
import { normalizeModel, SANDBOX_CREATOR_ID, type NormalizedModel } from '@/lib/creatorStore';
import { safeTrim } from '@/lib/strings';
import { exportSnapshot, importSnapshot, resetToRepoSnapshot } from '@/lib/snapshotStore';
import type { PortalRole } from '@/components/TopNav';

interface NavDrawerProps {
  open: boolean;
  role: PortalRole;
  onClose: () => void;
  onOpenMeetings: () => void;
  modelCreatorId: string | null;
  onModelCreatorChange: (creatorId: string | null) => void;
}

const pillClass =
  'w-full appearance-none rounded-lg border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white outline-none transition-colors focus:border-[#FF1493]/60';

export default function NavDrawer({
  open,
  role,
  onClose,
  onOpenMeetings,
  modelCreatorId,
  onModelCreatorChange,
}: NavDrawerProps) {
  const navigate = useNavigate();
  const [creators, setCreators] = useState<NormalizedModel[]>([]);
  const [snapshotMessage, setSnapshotMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showSnapshotMessage = (message: string) => {
    setSnapshotMessage(message);
    window.setTimeout(() => setSnapshotMessage(''), 4000);
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? ''));
        showSnapshotMessage(
          importSnapshot(parsed)
            ? 'Snapshot imported — all pages now use this data.'
            : 'That file is not a valid projectSnapshot.json.'
        );
      } catch {
        showSnapshotMessage('That file is not a valid projectSnapshot.json.');
      }
    };
    reader.onerror = () => showSnapshotMessage('Could not read that file.');
    reader.readAsText(file);
  };

  useEffect(() => {
    if (!open || creators.length > 0) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('creators')
        .select('*')
        .order('created_at', { ascending: true });
      if (!cancelled) {
        const normalized = (Array.isArray(data) ? data : [])
          .map((raw: unknown) => normalizeModel(raw))
          .filter((creator: NormalizedModel) => creator.id);
        setCreators(normalized);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, creators.length]);

  if (!open) return null;

  const items = role === 'admin' ? NAV_ITEMS : MODEL_PAGES;
  const selectedCreatorId = creators.some((creator) => creator.id === modelCreatorId)
    ? modelCreatorId
    : modelCreatorId === SANDBOX_CREATOR_ID
      ? SANDBOX_CREATOR_ID
      : '';

  const selectModel = (value: string) => {
    const normalizedValue = safeTrim(value);
    if (!normalizedValue) {
      onModelCreatorChange(null);
      return;
    }
    if (normalizedValue === SANDBOX_CREATOR_ID) {
      onModelCreatorChange(SANDBOX_CREATOR_ID);
      return;
    }

    const numericIndex = /^\d+$/.test(normalizedValue) ? Number(normalizedValue) : -1;
    const selected = creators.find((creator, index) =>
      creator.id === normalizedValue ||
      String(index) === normalizedValue ||
      creator.display_name.toLowerCase() === normalizedValue.toLowerCase() ||
      creator.name.toLowerCase() === normalizedValue.toLowerCase() ||
      creator.stageName.toLowerCase() === normalizedValue.toLowerCase() ||
      creator.handle.toLowerCase() === normalizedValue.toLowerCase() ||
      index === numericIndex
    );
    onModelCreatorChange(selected?.id ?? null);
  };

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        className="absolute left-0 top-0 flex h-full w-72 flex-col border-r border-white/10 bg-[#0A0A0A] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
          <span className="text-lg font-semibold tracking-tight text-white">
            Mini Cookies<span className="text-[#FF1493]">.</span>
          </span>
          <button
            onClick={onClose}
            aria-label="Close menu"
            className="rounded-lg p-2 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        {role === 'model' && (
          <div className="border-b border-white/10 px-4 py-4">
            <p className="mb-1.5 flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-[#666666]">
              <UserRound size={11} />
              Viewing as
            </p>
            <div className="relative">
              <select
                className={pillClass + ' pr-8' + (modelCreatorId ? '' : ' text-[#888888]')}
                value={selectedCreatorId ?? ''}
                onChange={(e) => selectModel(e.target.value)}
              >
                <option value="" className="bg-[#111111]">
                  Guest (no creator selected)
                </option>
                <option value={SANDBOX_CREATOR_ID} className="bg-[#111111]">
                  Sandbox Model (preview, nothing saved)
                </option>
                {creators.map((creator) => (
                  <option key={creator.id} value={creator.id} className="bg-[#111111] text-white">
                    {creator.display_name || creator.name || creator.handle || 'Unnamed model'}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#888888]"
              />
            </div>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto p-3">
          <ul className="space-y-1">
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    onClick={onClose}
                    className={({ isActive }) =>
                      'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ' +
                      (isActive
                        ? 'bg-[#FF1493]/15 font-medium text-[#FF1493]'
                        : 'text-[#888888] hover:bg-white/5 hover:text-white')
                    }
                  >
                    <Icon size={16} strokeWidth={1.8} />
                    {item.label}
                  </NavLink>
                </li>
              );
            })}
          </ul>

          <div className="my-3 border-t border-white/10" />

          <button
            onClick={() => {
              onClose();
              if (role === 'model') navigate('/model/meetings');
              else onOpenMeetings();
            }}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
          >
            <CalendarRange size={16} strokeWidth={1.8} className="text-[#FF1493]" />
            Meetings
          </button>

          <div className="my-3 border-t border-white/10" />

          <p className="mb-2 flex items-center gap-1.5 px-3 text-[10px] uppercase tracking-wide text-[#666666]">
            <Database size={11} />
            Snapshot data
          </p>
          <div className="space-y-1">
            <button
              onClick={() => {
                exportSnapshot();
                showSnapshotMessage('projectSnapshot.json downloaded — drop it into src/data/.');
              }}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
            >
              <Download size={16} strokeWidth={1.8} className="text-[#FF1493]" />
              Export Snapshot JSON
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
            >
              <Upload size={16} strokeWidth={1.8} className="text-[#FF1493]" />
              Import Snapshot JSON
            </button>
            <button
              onClick={() => {
                resetToRepoSnapshot();
                showSnapshotMessage('Reset — the app is back to the repo snapshot data.');
              }}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
            >
              <RotateCcw size={16} strokeWidth={1.8} className="text-[#FF1493]" />
              Reset to Repo Snapshot
            </button>
          </div>
          {snapshotMessage && (
            <p className="mx-3 mt-2 rounded-lg border border-[#FF1493]/30 bg-[#FF1493]/10 px-3 py-2 text-xs leading-relaxed text-white">
              {snapshotMessage}
            </p>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImportFile(file);
              e.target.value = '';
            }}
          />
        </nav>
      </aside>
    </div>
  );
}
