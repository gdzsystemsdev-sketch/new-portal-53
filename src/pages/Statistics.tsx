import { useEffect, useMemo, useState } from 'react';
import { Download, Loader as Loader2, Plus, Settings2, Trash2, FileDown } from 'lucide-react';
import { supabase, type Creator } from '@/lib/supabase';
import {
  CATEGORIES,
  DEFAULT_PLATFORM_CONFIG,
  SOURCE_DOT_CLASS,
  SOURCE_TITLE,
  deleteEntry,
  deleteOptionalPlatform,
  downloadCsvFile,
  insertEntry,
  insertCsvFile,
  loadCsvFiles,
  loadEntries,
  loadPlatformConfig,
  modelDisplayName,
  saveOptionalPlatform,
  type CategoryKey,
  type CsvFile,
  type EntrySource,
  type PlatformConfig,
  type RevenueEntry,
} from '@/lib/statistics';
import { subscribe } from '@/lib/snapshotStore';
import { safeTrim } from '@/lib/strings';
import FilterBar from '@/components/statistics/FilterBar';
import OptionalPlatformsModal from '@/components/statistics/OptionalPlatformsModal';
import ImportModal from '@/components/statistics/ImportModal';
import type { NewEntryInput } from '@/lib/statistics';

function inRange(entryDate: string, range: { start: string; end: string } | null): boolean {
  if (!range) return true;
  return entryDate >= range.start && entryDate <= range.end;
}

function fmtUsd(value: number): string {
  return '$' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtInt(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

export default function Statistics() {
  const [creators, setCreators] = useState<Creator[]>([]);
  const [entries, setEntries] = useState<RevenueEntry[]>([]);
  const [csvFiles, setCsvFiles] = useState<CsvFile[]>([]);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(DEFAULT_PLATFORM_CONFIG);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [range, setRange] = useState<{ start: string; end: string } | null>(null);
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
  const [modelFilter, setModelFilter] = useState<string>('all');

  const [configOpen, setConfigOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [creatorsRes, entriesRes, configRes, filesRes] = await Promise.all([
        supabase.from('creators').select('*').order('created_at', { ascending: true }),
        loadEntries(),
        loadPlatformConfig(),
        loadCsvFiles(),
      ]);
      if (cancelled) return;
      setCreators(creatorsRes.data ?? []);
      setEntries(entriesRes.entries);
      setLoadError(entriesRes.error);
      if (configRes) setPlatformConfig(configRes);
      setCsvFiles(filesRes);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep filter pills in sync when platforms change elsewhere (e.g. model overview).
  useEffect(() => {
    const unsubscribe = subscribe(() => {
      loadPlatformConfig().then((cfg) => setPlatformConfig(cfg));
    });
    return unsubscribe;
  }, []);

  const handleSaveOptional = async (category: CategoryKey, slot: number, label: string) => {
    const trimmed = label.trim();
    if (!trimmed) return;
    const targetSlot = slot >= 1 ? slot : Date.now();
    await saveOptionalPlatform(category, targetSlot, trimmed);
    setPlatformConfig(await loadPlatformConfig());
  };

  const handleDeleteOptional = async (category: CategoryKey, slot: number) => {
    await deleteOptionalPlatform(category, slot);
    setPlatformConfig(await loadPlatformConfig());
  };

  const handleImportRows = async (
    rows: NewEntryInput[],
    files: { name: string; content: string }[]
  ): Promise<{ inserted: number; failed: number }> => {
    let inserted = 0;
    let failed = 0;
    const savedRows: RevenueEntry[] = [];
    for (const row of rows) {
      const saved = await insertEntry(row);
      if (saved) {
        savedRows.push(saved);
        inserted++;
      } else {
        failed++;
      }
    }
    const newFiles: CsvFile[] = [];
    for (const file of files) {
      const savedFile = await insertCsvFile(file.name, file.content);
      if (savedFile) newFiles.push(savedFile);
    }
    setEntries((prev) => [...savedRows, ...prev]);
    if (newFiles.length > 0) setCsvFiles((prev) => [...newFiles, ...prev]);
    return { inserted, failed };
  };

  const handleDeleteEntry = async (id: string) => {
    const ok = await deleteEntry(id);
    if (ok) setEntries((prev) => prev.filter((e) => e.id !== id));
  };

  const exportCsv = () => {
    const header = 'Date,Model,Tokens (Streaming),Off-Platform (USD),Subscription Page (USD),Total Gross (USD),Agency Split (USD),Net Model Payout (USD)';
    const lines = filteredEntries.map((entry) => {
      const gross = Number(entry.gross_usd);
      const agency = (gross * Number(entry.agency_pct)) / 100;
      const modelName = modelDisplayName(entry, creators);
      const bySource = (source: EntrySource) =>
        entry.source === source ? gross.toFixed(2) : '0.00';
      return [
        entry.entry_date,
        '"' + modelName.replace(/"/g, '""') + '"',
        entry.source === 'streaming' ? fmtInt(Number(entry.tokens)) : '0',
        bySource('off_platform'),
        bySource('subscription'),
        gross.toFixed(2),
        agency.toFixed(2),
        (gross - agency).toFixed(2),
      ].join(',');
    });
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'revenue-ledger.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const filtered = useMemo(() => {
    const selectedCreator =
      modelFilter !== 'all'
        ? creators.find((c) => safeTrim(c.id) === safeTrim(modelFilter)) ?? null
        : null;
    const matchName = safeTrim(selectedCreator?.display_name).toLowerCase();
    const matchHandle = safeTrim(selectedCreator?.handle).toLowerCase();
    return entries.filter((entry) => {
      if (!inRange(entry.entry_date, range)) return false;
      if (selectedPlatforms.length > 0 && !selectedPlatforms.includes(entry.platform)) return false;
      if (modelFilter === 'all') return true;
      const id = safeTrim(entry.creator_id);
      if (id) return id === safeTrim(modelFilter);
      const name = safeTrim(modelDisplayName(entry, creators));
      const modelName = safeTrim(entry.model_name);
      if (modelFilter === 'unassigned') return name === 'unassigned';
      if (!name) return false;
      const nameLower = name.toLowerCase();
      const modelNameLower = modelName.toLowerCase();
      return (
        nameLower === matchName ||
        (matchHandle !== '' && (nameLower === matchHandle || modelNameLower === matchHandle)) ||
        (matchName !== '' && modelNameLower === matchName)
      );
    });
  }, [entries, range, selectedPlatforms, modelFilter, creators]);

  const totals = useMemo(() => {
    let tokens = 0;
    let gross = 0;
    let agency = 0;
    let model = 0;
    for (const entry of filtered) {
      const g = Number(entry.gross_usd);
      const a = (g * Number(entry.agency_pct)) / 100;
      tokens += entry.source === 'streaming' ? Number(entry.tokens) : 0;
      gross += g;
      agency += a;
      model += g - a;
    }
    return { tokens, gross, agency, model };
  }, [filtered]);

  const streamingDays = useMemo(() => {
    const days = new Set<string>();
    filtered.forEach((e) => {
      if (e.source === 'streaming' && Number(e.gross_usd) > 0) days.add(e.entry_date);
    });
    return days.size;
  }, [filtered]);

  const activeModelCount = useMemo(() => {
    const ids = new Set<string>();
    filtered.forEach((e) => e.creator_id && ids.add(e.creator_id));
    filtered.forEach((e) => {
      if (!e.creator_id) ids.add('unassigned:' + e.model_name);
    });
    return ids.size;
  }, [filtered]);

  const chartData = useMemo(() => {
    const byDate = new Map<string, { gross: number; agency: number; model: number }>();
    filtered.forEach((entry) => {
      const current = byDate.get(entry.entry_date) ?? { gross: 0, agency: 0, model: 0 };
      const g = Number(entry.gross_usd);
      const a = (g * Number(entry.agency_pct)) / 100;
      current.gross += g;
      current.agency += a;
      current.model += g - a;
      byDate.set(entry.entry_date, current);
    });
    return Array.from(byDate.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, values]) => ({ date, ...values }));
  }, [filtered]);

  const chartMax = chartData.reduce((max, d) => Math.max(max, d.gross), 0);

  const platformRows = useMemo(() => {
    const rows: {
      category: CategoryKey;
      title: string;
      platforms: {
        platform: string;
        tokens: number;
        gross: number;
        agency: number;
        model: number;
      }[];
    }[] = [];
    CATEGORIES.forEach(({ key, title }) => {
      const byPlatform = new Map<string, { tokens: number; gross: number; agency: number; model: number }>();
      filtered.forEach((entry) => {
        if (entry.source !== key) return;
        const current = byPlatform.get(entry.platform) ?? { tokens: 0, gross: 0, agency: 0, model: 0 };
        const g = Number(entry.gross_usd);
        const a = (g * Number(entry.agency_pct)) / 100;
        current.tokens += entry.source === 'streaming' ? Number(entry.tokens) : 0;
        current.gross += g;
        current.agency += a;
        current.model += g - a;
        byPlatform.set(entry.platform, current);
      });
      rows.push({
        category: key,
        title,
        platforms: Array.from(byPlatform.entries())
          .map(([platform, values]) => ({ platform, ...values }))
          .sort((a, b) => b.gross - a.gross),
      });
    });
    return rows;
  }, [filtered]);

  const modelRows = useMemo(() => {
    const byModel = new Map<
      string,
      { creator: Creator | null; name: string; days: Set<string>; tokens: number; gross: number; agency: number }
    >();
    filtered.forEach((entry) => {
      const creator = entry.creator_id ? creators.find((c) => c.id === entry.creator_id) ?? null : null;
      const name = modelDisplayName(entry, creators);
      const key = creator ? creator.id : 'unassigned:' + name;
      const current =
        byModel.get(key) ?? { creator, name, days: new Set<string>(), tokens: 0, gross: 0, agency: 0 };
      const g = Number(entry.gross_usd);
      const a = (g * Number(entry.agency_pct)) / 100;
      current.days.add(entry.entry_date);
      current.tokens += entry.source === 'streaming' ? Number(entry.tokens) : 0;
      current.gross += g;
      current.agency += a;
      byModel.set(key, current);
    });
    return Array.from(byModel.values())
      .map((row) => ({ ...row, modelPayout: row.gross - row.agency }))
      .sort((a, b) => b.gross - a.gross);
  }, [filtered, creators]);

  const filteredEntries = filtered;

  const totalGrossForShare = totals.gross;

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center rounded-2xl border border-white/10 bg-[#0A0A0A]">
        <Loader2 size={20} className="animate-spin text-[#888888]" />
      </div>
    );
  }

  const kpis = [
    { label: 'TOTAL TOKENS', value: fmtInt(totals.tokens) },
    { label: 'GROSS REVENUE', value: fmtUsd(totals.gross) },
    { label: 'AGENCY EARNINGS', value: fmtUsd(totals.agency) },
    { label: "MODELS' EARNINGS", value: fmtUsd(totals.model) },
    { label: 'ACTIVE MODELS & HOURS', value: activeModelCount + ' / ' + streamingDays + 'h' },
  ];

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">Statistics</h1>
          <p className="mt-2 text-sm text-[#888888]">The financial ledger for revenue and spend.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setConfigOpen(true)}
            className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#111111] px-4 py-2.5 text-sm text-[#888888] transition-colors hover:border-white/25 hover:text-white"
          >
            <Settings2 size={15} />
            Edit Optional Platforms
          </button>
          <button
            onClick={() => setImportOpen(true)}
            className="flex items-center gap-2 rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            <Plus size={15} />
            Import CSV / Log Entry
          </button>
        </div>
      </div>

      {loadError && (
        <div className="mb-6 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-300">
          Could not load saved entries. Please refresh the page.
        </div>
      )}

      <FilterBar
        range={range}
        onRangeChange={setRange}
        selectedPlatforms={selectedPlatforms}
        onTogglePlatform={(platform) =>
          setSelectedPlatforms((prev) =>
            prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform]
          )
        }
        platformConfig={platformConfig}
        models={creators}
        selectedModel={modelFilter}
        onModelChange={setModelFilter}
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
            <p className="text-[11px] tracking-wide text-[#888888]">{kpi.label}</p>
            <p className="mt-3 text-2xl font-semibold text-white">{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-2xl border border-white/10 bg-[#0A0A0A] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight text-white">Revenue Over Time</h2>
          <div className="flex items-center gap-4 text-xs text-[#888888]">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-white" /> Gross
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#FF1493]" /> Agency Cut
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#666666]" /> Models' Take
            </span>
          </div>
        </div>
        {chartData.length === 0 ? (
          <div className="mt-6 flex min-h-[220px] items-center justify-center rounded-xl border border-white/5 bg-[#111111]">
            <p className="text-sm text-[#666666]">No entries recorded yet</p>
          </div>
        ) : (
          <div className="mt-6">
            <div className="flex h-48 items-end gap-1">
              {chartData.map((d) => (
                <div key={d.date} className="group relative flex h-full flex-1 items-end justify-center gap-0.5">
                  <div
                    className="w-full max-w-3 rounded-t bg-white/80"
                    style={{ height: chartMax > 0 ? (d.gross / chartMax) * 100 + '%' : '0%' }}
                  />
                  <div
                    className="w-full max-w-3 rounded-t bg-[#FF1493]"
                    style={{ height: chartMax > 0 ? (d.agency / chartMax) * 100 + '%' : '0%' }}
                  />
                  <div
                    className="w-full max-w-3 rounded-t bg-[#666666]"
                    style={{ height: chartMax > 0 ? (d.model / chartMax) * 100 + '%' : '0%' }}
                  />
                  <div className="pointer-events-none absolute bottom-full left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/10 bg-[#111111] px-3 py-2 text-xs text-white group-hover:block">
                    <div className="font-medium">{d.date}</div>
                    <div className="text-[#888888]">Gross {fmtUsd(d.gross)}</div>
                    <div className="text-[#888888]">Agency {fmtUsd(d.agency)}</div>
                    <div className="text-[#888888]">Models {fmtUsd(d.model)}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-[10px] text-[#666666]">
              <span>{chartData[0].date}</span>
              <span>{chartData[chartData.length - 1].date}</span>
            </div>
          </div>
        )}
      </div>

      <h2 className="mt-10 text-lg font-semibold tracking-tight text-white">Platform Breakdown</h2>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {platformRows.map((group) => (
          <div key={group.category} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
            <h3 className="text-sm font-medium text-white">{group.title}</h3>
            {group.platforms.length === 0 ? (
              <div className="mt-4 flex min-h-[100px] items-center justify-center rounded-xl border border-white/5 bg-[#111111]">
                <p className="text-xs text-[#666666]">No entries recorded yet</p>
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                {group.platforms.map((row) => {
                  const share = totalGrossForShare > 0 ? (row.gross / totalGrossForShare) * 100 : 0;
                  return (
                    <div key={group.category + row.platform} className="rounded-xl border border-white/5 bg-[#111111] p-3">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-sm font-medium text-white">
                          <span className={'h-2 w-2 rounded-full ' + SOURCE_DOT_CLASS[group.category]} />
                          {row.platform}
                        </span>
                        <span className="text-xs text-[#FF1493]">{share.toFixed(1)}%</span>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-[#888888] sm:grid-cols-4">
                        <span>
                          Tokens <span className="text-white">{fmtInt(row.tokens)}</span>
                        </span>
                        <span>
                          Gross <span className="text-white">{fmtUsd(row.gross)}</span>
                        </span>
                        <span>
                          Agency <span className="text-white">{fmtUsd(row.agency)}</span>
                        </span>
                        <span>
                          Model <span className="text-white">{fmtUsd(row.model)}</span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>

      <h2 className="mt-10 text-lg font-semibold tracking-tight text-white">Model Breakdown</h2>
      {modelRows.length === 0 ? (
        <div className="mt-4 flex min-h-[140px] items-center justify-center rounded-2xl border border-white/10 bg-[#0A0A0A]">
          <p className="text-sm text-[#666666]">No entries recorded yet</p>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modelRows.map((row) => {
            const initial = row.name.charAt(0).toUpperCase();
            const share = totalGrossForShare > 0 ? (row.gross / totalGrossForShare) * 100 : 0;
            return (
              <div key={row.creator ? row.creator.id : row.name} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#FF1493]/15 text-base font-semibold text-[#FF1493]">
                    {initial}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{row.name}</p>
                    <p className="text-xs text-[#888888]">{row.days.size} day{row.days.size === 1 ? '' : 's'} logged</p>
                  </div>
                  <span className="ml-auto text-xs text-[#FF1493]">{share.toFixed(1)}%</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-[#888888]">
                  <span>
                    Tokens <span className="text-white">{fmtInt(row.tokens)}</span>
                  </span>
                  <span>
                    Gross <span className="text-white">{fmtUsd(row.gross)}</span>
                  </span>
                  <span>
                    Agency <span className="text-white">{fmtUsd(row.agency)}</span>
                  </span>
                  <span>
                    Model <span className="text-white">{fmtUsd(row.modelPayout)}</span>
                  </span>
                </div>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#FF1493] transition-all"
                    style={{ width: share + '%' }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-10">
        <div className="rounded-2xl border border-white/10 bg-[#0A0A0A]">
          <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
            <h2 className="text-lg font-semibold tracking-tight text-white">All Entries</h2>
            <div className="flex items-center gap-2">
              {csvFiles.length > 0 && (
                <span className="text-xs text-[#666666]">
                  {csvFiles.length} imported file{csvFiles.length === 1 ? '' : 's'}
                </span>
              )}
              <button
                onClick={exportCsv}
                disabled={filteredEntries.length === 0}
                className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#111111] px-3 py-2 text-xs text-[#888888] transition-colors hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Download size={13} />
                Export CSV
              </button>
            </div>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center">
              <p className="text-sm text-[#666666]">No entries recorded yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-[10px] uppercase tracking-wide text-[#888888]">
                    <th className="px-6 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Model</th>
                    <th className="px-4 py-3 font-medium">Tokens (Streaming)</th>
                    <th className="px-4 py-3 font-medium">Off-Platform (USD)</th>
                    <th className="px-4 py-3 font-medium">Subscription Page (USD)</th>
                    <th className="px-4 py-3 font-medium">Total Gross (USD)</th>
                    <th className="px-4 py-3 font-medium">Agency Split (USD)</th>
                    <th className="px-4 py-3 font-medium">Net Model Payout (USD)</th>
                    <th className="px-6 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {filteredEntries.map((entry) => {
                    const gross = Number(entry.gross_usd);
                    const agency = (gross * Number(entry.agency_pct)) / 100;
                    return (
                      <tr key={entry.id} className="border-b border-white/5 text-[#888888] last:border-0 hover:bg-white/[0.03]">
                        <td className="whitespace-nowrap px-6 py-3 text-white">{entry.entry_date}</td>
                        <td className="px-4 py-3">
                          <span className="text-white">{modelDisplayName(entry, creators)}</span>
                          <span className="ml-2 flex items-center gap-1 text-[10px]">
                            <span className={'h-1.5 w-1.5 rounded-full ' + SOURCE_DOT_CLASS[entry.source]} />
                            {SOURCE_TITLE[entry.source]} · {entry.platform}
                          </span>
                        </td>
                        <td className="px-4 py-3">{entry.source === 'streaming' ? fmtInt(Number(entry.tokens)) : '—'}</td>
                        <td className="px-4 py-3">{entry.source === 'off_platform' ? fmtUsd(gross) : '—'}</td>
                        <td className="px-4 py-3">{entry.source === 'subscription' ? fmtUsd(gross) : '—'}</td>
                        <td className="px-4 py-3 text-white">{fmtUsd(gross)}</td>
                        <td className="px-4 py-3">{fmtUsd(agency)}</td>
                        <td className="px-4 py-3">{fmtUsd(gross - agency)}</td>
                        <td className="px-6 py-3">
                          <div className="flex items-center justify-end gap-1">
                            {entry.source_file && entry.source_file !== 'Manual entry' && (
                              <span
                                className="flex items-center gap-1 text-[10px] text-[#666666]"
                                title={entry.source_file}
                              >
                                <FileDown size={11} />
                              </span>
                            )}
                            <button
                              onClick={() => handleDeleteEntry(entry.id)}
                              aria-label="Delete entry"
                              className="rounded p-1.5 text-[#666666] transition-colors hover:bg-white/5 hover:text-red-400"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {csvFiles.length > 0 && (
          <div className="mt-4 rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
            <h3 className="text-sm font-medium text-white">Imported Files</h3>
            <p className="mt-1 text-xs text-[#888888]">Original uploads kept for audit. Click to download.</p>
            <ul className="mt-3 space-y-2">
              {csvFiles.map((file) => (
                <li key={file.id}>
                  <button
                    onClick={() => downloadCsvFile(file)}
                    className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-[#111111] px-3 py-2 text-left text-sm text-white transition-colors hover:border-[#FF1493]/50"
                  >
                    <span className="truncate">{file.file_name}</span>
                    <Download size={13} className="shrink-0 text-[#888888]" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <OptionalPlatformsModal
        open={configOpen}
        config={platformConfig}
        onClose={() => setConfigOpen(false)}
        onSave={handleSaveOptional}
        onDelete={handleDeleteOptional}
      />
      <ImportModal
        open={importOpen}
        creators={creators}
        platformConfig={platformConfig}
        defaultAgencyPct={50}
        onClose={() => setImportOpen(false)}
        onImportRows={handleImportRows}
      />
    </div>
  );
}
