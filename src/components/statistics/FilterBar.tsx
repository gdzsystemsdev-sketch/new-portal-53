import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, X } from 'lucide-react';
import {
  CATEGORIES,
  platformsForCategory,
  type CategoryKey,
  type PlatformConfig,
} from '@/lib/statistics';
import type { Creator } from '@/lib/supabase';
import { safeTrim } from '@/lib/strings';

export type PeriodPill = 'week' | 'month' | 'all';

interface FilterBarProps {
  range: { start: string; end: string } | null;
  onRangeChange: (range: { start: string; end: string } | null) => void;
  selectedPlatforms: string[];
  onTogglePlatform: (platform: string) => void;
  platformConfig: PlatformConfig;
  models: Creator[];
  selectedModel: string;
  onModelChange: (model: string) => void;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function isoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIso(value: string): Date | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function startOfWeek(date: Date): Date {
  const next = new Date(date);
  const day = (next.getDay() + 6) % 7;
  next.setDate(next.getDate() - day);
  return next;
}

function fmtShort(value: string): string {
  const parsed = parseIso(value);
  if (!parsed) return value;
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function fmtRangeLabel(start: string | null, end: string | null): string {
  if (start && end) {
    const startYear = start.slice(0, 4);
    const endYear = end.slice(0, 4);
    const suffix = startYear === endYear ? ', ' + endYear : ', ' + startYear + ' – ' + endYear;
    return fmtShort(start) + ' – ' + fmtShort(end) + suffix;
  }
  if (start) return 'From ' + fmtShort(start);
  if (end) return 'Until ' + fmtShort(end);
  return 'Any date';
}

function CalendarPopover({
  initial,
  title,
  rangeStart,
  rangeEnd,
  onPick,
}: {
  initial: string | null;
  title: string;
  rangeStart: string | null;
  rangeEnd: string | null;
  onPick: (value: string | null) => void;
}) {
  const base = parseIso(initial ?? '') ?? new Date();
  const [viewYear, setViewYear] = useState(base.getFullYear());
  const [viewMonth, setViewMonth] = useState(base.getMonth());

  const firstDay = new Date(viewYear, viewMonth, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: startOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const todayIso = isoDate(new Date());

  return (
    <div className="absolute left-0 top-full z-30 mt-2 w-72 rounded-xl border border-white/10 bg-[#111111] p-4 shadow-2xl">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs text-[#888888]">{title}</span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              const m = viewMonth - 1;
              setViewMonth(m < 0 ? 11 : m);
              if (m < 0) setViewYear(viewYear - 1);
            }}
            className="rounded p-1 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
            aria-label="Previous month"
          >
            <ChevronDown size={14} className="rotate-90" />
          </button>
          <span className="px-1 text-xs font-medium text-white">
            {MONTHS[viewMonth]} {viewYear}
          </span>
          <button
            onClick={() => {
              const m = viewMonth + 1;
              setViewMonth(m > 11 ? 0 : m);
              if (m > 11) setViewYear(viewYear + 1);
            }}
            className="rounded p-1 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
            aria-label="Next month"
          >
            <ChevronDown size={14} className="-rotate-90" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <span key={i} className="py-1 text-[10px] text-[#666666]">
            {d}
          </span>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <span key={'empty' + i} />;
          const cellIso = isoDate(new Date(viewYear, viewMonth, day));
          const isToday = cellIso === todayIso;
          const isEndpoint = cellIso === initial;
          const inRange =
            rangeStart && rangeEnd && cellIso > rangeStart && cellIso < rangeEnd;
          return (
            <button
              key={cellIso}
              onClick={() => onPick(cellIso)}
              className={
                'rounded-md py-1 text-xs transition-colors ' +
                (isEndpoint
                  ? 'bg-[#FF1493] font-medium text-white'
                  : inRange
                    ? 'bg-[#FF1493]/15 font-medium text-[#FF1493]'
                    : isToday
                      ? 'text-[#FF1493] hover:bg-white/5'
                      : 'text-[#888888] hover:bg-white/5 hover:text-white')
              }
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function RangePicker({
  label,
  start,
  end,
  onApply,
}: {
  label: string;
  start: string | null;
  end: string | null;
  onApply: (start: string | null, end: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const display = fmtRangeLabel(start, end);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((prev) => !prev)}
        className={
          'flex items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ' +
          (start || end
            ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
            : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
        }
      >
        <CalendarDays size={13} />
        <span>{label + ': ' + display}</span>
        <ChevronDown size={12} />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-30 mt-2 flex gap-3">
          <CalendarPopover
            initial={start}
            title="Start date"
            rangeStart={start}
            rangeEnd={end}
            onPick={(value) => {
              if (value && end && value > end) onApply(value, null);
              else onApply(value, end);
              if (value && end && value <= end) setOpen(false);
            }}
          />
          <CalendarPopover
            initial={end}
            title="End date"
            rangeStart={start}
            rangeEnd={end}
            onPick={(value) => {
              if (value && start && value < start) onApply(null, value);
              else onApply(start, value);
              if (value && start && value >= start) setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}

export default function FilterBar({
  range,
  onRangeChange,
  selectedPlatforms,
  onTogglePlatform,
  platformConfig,
  models,
  selectedModel,
  onModelChange,
}: FilterBarProps) {
  const [period, setPeriod] = useState<PeriodPill>('all');

  const applyPeriod = (next: PeriodPill) => {
    setPeriod(next);
    if (next === 'all') {
      onRangeChange(null);
      return;
    }
    const now = new Date();
    const start = next === 'week' ? startOfWeek(now) : new Date(now.getFullYear(), now.getMonth(), 1);
    onRangeChange({ start: isoDate(start), end: isoDate(now) });
  };

  const modelPill = (active: boolean) =>
    'shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-xs transition-colors ' +
    (active
      ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
      : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white');

  return (
    <div className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="mr-1 text-xs font-medium uppercase tracking-wide text-[#888888]">Model</h3>
        <div className="flex max-w-full gap-2 overflow-x-auto pb-1">
          <button onClick={() => onModelChange('all')} className={modelPill(selectedModel === 'all')}>
            All Models
          </button>
          {models.map((creator) => {
            const label = safeTrim(creator.display_name) || safeTrim(creator.handle) || 'Unnamed model';
            return (
              <button
                key={creator.id}
                onClick={() => onModelChange(creator.id)}
                className={modelPill(selectedModel === creator.id)}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <RangePicker
          label="Date Range"
          start={range?.start ?? null}
          end={range?.end ?? null}
          onApply={(start, end) => {
            setPeriod('all');
            onRangeChange(start || end ? { start: start ?? end!, end: end ?? start! } : null);
          }}
        />
        <div className="flex items-center gap-2">
          {(
            [
              { key: 'week' as const, label: 'This Week' },
              { key: 'month' as const, label: 'This Month' },
              { key: 'all' as const, label: 'All Time' },
            ]
          ).map((pill) => (
            <button
              key={pill.key}
              onClick={() => applyPeriod(pill.key)}
              className={
                'rounded-full border px-4 py-1.5 text-xs transition-colors ' +
                (period === pill.key
                  ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                  : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
              }
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        {CATEGORIES.map(({ key, title }) => (
          <div key={key} className="rounded-xl border border-white/10 bg-[#111111] p-4">
            <h4 className="text-xs font-medium uppercase tracking-wide text-[#888888]">{title}</h4>
            <div className="mt-3 flex flex-wrap gap-2">
              {platformsForCategory(key, platformConfig).map((platform) => {
                const active = selectedPlatforms.includes(platform);
                return (
                  <button
                    key={key + platform}
                    onClick={() => onTogglePlatform(platform)}
                    className={
                      'rounded-full border px-3 py-1.5 text-xs transition-colors ' +
                      (active
                        ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                        : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                    }
                  >
                    {platform}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {(selectedPlatforms.length > 0 || range || selectedModel !== 'all') && (
        <div className="mt-4 flex items-center justify-between">
          <p className="text-xs text-[#666666]">
            {[
              selectedModel !== 'all'
                ? safeTrim(models.find((c) => c.id === selectedModel)?.display_name) ||
                  safeTrim(models.find((c) => c.id === selectedModel)?.handle) ||
                  'Selected model'
                : null,
              selectedPlatforms.length > 0
                ? selectedPlatforms.length + ' platform' + (selectedPlatforms.length === 1 ? '' : 's') + ' selected'
                : null,
              range ? fmtRangeLabel(range.start, range.end) : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <button
            onClick={() => {
              onRangeChange(null);
              onModelChange('all');
              selectedPlatforms.forEach((p) => onTogglePlatform(p));
            }}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
          >
            <X size={12} />
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
