import { useRef, useState } from 'react';
import { X, CloudUpload as UploadCloud, Check, Loader as Loader2, Trash2, FileDown, PencilLine, FileText } from 'lucide-react';
import {
  CATEGORIES,
  SOURCE_TITLE,
  creatorIdForName,
  insertCsvFile,
  parseCsv,
  platformsForCategory,
  type EntrySource,
  type NewEntryInput,
  type PlatformConfig,
  type CsvRowDraft,
} from '@/lib/statistics';
import type { Creator, CreatorStage } from '@/lib/supabase';
import { STAGES } from '@/lib/supabase';

interface ImportModalProps {
  open: boolean;
  creators: Creator[];
  platformConfig: PlatformConfig;
  defaultAgencyPct: number;
  onClose: () => void;
  onImportRows: (rows: NewEntryInput[], files: { name: string; content: string }[]) => Promise<{ inserted: number; failed: number }>;
}

interface PendingFile {
  name: string;
  content: string;
}

const SOURCE_DOT: Record<EntrySource, string> = {
  streaming: 'bg-[#FF1493]',
  off_platform: 'bg-sky-400',
  subscription: 'bg-emerald-400',
};

export default function ImportModal({
  open,
  creators,
  platformConfig,
  defaultAgencyPct,
  onClose,
  onImportRows,
}: ImportModalProps) {
  const [manual, setManual] = useState({
    date: new Date().toISOString().slice(0, 10),
    creatorId: '',
    source: 'streaming' as EntrySource,
    platform: platformsForCategory('streaming', platformConfig)[0],
    tokens: '',
    gross: '',
    agencyPct: String(defaultAgencyPct),
  });
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [parsedCount, setParsedCount] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pctEditing, setPctEditing] = useState(false);
  const [pctDraft, setPctDraft] = useState(String(defaultAgencyPct));
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const platforms = platformsForCategory(manual.source, platformConfig);

  const commitPct = () => {
    setPctEditing(false);
    const parsed = Number.parseFloat(pctDraft);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) {
      setManual((prev) => ({ ...prev, agencyPct: String(parsed) }));
    } else {
      setPctDraft(manual.agencyPct);
    }
  };

  const handleSourceChange = (next: EntrySource) => {
    const nextPlatforms = platformsForCategory(next, platformConfig);
    setManual((prev) => ({
      ...prev,
      source: next,
      platform: nextPlatforms.includes(prev.platform) ? prev.platform : nextPlatforms[0],
    }));
  };

  const addFiles = (incoming: FileList | null) => {
    if (!incoming || incoming.length === 0) return;
    Array.from(incoming).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const content = String(reader.result ?? '');
        setFiles((prev) => [...prev, { name: file.name, content }]);
        const result = parseCsv(content, creators, platformConfig);
        setParsedCount((prev) => prev + result.rows.length);
        if (result.error) {
          setError((prev) => prev ?? file.name + ': ' + result.error);
        }
      };
      reader.readAsText(file);
    });
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const buildManualRow = (): CsvRowDraft | null => {
    const gross = Number.parseFloat(manual.gross);
    if (!Number.isFinite(gross) || gross < 0) return null;
    const creator = creators.find((c) => c.id === manual.creatorId);
    const tokens = Number.parseInt(manual.tokens, 10);
    return {
      entry_date: manual.date,
      model_name: creator ? creator.display_name : 'Unassigned',
      source: manual.source,
      platform: manual.platform,
      tokens: Number.isFinite(tokens) && tokens > 0 ? tokens : 0,
      gross_usd: gross,
      agency_pct: Number.parseFloat(manual.agencyPct) || defaultAgencyPct,
    };
  };

  const toInput = (row: CsvRowDraft, sourceFile: string): NewEntryInput => ({
    ...row,
    creator_id: creatorIdForName(row.model_name, creators),
    source_file: sourceFile,
  });

  const handleImport = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const manualRow = buildManualRow();
      if (manualRow) {
        const result = parseCsv(
          'Date,Model,Source,Platform,Tokens,Gross\n' +
            [manualRow.entry_date, manualRow.model_name, manualRow.source, manualRow.platform, manualRow.tokens, manualRow.gross_usd].join(','),
          creators,
          platformConfig
        );
        if (result.rows.length === 0) {
          setError('The manual entry could not be built. Check the date and gross fields.');
          return;
        }
        await onImportRows(
          result.rows.map((row) => toInput(row, 'Manual entry')),
          []
        );
        setNotice('Manual entry saved.');
        setManual((prev) => ({ ...prev, tokens: '', gross: '' }));
      }

      if (files.length > 0) {
        const rows: NewEntryInput[] = [];
        for (const file of files) {
          const result = parseCsv(file.content, creators, platformConfig);
          for (const row of result.rows) {
            rows.push(toInput(row, file.name));
          }
        }
        if (rows.length > 0) {
          await onImportRows(rows, files);
        }
        setNotice(files.length + ' file' + (files.length === 1 ? '' : 's') + ' imported.');
        setFiles([]);
        setParsedCount(0);
      }

      if (!manualRow && files.length === 0) {
        setError('Add a manual entry or drop a CSV file to import.');
      }
    } finally {
      setBusy(false);
    }
  };

  const gross = Number.parseFloat(manual.gross);
  const pct = Number.parseFloat(manual.agencyPct) || 0;
  const agencySplit = Number.isFinite(gross) ? (gross * pct) / 100 : 0;
  const modelSplit = Number.isFinite(gross) ? gross - agencySplit : 0;

  const fieldClass =
    'w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]/60';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Import CSV or log entry"
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-[#0A0A0A] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">Import CSV / Log Entry</h3>
            <p className="mt-1 text-xs text-[#888888]">
              Drop one or more CSV files, or log a single entry by hand. Splits are calculated automatically.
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

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            addFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={
            'mt-6 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-8 text-center transition-colors ' +
            (dragging ? 'border-[#FF1493] bg-[#FF1493]/10' : 'border-white/15 bg-black/40 hover:border-white/30')
          }
        >
          <UploadCloud size={24} className="text-[#FF1493]" />
          <p className="text-sm text-white">Drag and drop CSV files here</p>
          <p className="text-xs text-[#888888]">or click to browse — multiple files supported</p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            multiple
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>

        {files.length > 0 && (
          <ul className="mt-4 space-y-2">
            {files.map((file, index) => (
              <li
                key={file.name + index}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-[#111111] px-3 py-2"
              >
                <span className="flex items-center gap-2 truncate text-sm text-white">
                  <FileText size={14} className="shrink-0 text-[#FF1493]" />
                  <span className="truncate">{file.name}</span>
                </span>
                <span className="flex items-center gap-3">
                  <Check size={14} className="text-emerald-400" />
                  <button
                    onClick={() => removeFile(index)}
                    aria-label={'Remove ' + file.name}
                    className="rounded p-1 text-[#888888] transition-colors hover:bg-white/5 hover:text-red-400"
                  >
                    <Trash2 size={14} />
                  </button>
                </span>
              </li>
            ))}
            <li className="text-xs text-[#888888]">{parsedCount} entries detected across the selected files.</li>
          </ul>
        )}

        <div className="mt-6 rounded-xl border border-white/10 bg-[#111111] p-4">
          <h4 className="flex items-center gap-2 text-sm font-medium text-white">
            <PencilLine size={14} className="text-[#FF1493]" />
            Manual Entry
          </h4>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Date</label>
              <input
                type="date"
                className={fieldClass}
                value={manual.date}
                onChange={(e) => setManual((prev) => ({ ...prev, date: e.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Model</label>
              <select
                className={fieldClass}
                value={manual.creatorId}
                onChange={(e) => setManual((prev) => ({ ...prev, creatorId: e.target.value }))}
              >
                <option value="" className="bg-[#111111]">Unassigned</option>
                {creators.map((creator) => (
                  <option key={creator.id} value={creator.id} className="bg-[#111111]">
                    {creator.display_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs text-[#888888]">Source</label>
              <div className="grid grid-cols-3 gap-2">
                {CATEGORIES.map(({ key, title }) => (
                  <button
                    key={key}
                    onClick={() => handleSourceChange(key)}
                    className={
                      'flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ' +
                      (manual.source === key
                        ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                        : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                    }
                  >
                    <span className={'h-2 w-2 rounded-full ' + SOURCE_DOT[key]} />
                    {SOURCE_TITLE[key]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Platform</label>
              <select
                className={fieldClass}
                value={manual.platform}
                onChange={(e) => setManual((prev) => ({ ...prev, platform: e.target.value }))}
              >
                {platforms.map((platform) => (
                  <option key={platform} value={platform} className="bg-[#111111]">
                    {platform}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Tokens (streaming only)</label>
              <input
                type="number"
                min={0}
                className={fieldClass}
                placeholder="0"
                value={manual.tokens}
                onChange={(e) => setManual((prev) => ({ ...prev, tokens: e.target.value }))}
                disabled={manual.source !== 'streaming'}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Gross (USD)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                className={fieldClass}
                placeholder="0.00"
                value={manual.gross}
                onChange={(e) => setManual((prev) => ({ ...prev, gross: e.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#888888]">Agency Split %</label>
              {pctEditing ? (
                <input
                  autoFocus
                  type="number"
                  min={0}
                  max={100}
                  className={fieldClass}
                  value={pctDraft}
                  onChange={(e) => setPctDraft(e.target.value)}
                  onBlur={commitPct}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitPct();
                  }}
                />
              ) : (
                <button
                  onClick={() => {
                    setPctDraft(manual.agencyPct);
                    setPctEditing(true);
                  }}
                  className={
                    fieldClass +
                    ' flex items-center justify-between text-left transition-colors hover:border-white/25'
                  }
                >
                  <span>{pct}%</span>
                  <PencilLine size={12} className="text-[#888888]" />
                </button>
              )}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-[#888888]">
            <span>
              Agency: <span className="text-white">${agencySplit.toFixed(2)}</span>
            </span>
            <span>
              Model: <span className="text-white">${modelSplit.toFixed(2)}</span>
            </span>
            <span className="text-[#666666]">Splits are calculated automatically.</span>
          </div>
        </div>

        {error && <p className="mt-4 text-xs text-red-400">{error}</p>}
        {notice && !error && <p className="mt-4 text-xs text-emerald-400">{notice}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2.5 text-sm text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
          >
            Done
          </button>
          <button
            onClick={handleImport}
            disabled={busy}
            className="flex items-center gap-2 rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy && <Loader2 size={14} className="animate-spin" />}
            {busy ? 'Importing...' : 'Import'}
          </button>
        </div>
      </div>
    </div>
  );
}
