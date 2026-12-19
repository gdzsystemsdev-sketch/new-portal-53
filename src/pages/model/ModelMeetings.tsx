import { useEffect, useState } from 'react';
import {
  CalendarCheck,
  CalendarPlus,
  CalendarRange,
  Check,
  Clock,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useModelPortal } from '@/components/ModelPortalProvider';
import { SANDBOX_CREATOR_ID } from '@/lib/creatorStore';
import {
  MEETING_PLATFORMS,
  MEETING_TYPES,
  addMeeting,
  deleteMeeting,
  fmtMeetingDate,
  fmtMeetingTime,
  loadMeetings,
  updateMeeting,
  type MeetingPlatform,
  type MeetingType,
  type ModelMeeting,
} from '@/lib/modelMeetings';

type Tab = 'upcoming' | 'past';

interface SheetState {
  open: boolean;
  editing: ModelMeeting | null;
}

const INPUT_CLASS =
  'min-h-[52px] w-full rounded-xl border border-white/10 bg-[#111111] px-4 text-base text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]';

export default function ModelMeetings() {
  const { creatorId } = useModelPortal();
  const activeCreatorId = creatorId ?? SANDBOX_CREATOR_ID;
  const [meetings, setMeetings] = useState<ModelMeeting[]>([]);
  const [tab, setTab] = useState<Tab>('upcoming');
  const [sheet, setSheet] = useState<SheetState>({ open: false, editing: null });
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    setMeetings(loadMeetings(activeCreatorId));
  }, [activeCreatorId]);

  const refresh = (next: ModelMeeting[] | null) => {
    if (next) {
      setMeetings(next);
      setStorageError(false);
    } else {
      setStorageError(true);
    }
  };

  const upcoming = meetings.filter((m) => m.status === 'Upcoming');
  const past = meetings.filter((m) => m.status !== 'Upcoming');
  const visible = tab === 'upcoming' ? upcoming : past;

  return (
    <div className="w-full space-y-6">
      {storageError && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
          Your device storage is full — your meeting may not have saved. Free up space and try again.
        </div>
      )}

      <section className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FF1493] text-black">
            <CalendarRange size={23} />
          </span>
          <div className="min-w-0">
            <h1 className="text-[25px] font-bold leading-tight text-white">
              Agency Meetings &amp; Check-Ins
            </h1>
            <p className="mt-2 text-base leading-relaxed text-[#888888]">
              Schedule coaching sessions, strategy calls, and check-ins with your team.
            </p>
          </div>
        </div>
        <button
          onClick={() => setSheet({ open: true, editing: null })}
          className="mt-6 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl bg-[#FF1493] px-6 text-base font-semibold text-white transition-opacity hover:opacity-90"
        >
          <CalendarPlus size={19} />
          Schedule a Meeting
        </button>
      </section>

      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-[#0A0A0A] p-1.5">
        {(
          [
            { key: 'upcoming' as Tab, label: 'Upcoming Meetings', count: upcoming.length },
            { key: 'past' as Tab, label: 'Past / Completed', count: past.length },
          ]
        ).map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={
              'flex min-h-[48px] items-center justify-center rounded-xl px-3 text-sm font-semibold transition-colors ' +
              (tab === t.key ? 'bg-[#FF1493] text-white' : 'text-[#888888] hover:text-white')
            }
          >
            {t.label}
            {t.count > 0 && (
              <span className="ml-2 rounded-full bg-black/30 px-2 py-0.5 text-xs">{t.count}</span>
            )}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-[#0A0A0A] p-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/5 text-[#666666]">
            <CalendarCheck size={22} />
          </span>
          <p className="max-w-sm text-base leading-relaxed text-[#888888]">
            {tab === 'upcoming'
              ? 'No meetings scheduled yet — tap + Schedule a Meeting to book a session'
              : 'No past or completed meetings yet — completed and cancelled sessions will appear here'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((meeting) => (
            <MeetingCard
              key={meeting.id}
              meeting={meeting}
              onReschedule={() => setSheet({ open: true, editing: meeting })}
              onComplete={() =>
                refresh(
                  updateMeeting(activeCreatorId, meeting.id, {
                    status: meeting.status === 'Completed' ? 'Upcoming' : 'Completed',
                  })
                )
              }
              onCancel={() => refresh(updateMeeting(activeCreatorId, meeting.id, { status: 'Cancelled' }))}
              onDelete={() => refresh(deleteMeeting(activeCreatorId, meeting.id))}
            />
          ))}
        </div>
      )}

      {sheet.open && (
        <ScheduleSheet
          editing={sheet.editing}
          onClose={() => setSheet({ open: false, editing: null })}
          onSubmit={(input) => {
            if (sheet.editing) {
              refresh(updateMeeting(activeCreatorId, sheet.editing.id, input));
            } else {
              refresh(addMeeting(activeCreatorId, input));
            }
            if (!storageError) setSheet({ open: false, editing: null });
          }}
        />
      )}
    </div>
  );
}

function MeetingCard({
  meeting,
  onReschedule,
  onComplete,
  onCancel,
  onDelete,
}: {
  meeting: ModelMeeting;
  onReschedule: () => void;
  onComplete: () => void;
  onCancel: () => void;
  onDelete: () => void;
}) {
  const cancelled = meeting.status === 'Cancelled';
  const completed = meeting.status === 'Completed';
  return (
    <article
      className={
        'rounded-2xl border border-white/10 bg-[#0A0A0A] p-5 ' + (cancelled ? 'opacity-55' : '')
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-[#FF1493]/15 px-3 py-1 text-xs font-bold text-[#FF1493]">
          {meeting.type}
        </span>
        <span className="flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1 text-xs font-semibold text-[#cccccc]">
          <Video size={12} /> {meeting.platform}
        </span>
        {(completed || cancelled) && (
          <span
            className={
              'ml-auto rounded-full px-3 py-1 text-xs font-bold ' +
              (completed ? 'bg-emerald-500/15 text-emerald-400' : 'bg-white/5 text-[#888888]')
            }
          >
            {meeting.status}
          </span>
        )}
      </div>
      <div className="mt-3 flex items-center gap-2 text-base font-semibold text-white">
        <Clock size={16} className="shrink-0 text-[#888888]" />
        {fmtMeetingDate(meeting.date)} · {fmtMeetingTime(meeting.time)}
      </div>
      {meeting.topic && (
        <p className="mt-2 text-base leading-relaxed text-[#888888]">{meeting.topic}</p>
      )}
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button
          onClick={onReschedule}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#111111] px-4 text-sm font-semibold text-white transition-colors hover:border-[#FF1493]/60 hover:text-[#FF1493]"
        >
          <CalendarPlus size={16} /> Reschedule
        </button>
        <button
          onClick={onComplete}
          className={
            'flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors ' +
            (completed
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
              : 'border-white/10 bg-[#111111] text-white hover:border-emerald-500/40 hover:text-emerald-400')
          }
        >
          <Check size={16} /> {completed ? 'Reopen' : 'Mark Completed'}
        </button>
        {cancelled ? (
          <button
            onClick={onDelete}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#111111] px-4 text-sm font-semibold text-white transition-colors hover:border-red-500/40 hover:text-red-400"
          >
            <Trash2 size={16} /> Delete
          </button>
        ) : (
          <button
            onClick={onCancel}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#111111] px-4 text-sm font-semibold text-white transition-colors hover:border-red-500/40 hover:text-red-400"
          >
            <X size={16} /> Cancel
          </button>
        )}
      </div>
    </article>
  );
}

function ScheduleSheet({
  editing,
  onClose,
  onSubmit,
}: {
  editing: ModelMeeting | null;
  onClose: () => void;
  onSubmit: (input: {
    type: MeetingType;
    platform: MeetingPlatform;
    date: string;
    time: string;
    topic: string;
  }) => void;
}) {
  const [type, setType] = useState<MeetingType>(editing?.type ?? MEETING_TYPES[0]);
  const [platform, setPlatform] = useState<MeetingPlatform>(editing?.platform ?? MEETING_PLATFORMS[0]);
  const [date, setDate] = useState(editing?.date ?? '');
  const [time, setTime] = useState(editing?.time ?? '');
  const [topic, setTopic] = useState(editing?.topic ?? '');

  const canSubmit = Boolean(type && platform && date && time);

  const pill = (active: boolean) =>
    'flex min-h-[48px] items-center justify-center rounded-xl border px-4 text-sm font-semibold transition-colors ' +
    (active
      ? 'border-[#FF1493] bg-[#FF1493]/15 text-[#FF1493]'
      : 'border-white/10 bg-[#111111] text-[#cccccc] hover:border-white/25');

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div className="relative max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-white/10 bg-[#0A0A0A] p-6 sm:max-w-lg sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <h2 className="text-[22px] font-bold text-white">
            {editing ? 'Reschedule Meeting' : 'Schedule a Meeting'}
          </h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-2.5 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        <div className="mt-6 space-y-5">
          <div>
            <p className="mb-2.5 text-base font-semibold text-white">Meeting Type</p>
            <div className="flex flex-wrap gap-2">
              {MEETING_TYPES.map((t) => (
                <button key={t} onClick={() => setType(t)} className={pill(type === t)}>
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2.5 text-base font-semibold text-white">Preferred Platform</p>
            <div className="flex flex-wrap gap-2">
              {MEETING_PLATFORMS.map((p) => (
                <button key={p} onClick={() => setPlatform(p)} className={pill(platform === p)}>
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-white">Date</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={INPUT_CLASS + ' [color-scheme:dark]'}
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-white">Time</span>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className={INPUT_CLASS + ' [color-scheme:dark]'}
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-2 block text-base font-semibold text-white">
              Topic / Questions <span className="font-normal text-[#666666]">(optional)</span>
            </span>
            <textarea
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              rows={3}
              placeholder="e.g. Review my tip menu before the weekend rush"
              className={INPUT_CLASS + ' min-h-[104px] resize-none py-3'}
            />
          </label>

          <button
            onClick={() => canSubmit && onSubmit({ type, platform, date, time, topic })}
            disabled={!canSubmit}
            className="flex min-h-[56px] w-full items-center justify-center rounded-xl bg-[#FF1493] px-6 text-base font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Confirm Meeting
          </button>
        </div>
      </div>
    </div>
  );
}
