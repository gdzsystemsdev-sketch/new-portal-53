import { useEffect, useState } from 'react';
import {
  X,
  Plus,
  Loader as Loader2,
  CalendarDays,
  Clock,
  Link as LinkIcon,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { supabase, type Creator } from '@/lib/supabase';
import type { StaffMember } from '@/lib/staff';
import {
  MEETING_STATUSES,
  MEETING_TYPES,
  MEETING_TYPE_PILL_CLASS,
  deleteMeeting,
  fmtMeetingDate,
  fmtMeetingTime,
  insertMeeting,
  loadMeetings,
  meetingSortKey,
  updateMeeting,
  type Meeting,
  type MeetingStatus,
  type MeetingType,
  type NewMeetingInput,
} from '@/lib/meetings';

interface MeetingsSlideOverProps {
  open: boolean;
  onClose: () => void;
}

const FIELD_CLASS =
  'w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]/60';

function ScheduleMeetingForm({
  creators,
  staff,
  onSaved,
}: {
  creators: Creator[];
  staff: StaffMember[];
  onSaved: (meeting: Meeting) => void;
}) {
  const [title, setTitle] = useState('');
  const [participant, setParticipant] = useState('');
  const [meetingType, setMeetingType] = useState<MeetingType>('Team Sync');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState('12:00');
  const [link, setLink] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const creator = creators.find((c) => c.id === participant) ?? null;
  const staffMember = staff.find((s) => s.id === participant) ?? null;

  const handleSave = async () => {
    if (saving || !title.trim() || !date) return;
    setSaving(true);
    setError(null);
    const input: NewMeetingInput = {
      title: title.trim(),
      participant_creator_id: creator?.id ?? null,
      participant_staff_id: staffMember?.id ?? null,
      participant_label: creator ? creator.display_name : staffMember ? staffMember.name : 'Agency',
      meeting_type: meetingType,
      meeting_date: date,
      meeting_time: time,
      link: link.trim(),
      notes: notes.trim(),
      status: 'Upcoming',
    };
    const saved = await insertMeeting(input);
    setSaving(false);
    if (saved) {
      onSaved(saved);
      setTitle('');
      setParticipant('');
      setMeetingType('Team Sync');
      setLink('');
      setNotes('');
    } else {
      setError('Could not save the meeting. Please try again.');
    }
  };

  const valid = title.trim() !== '' && date !== '';

  return (
    <div className="rounded-xl border border-white/10 bg-[#111111] p-4">
      <h3 className="flex items-center gap-2 text-sm font-medium text-white">
        <Plus size={14} className="text-[#FF1493]" />
        Schedule Meeting
      </h3>
      <div className="mt-4 space-y-3">
        <div>
          <label className="mb-1.5 block text-xs text-[#888888]">Title</label>
          <input
            className={FIELD_CLASS}
            placeholder="e.g. Weekly growth review"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-[#888888]">Participant</label>
          <select
            className={FIELD_CLASS}
            value={participant}
            onChange={(e) => setParticipant(e.target.value)}
          >
            <option value="" className="bg-[#111111]">Agency (no specific participant)</option>
            {creators.length > 0 && (
              <optgroup label="Creators" className="bg-[#111111]">
                {creators.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#111111]">
                    {c.display_name}
                  </option>
                ))}
              </optgroup>
            )}
            {staff.length > 0 && (
              <optgroup label="Staff" className="bg-[#111111]">
                {staff.map((s) => (
                  <option key={s.id} value={s.id} className="bg-[#111111]">
                    {s.name} (Staff)
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-[#888888]">Meeting Type</label>
          <div className="grid grid-cols-3 gap-2">
            {MEETING_TYPES.map((type) => (
              <button
                key={type}
                onClick={() => setMeetingType(type)}
                className={
                  'rounded-lg border px-2 py-2 text-xs transition-colors ' +
                  (meetingType === type
                    ? 'border-[#FF1493]/60 bg-[#FF1493]/15 text-[#FF1493]'
                    : 'border-white/10 bg-black/40 text-[#888888] hover:border-white/25 hover:text-white')
                }
              >
                {type}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Date</label>
            <input type="date" className={FIELD_CLASS} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#888888]">Time</label>
            <input type="time" className={FIELD_CLASS} value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-[#888888]">Meeting Link</label>
          <input
            className={FIELD_CLASS}
            placeholder="https://meet.example.com/room"
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-[#888888]">Notes</label>
          <textarea
            className={FIELD_CLASS + ' min-h-[60px] resize-y'}
            placeholder="Agenda or anything worth flagging"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </div>
      {error && <p className="mt-3 text-xs text-red-400">{error}</p>}
      <button
        onClick={handleSave}
        disabled={!valid || saving}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#FF1493] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {saving && <Loader2 size={14} className="animate-spin" />}
        {saving ? 'Saving...' : 'Schedule Meeting'}
      </button>
    </div>
  );
}

function MeetingCard({
  meeting,
  participantName,
  onToggleStatus,
  onDelete,
}: {
  meeting: Meeting;
  participantName: string;
  onToggleStatus: (meeting: Meeting) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-[#111111] p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="truncate text-sm font-semibold text-white">{meeting.title}</h4>
          <p className="mt-0.5 text-xs text-[#888888]">{participantName}</p>
        </div>
        <span
          className={
            'inline-block shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] ' +
            (MEETING_TYPE_PILL_CLASS[meeting.meeting_type] ?? MEETING_TYPE_PILL_CLASS['Team Sync'])
          }
        >
          {meeting.meeting_type}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#888888]">
        <span className="flex items-center gap-1.5">
          <CalendarDays size={11} />
          {fmtMeetingDate(meeting.meeting_date)}
        </span>
        <span className="flex items-center gap-1.5">
          <Clock size={11} />
          {fmtMeetingTime(meeting.meeting_time)}
        </span>
      </div>
      {meeting.link && (
        <p className="mt-2 flex items-center gap-1.5 truncate text-[11px]">
          <LinkIcon size={11} className="shrink-0 text-[#FF1493]" />
          <a
            href={meeting.link}
            target="_blank"
            rel="noreferrer"
            className="truncate text-[#FF1493] hover:underline"
          >
            {meeting.link}
          </a>
        </p>
      )}
      {meeting.notes && (
        <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-[#888888]">
          <StickyNote size={11} className="mt-0.5 shrink-0" />
          {meeting.notes}
        </p>
      )}
      <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-3">
        <div className="flex items-center gap-1.5">
          {MEETING_STATUSES.map((status) => {
            const active = meeting.status === status;
            return (
              <button
                key={status}
                onClick={() => onToggleStatus(meeting)}
                className={
                  'rounded-full border px-2.5 py-1 text-[10px] transition-colors ' +
                  (active
                    ? status === 'Upcoming'
                      ? 'border-amber-400/40 bg-amber-400/10 text-amber-300'
                      : 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
                    : 'border-white/10 bg-black/40 text-[#555555] hover:border-white/25 hover:text-white')
                }
              >
                {status}
              </button>
            );
          })}
        </div>
        <button
          onClick={() => onDelete(meeting.id)}
          aria-label={'Delete ' + meeting.title}
          className="rounded-lg p-1.5 text-[#666666] transition-colors hover:bg-white/5 hover:text-red-400"
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
}

export default function MeetingsSlideOver({ open, onClose }: MeetingsSlideOverProps) {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [creators, setCreators] = useState<Creator[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    (async () => {
      const [meetingsRes, creatorsRes, staffRes] = await Promise.all([
        loadMeetings(),
        supabase.from('creators').select('*').order('created_at', { ascending: true }),
        supabase.from('staff').select('*').order('created_at', { ascending: true }),
      ]);
      if (cancelled) return;
      setMeetings(meetingsRes);
      setCreators(creatorsRes.data ?? []);
      setStaff((staffRes.data ?? []) as StaffMember[]);
      setLoadError(false);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  const participantName = (meeting: Meeting) => {
    if (meeting.participant_creator_id) {
      return creators.find((c) => c.id === meeting.participant_creator_id)?.display_name ?? 'Unknown Creator';
    }
    if (meeting.participant_staff_id) {
      return staff.find((s) => s.id === meeting.participant_staff_id)?.name ?? 'Unknown Staff';
    }
    return meeting.participant_label || 'Agency';
  };

  const handleSaved = (meeting: Meeting) => {
    setMeetings((prev) =>
      [...prev, meeting].sort((a, b) => meetingSortKey(a).localeCompare(meetingSortKey(b)))
    );
  };

  const handleToggleStatus = async (meeting: Meeting) => {
    const next: MeetingStatus = meeting.status === 'Upcoming' ? 'Completed' : 'Upcoming';
    const saved = await updateMeeting(meeting.id, { status: next });
    if (saved) setMeetings((prev) => prev.map((m) => (m.id === meeting.id ? saved : m)));
  };

  const handleDelete = async (id: string) => {
    const ok = await deleteMeeting(id);
    if (ok) setMeetings((prev) => prev.filter((m) => m.id !== id));
  };

  const nowKey = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const upcoming = meetings
    .filter((m) => m.status === 'Upcoming')
    .sort((a, b) => meetingSortKey(a).localeCompare(meetingSortKey(b)));
  const completed = meetings
    .filter((m) => m.status === 'Completed')
    .sort((a, b) => meetingSortKey(b).localeCompare(meetingSortKey(a)));

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Meetings"
        className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#0A0A0A] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
          <div>
            <h2 className="text-lg font-semibold text-white">Meetings</h2>
            <p className="mt-1 text-xs text-[#888888]">Upcoming and past agency meetings.</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close meetings"
            className="rounded-lg p-2 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {loadError && (
            <div className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-300">
              Could not load meetings. Please close and reopen this panel.
            </div>
          )}

          <ScheduleMeetingForm creators={creators} staff={staff} onSaved={handleSaved} />

          <section>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-white">Upcoming</h3>
              <span className="text-xs text-[#888888]">{upcoming.length}</span>
            </div>
            {loading ? (
              <div className="mt-3 flex min-h-[80px] items-center justify-center rounded-xl border border-white/10 bg-[#111111]">
                <Loader2 size={16} className="animate-spin text-[#888888]" />
              </div>
            ) : upcoming.length === 0 ? (
              <div className="mt-3 flex min-h-[80px] items-center justify-center rounded-xl border border-white/10 bg-[#111111]">
                <p className="text-xs text-[#666666]">No meetings scheduled yet</p>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {upcoming.map((meeting) => (
                  <MeetingCard
                    key={meeting.id}
                    meeting={meeting}
                    participantName={participantName(meeting)}
                    onToggleStatus={handleToggleStatus}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-white">Completed</h3>
              <span className="text-xs text-[#888888]">{completed.length}</span>
            </div>
            {completed.length === 0 ? (
              <div className="mt-3 flex min-h-[60px] items-center justify-center rounded-xl border border-white/10 bg-[#111111]">
                <p className="text-xs text-[#666666]">No completed meetings yet</p>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {completed.map((meeting) => (
                  <MeetingCard
                    key={meeting.id}
                    meeting={meeting}
                    participantName={participantName(meeting)}
                    onToggleStatus={handleToggleStatus}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            )}
          </section>

          {meetings.length > 0 && (
            <p className="pb-2 text-[10px] text-[#666666]">
              {nowKey.slice(0, 10)} · {meetings.length} meeting{meetings.length === 1 ? '' : 's'} on record
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}
