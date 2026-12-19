import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { ddMmYyyyToIso, isoToDdMmYyyy, type LedgerRow } from '@/lib/payouts';
import { safeTrim } from '@/lib/strings';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function isoDate(date: Date): string {
  return (
    date.getFullYear() +
    '-' +
    String(date.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(date.getDate()).padStart(2, '0')
  );
}

interface PeriodPickerModalProps {
  title: string;
  subtitle: string;
  row: LedgerRow;
  onSave: (periodFrom: string, periodTo: string) => Promise<boolean>;
  onClose: () => void;
}

export default function PeriodPickerModal({ title, subtitle, row, onSave, onClose }: PeriodPickerModalProps) {
  const initialFrom = safeTrim(row.periodFrom);
  const initialTo = safeTrim(row.periodTo);

  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const baseIso = ddMmYyyyToIso(initialFrom) || ddMmYyyyToIso(initialTo) || isoDate(new Date());
  const [viewYear, setViewYear] = useState(Number(baseIso.slice(0, 4)));
  const [viewMonth, setViewMonth] = useState(Number(baseIso.slice(5, 7)) - 1);

  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    return [
      ...Array.from({ length: startOffset }, () => null),
      ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ];
  }, [viewYear, viewMonth]);

  const fromIso = ddMmYyyyToIso(from);
  const toIso = ddMmYyyyToIso(to);
  const todayIso = isoDate(new Date());

  const pick = (iso: string) => {
    setError('');
    if (!fromIso || (fromIso && toIso)) {
      setFrom(isoToDdMmYyyy(iso));
      setTo('');
      return;
    }
    if (iso < fromIso) {
      setTo(from);
      setFrom(isoToDdMmYyyy(iso));
      return;
    }
    setTo(isoToDdMmYyyy(iso));
  };

  const applyField = (value: string, which: 'from' | 'to') => {
    setError('');
    const iso = ddMmYyyyToIso(value);
    if (which === 'from') setFrom(iso ? isoToDdMmYyyy(iso) : value);
    else setTo(iso ? isoToDdMmYyyy(iso) : value);
  };

  const valid = Boolean(fromIso && toIso && toIso >= fromIso);

  const save = async () => {
    if (!valid) {
      setError('Pick both a From and To date — the end date must be on or after the start date.');
      return;
    }
    setSaving(true);
    const ok = await onSave(from, to);
    setSaving(false);
    if (ok) onClose();
    else setError('Could not save the period. Please try again.');
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Select payout period"
        className="relative w-full max-w-md rounded-2xl border border-white/10 bg-black p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div className="min-w-0">
            <h3 className="text-lg font-semibold text-white">{title}</h3>
            <p className="mt-1 text-xs text-[#888888]">{subtitle}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close period picker"
            className="shrink-0 rounded-lg p-2 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 rounded-xl border border-white/10 bg-[#0A0A0A] p-4">
          <div className="flex items-center justify-between">
            <button
              onClick={() => {
                const m = viewMonth - 1;
                if (m < 0) {
                  setViewMonth(11);
                  setViewYear(viewYear - 1);
                } else setViewMonth(m);
              }}
              aria-label="Previous month"
              className="rounded-lg p-2 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-sm font-semibold text-white">
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button
              onClick={() => {
                const m = viewMonth + 1;
                if (m > 11) {
                  setViewMonth(0);
                  setViewYear(viewYear + 1);
                } else setViewMonth(m);
              }}
              aria-label="Next month"
              className="rounded-lg p-2 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1 text-center">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <span key={i} className="py-1 text-[10px] text-[#666666]">
                {d}
              </span>
            ))}
            {cells.map((day, i) => {
              if (day === null) return <span key={'empty' + i} />;
              const cellIso = isoDate(new Date(viewYear, viewMonth, day));
              const isFrom = cellIso === fromIso;
              const isTo = cellIso === toIso;
              const inRange = fromIso && toIso ? cellIso > fromIso && cellIso < toIso : false;
              return (
                <button
                  key={cellIso}
                  onClick={() => pick(cellIso)}
                  className={
                    'rounded-md py-1.5 text-xs transition-colors ' +
                    (isFrom || isTo
                      ? 'bg-[#FF1493] font-bold text-white'
                      : inRange
                        ? 'bg-[#FF1493]/20 font-semibold text-[#FF1493]'
                        : cellIso === todayIso
                          ? 'text-[#FF1493] hover:bg-white/5'
                          : 'text-white hover:bg-white/5')
                  }
                >
                  {day}
                </button>
              );
            })}
          </div>

          <p className="mt-3 flex items-center gap-1.5 text-[10px] text-[#666666]">
            <CalendarDays size={11} />
            Click your start date, then your end date — both are saved exactly as picked.
          </p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">From (dd/mm/yyyy)</label>
            <input
              value={from}
              onChange={(e) => applyField(e.target.value, 'from')}
              placeholder="dd/mm/yyyy"
              className="w-full rounded-lg border border-white/10 bg-[#0A0A0A] px-3 py-2.5 text-sm text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]/60"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">To (dd/mm/yyyy)</label>
            <input
              value={to}
              onChange={(e) => applyField(e.target.value, 'to')}
              placeholder="dd/mm/yyyy"
              className="w-full rounded-lg border border-white/10 bg-[#0A0A0A] px-3 py-2.5 text-sm text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]/60"
            />
          </div>
        </div>

        <p className="mt-3 rounded-lg border border-white/10 bg-[#0A0A0A] px-3 py-2 text-xs text-white">
          Locked period:{' '}
          <span className="font-bold text-[#FF1493]">
            {valid ? `${from} – ${to}` : 'Select Dates'}
          </span>
        </p>

        {error && (
          <p className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2 text-xs text-red-300">
            {error}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-3 border-t border-white/10 pt-4">
          <button
            onClick={onClose}
            disabled={saving}
            className="rounded-lg border border-white/10 px-4 py-2.5 text-sm font-medium text-[#CCCCCC] transition-colors hover:border-white/25 hover:text-white disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? 'Saving...' : 'Save Period'}
          </button>
        </div>
      </div>
    </div>
  );
}
