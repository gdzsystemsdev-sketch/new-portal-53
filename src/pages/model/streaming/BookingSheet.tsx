import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, Check, X } from 'lucide-react';
import {
  WEEKDAYS,
  fmtTime12,
  nextDateForWeekday,
  weekdayFromDate,
  type StreamBooking,
} from '@/lib/modelStreaming';

interface BookingSheetProps {
  platforms: string[];
  existing: StreamBooking | null;
  initialDate?: string;
  onClose: () => void;
  onConfirm: (booking: {
    platforms: string[];
    weekday: string;
    date: string;
    start: string;
    end: string;
    note: string;
  }) => void;
}

const STEP_LABELS = ['Platforms', 'Date & Time'];
const FIELD_CLASS =
  'min-h-[52px] w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3.5 text-base text-white outline-none transition-colors focus:border-[#FF1493]/60 [color-scheme:dark]';

export default function BookingSheet({ platforms, existing, initialDate, onClose, onConfirm }: BookingSheetProps) {
  const [step, setStep] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [weekday, setWeekday] = useState('Mon');
  const [date, setDate] = useState('');
  const [start, setStart] = useState('20:00');
  const [end, setEnd] = useState('23:00');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (existing) {
      setSelected(existing.platforms);
      setWeekday(existing.weekday);
      setDate(existing.date);
      setStart(existing.start);
      setEnd(existing.end);
      setNote(existing.note);
      setStep(1);
    } else if (initialDate) {
      setDate(initialDate);
      setWeekday(weekdayFromDate(initialDate));
    }
  }, [existing, initialDate]);

  const togglePlatform = (platform: string) =>
    setSelected((prev) =>
      prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform]
    );

  const pickWeekday = (day: string) => {
    setWeekday(day);
    setDate(nextDateForWeekday(day));
  };

  const goNext = () => {
    if (!date) setDate(nextDateForWeekday(weekday));
    setStep(2);
  };

  const confirm = () => {
    if (selected.length === 0 || date === '') {
      setError('Pick at least one platform and a date.');
      return;
    }
    if (end <= start) {
      setError('End time must be after the start time.');
      return;
    }
    onConfirm({ platforms: selected, weekday, date, start, end, note: note.trim() });
  };

  const cardClass = (active: boolean) =>
    'flex min-h-[56px] w-full items-center justify-between rounded-2xl border px-5 py-4 text-left transition-colors ' +
    (active
      ? 'border-[#FF1493] bg-[#FF1493]/10'
      : 'border-white/10 bg-[#0A0A0A] hover:border-white/25');

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 p-4">
      <div className="absolute inset-0 bg-black/80" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={existing ? 'Reschedule stream' : 'Book a stream'}
        className="relative max-h-[92vh] w-full overflow-y-auto rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 shadow-2xl sm:max-w-md"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-2xl font-bold text-white">
              {existing ? 'Reschedule Stream' : 'Book a Stream'}
            </h3>
            <p className="mt-1.5 text-sm text-[#888888]">
              Step {step} of 2 — {STEP_LABELS[step - 1]}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="shrink-0 rounded-xl p-2.5 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        {step === 1 && (
          <div className="mt-6 space-y-4">
            <p className="text-base font-semibold text-white">
              Which platforms are you streaming on? <span className="text-sm text-[#888888]">(pick any)</span>
            </p>
            {platforms.map((platform) => {
              const active = selected.includes(platform);
              return (
                <button key={platform} onClick={() => togglePlatform(platform)} className={cardClass(active)}>
                  <span className="text-base font-semibold text-white">{platform}</span>
                  <span
                    className={
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors ' +
                      (active ? 'border-[#FF1493] bg-[#FF1493] text-white' : 'border-white/20 text-transparent')
                    }
                  >
                    <Check size={16} />
                  </span>
                </button>
              );
            })}
            <button
              onClick={goNext}
              disabled={selected.length === 0}
              className="flex min-h-[56px] w-full items-center justify-center rounded-xl bg-[#FF1493] px-6 text-base font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next: Pick Date &amp; Time
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="mt-6 space-y-5">
            <div>
              <label className="mb-2 block text-base font-semibold text-[#888888]">Weekday</label>
              <div className="grid grid-cols-4 gap-2">
                {WEEKDAYS.map((day) => (
                  <button
                    key={day}
                    onClick={() => pickWeekday(day)}
                    className={
                      'min-h-[48px] rounded-xl border px-2 py-2.5 text-sm font-semibold transition-colors ' +
                      (weekday === day
                        ? 'border-[#FF1493] bg-[#FF1493]/15 text-[#FF1493]'
                        : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                    }
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-base font-semibold text-[#888888]">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (e.target.value) setWeekday(weekdayFromDate(e.target.value));
                }}
                className={FIELD_CLASS}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-2 block text-base font-semibold text-[#888888]">Start Time</label>
                <input type="time" value={start} onChange={(e) => setStart(e.target.value)} className={FIELD_CLASS} />
              </div>
              <div>
                <label className="mb-2 block text-base font-semibold text-[#888888]">End Time</label>
                <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className={FIELD_CLASS} />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-base font-semibold text-[#888888]">
                Shift Note <span className="font-normal text-[#666666]">(optional)</span>
              </label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder="e.g. Costume stream — test the toy before going live"
                className={FIELD_CLASS + ' min-h-[80px] resize-none'}
              />
            </div>

            {error && <p className="text-sm text-red-400">{error}</p>}

            <button
              onClick={confirm}
              className="flex min-h-[56px] w-full items-center justify-center rounded-xl bg-[#FF1493] px-6 text-base font-semibold text-white transition-opacity hover:opacity-90"
            >
              {existing ? 'Save Changes' : 'Confirm Stream Booking'}
            </button>
            <button
              onClick={() => setStep(1)}
              className="flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#111111] px-6 text-sm font-semibold text-[#888888] transition-colors hover:text-white"
            >
              <ChevronLeft size={16} />
              Back to Platforms
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export function fmtWindow(start: string, end: string): string {
  return fmtTime12(start) + ' – ' + fmtTime12(end);
}
