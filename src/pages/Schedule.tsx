import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader as Loader2, Plus, Clock, CalendarPlus } from 'lucide-react';
import { supabase, type Creator } from '@/lib/supabase';
import type { CategoryKey } from '@/lib/statistics';
import {
  CATEGORY_BLOCK_CLASS,
  CATEGORY_DOT_CLASS,
  CATEGORY_TITLE,
  STATUS_PILL_CLASS,
  deleteShift,
  durationMinutes,
  fmtDuration,
  fmtTime,
  fmtWeekRange,
  insertShift,
  isoDate,
  loadShifts,
  startOfWeek,
  addDays,
  updateShift,
  weekDays,
  type NewShiftInput,
  type Shift,
} from '@/lib/schedule';
import ShiftModal from '@/components/schedule/ShiftModal';

function fmtUsdHours(minutes: number): string {
  return Math.round((minutes / 60) * 10) / 10 + 'h';
}

export default function Schedule() {
  const [creators, setCreators] = useState<Creator[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [modelKey, setModelKey] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [modalDate, setModalDate] = useState(() => isoDate(new Date()));
  const [editTarget, setEditTarget] = useState<Shift | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [creatorsRes, shiftsRes] = await Promise.all([
        supabase.from('creators').select('*').order('created_at', { ascending: true }),
        loadShifts(),
      ]);
      if (cancelled) return;
      setCreators(creatorsRes.data ?? []);
      setShifts(shiftsRes);
      setLoadError(false);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const days = useMemo(() => weekDays(weekStart), [weekStart]);
  const weekStartIso = isoDate(weekStart);
  const weekEndIso = isoDate(addDays(weekStart, 6));

  const filteredShifts = useMemo(
    () => (modelKey === 'all' ? shifts : shifts.filter((s) => s.creator_id === modelKey)),
    [shifts, modelKey]
  );

  const weekShifts = useMemo(
    () => filteredShifts.filter((s) => s.shift_date >= weekStartIso && s.shift_date <= weekEndIso),
    [filteredShifts, weekStartIso, weekEndIso]
  );

  const bookedMinutes = useMemo(
    () => weekShifts.reduce((sum, shift) => sum + durationMinutes(shift), 0),
    [weekShifts]
  );

  const coverageGaps = useMemo(() => {
    const activeCount = modelKey === 'all' ? creators.length : 1;
    if (activeCount === 0) return 0;
    let gaps = 0;
    for (const day of days) {
      const dayIso = isoDate(day);
      const dayShifts = weekShifts.filter((s) => s.shift_date === dayIso);
      const bookedCreators = new Set(dayShifts.map((s) => s.creator_id));
      let missing = 0;
      for (const creator of creators) {
        if (modelKey !== 'all' && creator.id !== modelKey) continue;
        if (!bookedCreators.has(creator.id)) missing++;
      }
      if (modelKey !== 'all') missing = bookedCreators.size === 0 ? 1 : 0;
      if (missing > 0) gaps += missing;
    }
    return gaps;
  }, [days, weekShifts, creators, modelKey]);

  const shiftsByDate = useMemo(() => {
    const map = new Map<string, Shift[]>();
    for (const shift of filteredShifts) {
      const list = map.get(shift.shift_date) ?? [];
      list.push(shift);
      map.set(shift.shift_date, list);
    }
    return map;
  }, [filteredShifts]);

  const creatorName = (id: string) => creators.find((c) => c.id === id)?.display_name ?? 'Unknown';

  const openCreate = (dateIso: string) => {
    setEditTarget(null);
    setModalDate(dateIso);
    setModalOpen(true);
  };

  const openEdit = (shift: Shift) => {
    setEditTarget(shift);
    setModalDate(shift.shift_date);
    setModalOpen(true);
  };

  const handleCreate = async (input: NewShiftInput) => {
    const saved = await insertShift(input);
    if (!saved) return false;
    setShifts((prev) => [...prev, saved].sort((a, b) => a.shift_date.localeCompare(b.shift_date) || a.start_time.localeCompare(b.start_time)));
    return true;
  };

  const handleUpdate = async (id: string, patch: Partial<NewShiftInput>) => {
    const saved = await updateShift(id, patch);
    if (!saved) return false;
    setShifts((prev) =>
      prev
        .map((s) => (s.id === id ? saved : s))
        .sort((a, b) => a.shift_date.localeCompare(b.shift_date) || a.start_time.localeCompare(b.start_time))
    );
    return true;
  };

  const handleDelete = async (id: string) => {
    const ok = await deleteShift(id);
    if (ok) setShifts((prev) => prev.filter((s) => s.id !== id));
  };

  const tableRows = useMemo(
    () =>
      [...filteredShifts]
        .sort((a, b) => b.shift_date.localeCompare(a.shift_date) || a.start_time.localeCompare(b.start_time)),
    [filteredShifts]
  );

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center rounded-2xl border border-white/10 bg-[#0A0A0A]">
        <Loader2 size={20} className="animate-spin text-[#888888]" />
      </div>
    );
  }

  const kpis = [
    { label: 'SCHEDULED SHIFTS THIS WEEK', value: String(weekShifts.length), subtitle: 'Assigned shift blocks' },
    { label: 'TOTAL BOOKED HOURS', value: fmtUsdHours(bookedMinutes), subtitle: 'Across active roster' },
    { label: 'COVERAGE GAPS / UNBOOKED', value: String(coverageGaps), subtitle: 'Open slots flagged' },
  ];

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">Schedule &amp; Calendar</h1>
          <p className="mt-2 text-sm text-[#888888]">Everything happening across the agency, week by week.</p>
        </div>
        <button
          onClick={() => openCreate(isoDate(new Date()))}
          className="flex items-center gap-2 rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          <Plus size={15} />
          Book / Assign Shift
        </button>
      </div>

      {loadError && (
        <div className="mb-6 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-300">
          Could not load the schedule. Please refresh the page.
        </div>
      )}

      <div className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setModelKey('all')}
              className={
                'rounded-full border px-4 py-1.5 text-xs transition-colors ' +
                (modelKey === 'all'
                  ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                  : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
              }
            >
              All Models
            </button>
            {creators.map((creator) => (
              <button
                key={creator.id}
                onClick={() => setModelKey(creator.id)}
                className={
                  'rounded-full border px-4 py-1.5 text-xs transition-colors ' +
                  (modelKey === creator.id
                    ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                    : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                }
              >
                {creator.display_name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setWeekStart((prev) => addDays(prev, -7))}
              className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#111111] px-3 py-2 text-xs text-[#888888] transition-colors hover:border-white/25 hover:text-white"
            >
              <ChevronLeft size={13} />
              Previous Week
            </button>
            <button
              onClick={() => setWeekStart(startOfWeek(new Date()))}
              className="rounded-lg border border-white/10 bg-[#111111] px-3 py-2 text-xs text-[#888888] transition-colors hover:border-white/25 hover:text-white"
            >
              Current Week
            </button>
            <button
              onClick={() => setWeekStart((prev) => addDays(prev, 7))}
              className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#111111] px-3 py-2 text-xs text-[#888888] transition-colors hover:border-white/25 hover:text-white"
            >
              Next Week
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
        <p className="mt-4 text-xs text-[#666666]">Week of {fmtWeekRange(weekStart)}</p>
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
          <h2 className="text-lg font-semibold tracking-tight text-white">WEEKLY SHIFT CALENDAR</h2>
          <p className="mt-1 text-xs text-[#888888]">
            {modelKey === 'all' ? 'All Models' : creatorName(modelKey)} · click an empty slot to book, a shift to edit
          </p>
        </div>

        <div className="grid grid-cols-1 gap-px bg-white/5 sm:grid-cols-4 lg:grid-cols-7">
          {days.map((day, index) => {
            const dayIso = isoDate(day);
            const dayShifts = (shiftsByDate.get(dayIso) ?? []).sort((a, b) =>
              a.start_time.localeCompare(b.start_time)
            );
            const isToday = dayIso === isoDate(new Date());
            return (
              <div
                key={dayIso}
                className={
                  'flex min-h-[220px] flex-col bg-[#0A0A0A] ' +
                  (index >= 5 ? 'sm:col-span-2 lg:col-span-1' : '')
                }
              >
                <button
                  onClick={() => openCreate(dayIso)}
                  className="group flex items-center justify-between border-b border-white/10 px-4 py-3 text-left transition-colors hover:bg-white/[0.03]"
                >
                  <div>
                    <p className={'text-xs font-medium uppercase tracking-wide ' + (isToday ? 'text-[#FF1493]' : 'text-[#888888]')}>
                      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][index]}
                    </p>
                    <p className={'mt-0.5 text-sm font-semibold ' + (isToday ? 'text-[#FF1493]' : 'text-white')}>
                      {day.getDate()}
                    </p>
                  </div>
                  <CalendarPlus size={14} className="text-[#666666] transition-colors group-hover:text-[#FF1493]" />
                </button>

                <div className="flex-1 space-y-2 p-2">
                  {dayShifts.length === 0 ? (
                    <button
                      onClick={() => openCreate(dayIso)}
                      className="flex h-full min-h-[120px] w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/5 text-[#555555] transition-colors hover:border-[#FF1493]/40 hover:text-[#888888]"
                    >
                      <Plus size={14} />
                      <span className="text-[10px] uppercase tracking-wide">Book shift</span>
                    </button>
                  ) : (
                    dayShifts.map((shift) => (
                      <button
                        key={shift.id}
                        onClick={() => openEdit(shift)}
                        className={
                          'w-full rounded-xl border p-3 text-left transition-colors ' + CATEGORY_BLOCK_CLASS[shift.category]
                        }
                      >
                        <p className="truncate text-xs font-semibold text-white">
                          {creatorName(shift.creator_id)}
                        </p>
                        <p className="mt-1 flex items-center gap-1 text-[10px] text-[#888888]">
                          <Clock size={9} />
                          {fmtTime(shift.start_time)} – {fmtTime(shift.end_time)}
                        </p>
                        <p className="mt-1.5 flex items-center gap-1 truncate text-[10px] text-[#888888]">
                          <span className={'h-1.5 w-1.5 shrink-0 rounded-full ' + CATEGORY_DOT_CLASS[shift.category]} />
                          {shift.platform}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-10 rounded-2xl border border-white/10 bg-[#0A0A0A]">
        <div className="border-b border-white/10 px-6 py-4">
          <h2 className="text-lg font-semibold tracking-tight text-white">SHIFT ROSTER &amp; DUTY LOG</h2>
          <p className="mt-1 text-xs text-[#888888]">
            {modelKey === 'all' ? 'All Models' : creatorName(modelKey)} · every scheduled shift on record
          </p>
        </div>

        {tableRows.length === 0 ? (
          <div className="flex min-h-[160px] items-center justify-center">
            <p className="text-sm text-[#666666]">No shifts scheduled yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[10px] uppercase tracking-wide text-[#888888]">
                  <th className="px-6 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Model</th>
                  <th className="px-4 py-3 font-medium">Time Window</th>
                  <th className="px-4 py-3 font-medium">Duration</th>
                  <th className="px-4 py-3 font-medium">Platform / Channel</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map((shift) => (
                  <tr key={shift.id} className="border-b border-white/5 text-[#888888] last:border-0 hover:bg-white/[0.03]">
                    <td className="whitespace-nowrap px-6 py-3.5 text-white">{shift.shift_date}</td>
                    <td className="px-4 py-3.5 text-white">{creatorName(shift.creator_id)}</td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      {fmtTime(shift.start_time)} – {fmtTime(shift.end_time)}
                    </td>
                    <td className="px-4 py-3.5">{fmtDuration(durationMinutes(shift))}</td>
                    <td className="px-4 py-3.5">
                      <span className="flex items-center gap-2">
                        <span className={'h-1.5 w-1.5 rounded-full ' + CATEGORY_DOT_CLASS[shift.category]} />
                        <span className="text-white">{shift.platform}</span>
                        <span className="text-xs">{CATEGORY_TITLE[shift.category]}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={
                          'inline-block rounded-full border px-3 py-1 text-[10px] ' + STATUS_PILL_CLASS[shift.status]
                        }
                      >
                        {shift.status}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        onClick={() => openEdit(shift)}
                        className="rounded-lg border border-white/10 bg-[#111111] px-3 py-1.5 text-xs text-[#888888] transition-colors hover:border-[#FF1493]/50 hover:text-white"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && creators.length > 0 && (
        <ShiftModal
          open
          creators={creators}
          date={modalDate}
          existing={editTarget}
          onClose={() => setModalOpen(false)}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}
