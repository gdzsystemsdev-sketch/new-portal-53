import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  CalendarDays,
  CircleCheck as CheckCircle2,
  ChevronDown,
  Circle,
  CloudUpload,
  FileText,
  Loader as Loader2,
  PartyPopper,
  Trash2,
  X,
} from 'lucide-react';
import {
  ONBOARDING_BOOKING_NOTE,
  ONBOARDING_VAULT_PLATFORM,
  PATH_META,
  MAX_SETUP_FILE_BYTES,
  STARTER_PHOTO_TARGET,
  STARTER_VIDEO_TARGET,
  STREAMING_PLATFORM_OPTIONS,
  SUBSCRIPTION_PLATFORM_OPTIONS,
  OTHER_PLATFORM,
  blankSandboxState,
  checklistSteps,
  filePreviewSrc,
  fmtFileSize,
  fmtSetupDay,
  fmtSetupTime,
  loadModelOnboarding,
  readSetupFile,
  rollingWeekDates,
  saveModelOnboarding,
  stepStatus,
  submitOnboarding,
  SETUP_PATHS,
  type BookedDay,
  type ModelOnboardingState,
  type SetupPath,
  type UploadedFile,
} from '@/lib/modelOnboarding';
import { SANDBOX_CREATOR_ID } from '@/lib/creatorStore';
import { platformRosterForModel } from '@/lib/platformStore';
import { readTable, writeTable } from '@/lib/snapshotStore';
import {
  loadBookings,
  newId,
  saveBookings,
  sortBookings,
  weekdayFromDate,
  type StreamBooking,
} from '@/lib/modelStreaming';
import { safeObj, safeTrim } from '@/lib/strings';
import BookingSheet from '@/pages/model/streaming/BookingSheet';
import { useModelPortal } from '@/components/ModelPortalProvider';

const ACCENT = '#FF1493';

const COUNTRIES = [
  'United States', 'United Kingdom', 'Canada', 'Australia', 'Germany', 'France', 'Spain',
  'Italy', 'Netherlands', 'Sweden', 'Norway', 'Denmark', 'Switzerland', 'Austria', 'Belgium',
  'Ireland', 'Poland', 'Portugal', 'Czech Republic', 'Romania', 'Mexico', 'Brazil',
  'Argentina', 'Colombia', 'Chile', 'Japan', 'South Korea', 'Thailand', 'Philippines',
  'Other / Prefer not to say',
];

const FIELD_CLASS =
  'min-h-[52px] w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3.5 text-base text-white placeholder:text-[#555555] outline-none transition-colors focus:border-[#FF1493]/60';

function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return <p className="mt-3 text-sm text-red-400">{message}</p>;
}

/* ---------- Step 1 card: path selector ---------- */

function PathCard({
  path,
  active,
  onPick,
}: {
  path: SetupPath;
  active: boolean;
  onPick: (path: SetupPath) => void;
}) {
  const meta = PATH_META[path];
  return (
    <button
      onClick={() => onPick(path)}
      className={
        'flex w-full items-center gap-4 rounded-2xl border p-5 text-left transition-colors min-h-[56px] ' +
        (active
          ? 'border-[#FF1493] bg-[#FF1493]/10'
          : 'border-white/10 bg-[#0A0A0A] hover:border-white/25')
      }
    >
      <span
        className={
          'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors ' +
          (active ? 'border-[#FF1493] bg-[#FF1493] text-white' : 'border-white/20 text-transparent')
        }
      >
        <CheckCircle2 size={16} />
      </span>
      <span className="min-w-0">
        <span className="block text-base font-semibold text-white">{meta.title}</span>
        <span className="mt-1 block text-sm leading-snug text-[#888888]">{meta.description}</span>
      </span>
    </button>
  );
}

/* ---------- Platform multi-select (Step 1, conditional) ---------- */

function PlatformMultiSelect({
  title,
  options,
  selected,
  otherValue,
  handles,
  onToggle,
  onOtherChange,
  onHandleChange,
}: {
  title: string;
  options: string[];
  selected: string[];
  otherValue: string;
  handles: Record<string, string>;
  onToggle: (platform: string) => void;
  onOtherChange: (value: string) => void;
  onHandleChange: (platform: string, value: string) => void;
}) {
  const hasOther = selected.includes(OTHER_PLATFORM);
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-5">
      <p className="text-sm font-semibold uppercase tracking-wide" style={{ color: ACCENT }}>
        {title}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {[...options, OTHER_PLATFORM].map((platform) => {
          const active = selected.includes(platform);
          return (
            <button
              key={platform}
              onClick={() => onToggle(platform)}
              className={
                'min-h-[44px] rounded-full border px-4 text-sm font-medium transition-colors ' +
                (active
                  ? 'border-[#FF1493] bg-[#FF1493]/15 text-[#FF1493]'
                  : 'border-white/15 bg-black/40 text-[#888888] hover:text-white')
              }
            >
              {platform}
            </button>
          );
        })}
      </div>
      {hasOther && (
        <input
          className={FIELD_CLASS + ' mt-3'}
          placeholder={'Other ' + title.toLowerCase() + ' (comma separate several)'}
          value={otherValue}
          onChange={(event) => onOtherChange(event.target.value)}
        />
      )}
      {selected
        .filter((platform) => platform !== OTHER_PLATFORM)
        .map((platform) => (
          <div key={platform} className="mt-3">
            <label className="mb-1.5 block text-xs text-[#888888]">
              Existing {platform} username / handle (optional)
            </label>
            <input
              className={FIELD_CLASS}
              placeholder={'@your_' + platform.toLowerCase().replace(/[^a-z0-9]+/g, '_')}
              value={safeTrim(handles[platform])}
              onChange={(event) => onHandleChange(platform, event.target.value)}
            />
          </div>
        ))}
    </div>
  );
}

/* ---------- Upload zones ---------- */

function SingleUploadSlot({
  label,
  hint,
  accept,
  file,
  busy,
  onPick,
  onClear,
}: {
  label: string;
  hint: string;
  accept: string;
  file: UploadedFile | null;
  busy: boolean;
  onPick: (files: FileList | null) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const preview = filePreviewSrc(file);

  return (
    <div>
      <label className="mb-2 block text-base font-semibold text-[#888888]">{label}</label>
      {file ? (
        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#111111] p-3">
          {preview && file.type.startsWith('image') ? (
            <img src={preview} alt={file.name} className="h-12 w-12 shrink-0 rounded-lg object-cover" />
          ) : (
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-black/50">
              <FileText size={18} style={{ color: ACCENT }} />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm text-white">{file.name}</span>
            <span className="block text-xs text-[#666666]">{fmtFileSize(file.size)}</span>
          </span>
          <CheckCircle2 size={18} className="shrink-0 text-emerald-400" />
          <button
            onClick={onClear}
            aria-label={'Remove ' + label}
            className="shrink-0 rounded-lg p-2 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
          >
            <Trash2 size={15} />
          </button>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') inputRef.current?.click();
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            onPick(event.dataTransfer.files);
          }}
          className={
            'flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-6 text-center transition-colors ' +
            (dragging ? 'border-[#FF1493] bg-[#FF1493]/10' : 'border-white/15 bg-black/40 hover:border-white/30')
          }
        >
          {busy ? (
            <Loader2 size={22} className="animate-spin" style={{ color: ACCENT }} />
          ) : (
            <CloudUpload size={22} style={{ color: ACCENT }} />
          )}
          <p className="text-sm font-medium text-white">{label}</p>
          <p className="text-xs text-[#888888]">{hint}</p>
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(event) => {
          onPick(event.target.files);
          event.target.value = '';
        }}
      />
    </div>
  );
}

function MultiUploadZone({
  label,
  hint,
  accept,
  busy,
  onPick,
}: {
  label: string;
  hint: string;
  accept: string;
  busy: boolean;
  onPick: (files: FileList | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') inputRef.current?.click();
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        onPick(event.dataTransfer.files);
      }}
      className={
        'flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-6 text-center transition-colors ' +
        (dragging ? 'border-[#FF1493] bg-[#FF1493]/10' : 'border-white/15 bg-black/40 hover:border-white/30')
      }
    >
      {busy ? (
        <Loader2 size={22} className="animate-spin" style={{ color: ACCENT }} />
      ) : (
        <CloudUpload size={22} style={{ color: ACCENT }} />
      )}
      <p className="text-sm font-medium text-white">{label}</p>
      <p className="text-xs text-[#888888]">{hint}</p>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple
        className="hidden"
        onChange={(event) => {
          onPick(event.target.files);
          event.target.value = '';
        }}
      />
    </div>
  );
}

/* ---------- Step modal shell ---------- */

function StepModal({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-white/10 bg-[#0A0A0A] p-6 pb-10 shadow-2xl sm:max-w-md sm:rounded-3xl sm:pb-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold text-white">{title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#888888]">{subtitle}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="shrink-0 rounded-xl p-2.5 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

/* ---------- Tag input (geo regions) ---------- */

function TagInput({
  placeholder,
  tags,
  onAdd,
  onRemove,
}: {
  placeholder: string;
  tags: string[];
  onAdd: (value: string) => void;
  onRemove: (tag: string) => void;
}) {
  const [value, setValue] = useState('');
  const submit = () => {
    onAdd(value);
    setValue('');
  };
  return (
    <div>
      <div className="flex gap-2">
        <input
          className={FIELD_CLASS}
          placeholder={placeholder}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              submit();
            }
          }}
        />
        <button
          onClick={submit}
          className="min-h-[52px] shrink-0 rounded-xl border border-[#FF1493]/40 bg-[#FF1493]/10 px-5 text-sm font-semibold transition-colors hover:bg-[#FF1493]/20"
          style={{ color: ACCENT }}
        >
          Add
        </button>
      </div>
      {tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span
              key={tag}
              className="flex items-center gap-1.5 rounded-full border border-[#FF1493]/40 bg-[#FF1493]/10 px-3 py-1.5 text-sm font-semibold text-[#FF1493]"
            >
              {tag}
              <button onClick={() => onRemove(tag)} aria-label={'Remove ' + tag}>
                <X size={14} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- 7-day rolling calendar ---------- */

function RollingCalendar({
  startDate,
  bookedDays,
  bookingPlatforms,
  onPickDate,
  onBook,
  onRemoveDay,
}: {
  startDate: string;
  bookedDays: BookedDay[];
  bookingPlatforms: string[];
  onPickDate: (date: string) => void;
  onBook: (booking: {
    date: string;
    start: string;
    end: string;
    platforms: string[];
    note: string;
    previousDate?: string;
  }) => void;
  onRemoveDay: (date: string) => void;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetFocusDate, setSheetFocusDate] = useState('');
  const [sheetExisting, setSheetExisting] = useState<StreamBooking | null>(null);
  const bookedByDate = useMemo(() => {
    const map: Record<string, BookedDay> = {};
    for (const day of bookedDays) map[day.date] = day;
    return map;
  }, [bookedDays]);

  const nextUnbooked = useMemo(
    () => rollingWeekDates(startDate).find((date) => !bookedByDate[date]) ?? '',
    [startDate, bookedByDate]
  );

  const [focusDate, setFocusDate] = useState(() => nextUnbooked || startDate);
  useEffect(() => {
    if (nextUnbooked) setFocusDate(nextUnbooked);
  }, [nextUnbooked]);

  const openBookingSheet = (date: string, existing: StreamBooking | null = null) => {
    setSheetFocusDate(date);
    setSheetExisting(existing);
    setSheetOpen(true);
  };

  const week = rollingWeekDates(startDate);
  const todayIso = (() => {
    const now = new Date();
    return (
      now.getFullYear() +
      '-' +
      String(now.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(now.getDate()).padStart(2, '0')
    );
  })();

  return (
    <div className="space-y-4">
      {!startDate && (
        <p className="text-sm leading-relaxed text-[#888888]">
          Pick your first streaming date below — your week rolls from that day across the next 7
          days, whichever weekday you start on.
        </p>
      )}
      <div>
        <label className="mb-2 block text-base font-semibold text-[#888888]">
          First streaming date {startDate ? '(start of your 7-day week)' : ''}
        </label>
        <input
          type="date"
          className={FIELD_CLASS}
          min={todayIso}
          value={startDate}
          onChange={(event) => onPickDate(event.target.value)}
        />
      </div>
      {week.length > 0 && (
        <div>
          <p className="mb-2 text-sm text-[#888888]">
            Your rolling week: {fmtSetupDay(week[0])} → {fmtSetupDay(week[6])}
          </p>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {week.map((date) => {
              const booked = Boolean(bookedByDate[date]);
              const isFocus = date === focusDate;
              return (
                <button
                  key={date}
                  onClick={() => setFocusDate(date)}
                  className={
                    'flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center transition-colors ' +
                    (booked
                      ? 'border-emerald-400/50 bg-emerald-400/10'
                      : isFocus
                        ? 'border-[#FF1493] bg-[#FF1493]/10'
                        : 'border-white/10 bg-black/40 hover:border-white/25')
                  }
                >
                  <span className="text-[10px] uppercase tracking-wide text-[#888888]">
                    {fmtSetupDay(date).split(',')[0]}
                  </span>
                  <span className="text-xs font-semibold text-white">{date.slice(8)}/{date.slice(5, 7)}</span>
                  {booked && (
                    <span className="rounded-full bg-emerald-400/20 px-1.5 text-[9px] font-bold uppercase text-emerald-300">
                      Booked
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {focusDate && !bookedByDate[focusDate] && (
        <div className="rounded-2xl border border-white/10 bg-[#111111] p-4">
          <p className="text-sm font-semibold text-white">Book {fmtSetupDay(focusDate)}</p>
          <p className="mt-2 text-sm leading-relaxed text-[#888888]">
            Tap the button below, pick your platforms and times in the booking pop-up, then confirm.
          </p>
          <button
            onClick={() => openBookingSheet(focusDate)}
            className="mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl px-6 text-base font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: ACCENT }}
          >
            <CalendarDays size={17} />
            Book This Day
          </button>
        </div>
      )}
      {bookedDays.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide" style={{ color: ACCENT }}>
            Your booked days ({bookedDays.length} of 7)
          </p>
          {bookedDays
            .slice()
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((day) => (
              <div
                key={day.date}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#111111] px-4 py-3"
              >
                <p className="text-sm text-white">
                  <span className="mr-2 inline-block rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">Booked</span>
                  {fmtSetupDay(day.date)} · {fmtSetupTime(day.start)} – {fmtSetupTime(day.end)}
                </p>
                <span className="flex shrink-0 gap-1">
                  <button
                    onClick={() =>
                      openBookingSheet(day.date, {
                        id: 'onboarding-' + day.date,
                        platforms: bookingPlatforms,
                        weekday: weekdayFromDate(day.date),
                        date: day.date,
                        start: day.start,
                        end: day.end,
                        note: '',
                        status: 'Confirmed',
                        origin: 'onboarding',
                        request: null,
                        shift_id: '',
                        created_at: '',
                        updated_at: '',
                      })
                    }
                    className="rounded-lg p-2 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
                    aria-label="Edit booking"
                  >
                    <CalendarDays size={15} />
                  </button>
                  <button
                    onClick={() => onRemoveDay(day.date)}
                    className="rounded-lg p-2 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
                    aria-label="Remove booking"
                  >
                    <Trash2 size={15} />
                  </button>
                </span>
              </div>
            ))}
        </div>
      )}
      {sheetOpen && (
        <BookingSheet
          platforms={bookingPlatforms}
          existing={sheetExisting}
          initialDate={sheetExisting ? undefined : sheetFocusDate}
          onClose={() => {
            setSheetOpen(false);
            setSheetExisting(null);
          }}
          onConfirm={(draft) => {
            setSheetOpen(false);
            setSheetExisting(null);
            onBook({
              date: draft.date,
              start: draft.start,
              end: draft.end,
              platforms: draft.platforms,
              note: draft.note,
              previousDate: sheetExisting?.date,
            });
          }}
        />
      )}
    </div>
  );
}

/* ---------- The page ---------- */

export default function ModelOnboarding() {
  const { creatorId } = useModelPortal();
  // No creator selected falls back to the built-in sandbox model so the page
  // is always usable; sandbox state is kept in memory, never persisted.
  const effectiveCreatorId = creatorId ?? SANDBOX_CREATOR_ID;

  const [state, setState] = useState<ModelOnboardingState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [openStep, setOpenStep] = useState<string | null>(null);
  const [savingStep, setSavingStep] = useState(false);
  const [readingFiles, setReadingFiles] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedFlash, setSubmittedFlash] = useState(false);

  // Per-step local drafts
  const [streamPlatforms, setStreamPlatforms] = useState<string[]>([]);
  const [streamOther, setStreamOther] = useState('');
  const [streamHandles, setStreamHandles] = useState<Record<string, string>>({});
  const [subPlatforms, setSubPlatforms] = useState<string[]>([]);
  const [subOther, setSubOther] = useState('');
  const [stageName, setStageName] = useState('');
  const [handle, setHandle] = useState('');
  const [country, setCountry] = useState('');
  const [geoRegions, setGeoRegions] = useState<string[]>([]);
  const [idFront, setIdFront] = useState<UploadedFile | null>(null);
  const [idBack, setIdBack] = useState<UploadedFile | null>(null);
  const [selfie, setSelfie] = useState<UploadedFile | null>(null);
  const [photos, setPhotos] = useState<UploadedFile[]>([]);
  const [videos, setVideos] = useState<UploadedFile[]>([]);
  const [scheduleStartDate, setScheduleStartDate] = useState('');
  const [bookedDays, setBookedDays] = useState<BookedDay[]>([]);
  const [scheduleBookingOpen, setScheduleBookingOpen] = useState(false);
  const [scheduleBookingKey, setScheduleBookingKey] = useState(0);
  const nextScheduleDate = useMemo(() => {
    if (!scheduleStartDate) return '';
    const booked = new Set(bookedDays.map((day) => day.date));
    return rollingWeekDates(scheduleStartDate).find((date) => !booked.has(date)) ?? '';
  }, [bookedDays, scheduleStartDate]);
  const bookingPlatforms = useMemo(() => {
    const selected = [
      ...streamPlatforms.filter((platform) => platform !== OTHER_PLATFORM),
      ...safeTrim(streamOther)
        .split(',')
        .map((platform) => safeTrim(platform))
        .filter(Boolean),
    ];
    return selected.length > 0
      ? Array.from(new Set(selected))
      : platformRosterForModel(effectiveCreatorId, 'streaming');
  }, [effectiveCreatorId, streamOther, streamPlatforms]);

  const load = useCallback(() => {
    setLoading(true);
    const saved = loadModelOnboarding(effectiveCreatorId);
    setState(saved ?? blankSandboxState());
    setLoading(false);
  }, [effectiveCreatorId]);

  useEffect(() => {
    load();
  }, [load]);

  const hydrateDrafts = (source: ModelOnboardingState | null) => {
    setStreamPlatforms(source?.streaming_platforms ?? []);
    setStreamOther(source?.streaming_other ?? '');
    setStreamHandles(source?.streaming_handles ?? {});
    setSubPlatforms(source?.subscription_platforms ?? []);
    setSubOther(source?.subscription_other ?? '');
    setStageName(source?.stage_name ?? '');
    setHandle(source?.handle ?? '');
    setCountry(source?.country ?? '');
    setGeoRegions(source?.geo_regions ?? []);
    setIdFront(source?.id_document_front ?? null);
    setIdBack(source?.id_document_back ?? null);
    setSelfie(source?.verification_selfie ?? null);
    setPhotos(source?.photos ?? []);
    setVideos(source?.videos ?? []);
    setScheduleStartDate(source?.schedule_start_date ?? '');
    setBookedDays(source?.booked_days ?? []);
  };

  const commit = async (patch: Partial<ModelOnboardingState>, closeAfter: boolean): Promise<boolean> => {
    setSavingStep(true);
    setSaveError(null);
    const saved = saveModelOnboarding(effectiveCreatorId, patch);
    setSavingStep(false);
    if (!saved) {
      setSaveError('Could not save. Please try again.');
      return false;
    }
    setState(saved);
    if (closeAfter) setOpenStep(null);
    return true;
  };

  const acceptFiles = async (
    incoming: FileList | null,
    onDone: (files: UploadedFile[]) => void
  ) => {
    if (!incoming || incoming.length === 0) return;
    setSaveError(null);
    setReadingFiles(true);
    const picked: UploadedFile[] = [];
    for (const file of Array.from(incoming)) {
      if (file.size > MAX_SETUP_FILE_BYTES) {
        setSaveError(file.name + ' is larger than 25 MB. Please pick a smaller file.');
        continue;
      }
      try {
        picked.push(await readSetupFile(file));
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : 'Could not read ' + file.name + '.');
      }
    }
    setReadingFiles(false);
    if (picked.length > 0) onDone(picked);
  };

  // Confirms a booking from the shared Book-a-Stream pop-up: updates the
  // onboarding checklist and syncs straight into the shared streams store
  // (plus the admin Schedule) so both portals see it immediately.
  const handleScheduleBook = (booking: {
    date: string;
    start: string;
    end: string;
    platforms: string[];
    note: string;
    previousDate?: string;
  }): boolean => {
    if (!booking.date || booking.end <= booking.start) {
      setSaveError('End time must be after the start time.');
      return false;
    }
    const nextStartDate = scheduleStartDate || booking.date;
    const nextDays = [
      ...bookedDays.filter(
        (day) => day.date !== booking.date && day.date !== booking.previousDate
      ),
      { date: booking.date, start: booking.start, end: booking.end },
    ].sort((a, b) => a.date.localeCompare(b.date));
    const saved = saveModelOnboarding(effectiveCreatorId, {
      schedule_start_date: nextStartDate,
      booked_days: nextDays,
    });
    if (!saved) {
      setSaveError('Could not save the booking. Please try again.');
      return false;
    }
    setState(saved);
    setBookedDays(saved.booked_days);
    setScheduleStartDate(saved.schedule_start_date);

    if (effectiveCreatorId === SANDBOX_CREATOR_ID) return true;

    const now = new Date().toISOString();
    const platformList = booking.platforms.map((entry) => safeTrim(entry)).filter(Boolean);
    const remaining = (loadBookings(effectiveCreatorId) ?? []).filter(
      (entry) =>
        safeTrim(entry.note) !== ONBOARDING_BOOKING_NOTE ||
        (safeTrim(entry.date) !== booking.date && safeTrim(entry.date) !== booking.previousDate)
    );
    const shared: StreamBooking = {
      id: newId(),
      platforms: platformList,
      weekday: weekdayFromDate(booking.date),
      date: booking.date,
      start: booking.start,
      end: booking.end,
      note: safeTrim(booking.note) || ONBOARDING_BOOKING_NOTE,
      status: 'Confirmed',
      origin: 'onboarding',
      request: null,
      shift_id: '',
      created_at: now,
      updated_at: now,
    };
    const sorted = sortBookings([...remaining, shared]);
    if (!saveBookings(effectiveCreatorId, sorted)) {
      setSaveError('Could not save the booking. Please try again.');
      return false;
    }

    // Mirror into the admin Schedule so it is visible before full submission.
    const shifts = readTable<Record<string, unknown>>('schedule_shifts').filter(
      (shift) => {
        const row = safeObj(shift);
        const shiftDate = safeTrim(row.shift_date);
        return !(
          safeTrim(row.creator_id) === effectiveCreatorId &&
          (shiftDate === booking.date || shiftDate === booking.previousDate) &&
          safeTrim(row.notes) === ONBOARDING_BOOKING_NOTE
        );
      }
    );
    shifts.push({
      id: newId(),
      creator_id: effectiveCreatorId,
      shift_date: booking.date,
      start_time: booking.start,
      end_time: booking.end,
      category: 'streaming',
      platform: ONBOARDING_VAULT_PLATFORM,
      notes: safeTrim(booking.note) || ONBOARDING_BOOKING_NOTE,
      status: 'Scheduled',
      created_at: now,
      updated_at: now,
    });
    writeTable('schedule_shifts', shifts);
    return true;
  };

  const steps = useMemo(() => checklistSteps(), []);
  const statuses = useMemo(
    () => steps.map((step) => stepStatus(step.key, state)),
    [steps, state]
  );
  const doneCount = statuses.filter((status) => status.done).length;
  const allDone = doneCount === steps.length;
  const pct = allDone ? 100 : Math.round((doneCount / steps.length) * 100);
  const isSubmitted = state?.submitted === true;

  /* ---------- Loading ---------- */

  if (loading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center rounded-3xl border border-white/10 bg-[#0A0A0A]">
        <Loader2 size={22} className="animate-spin text-[#888888]" />
      </div>
    );
  }

  if (!state) {
    return (
      <div className="flex min-h-[420px] flex-col items-center justify-center gap-3 rounded-3xl border border-white/10 bg-[#0A0A0A] p-10 text-center">
        <p className="text-base text-[#888888]">Could not load your setup. Please refresh the page.</p>
      </div>
    );
  }

  const stepSubtitle = (key: string): string => {
    switch (key) {
      case 'identity':
        return 'This is how fans will find you. You can change it later, but picking one you love makes everything easier.';
      case 'geo':
        return 'Tell us where you are based, and add any regions, states, or cities you want hidden from your streams.';
      case 'id_selfie':
        return 'Upload a clear photo of your government ID (front and back) and a quick selfie so we can verify who you are.';
      case 'photos':
        return 'Upload 15 of your best starter photos. They sync straight into your Vault. Phone photos are perfect — just make sure the lighting is good.';
      case 'videos':
        return 'Upload 15 short, safe-for-work clips. They sync straight into your Vault and help our team promote your profiles.';
      case 'schedule':
        return 'Pick your first date and book a time window for each of the next 7 days. Edit or remove any day until it feels right.';
      default:
        return '';
    }
  };

  const openStepDef = steps.find((step) => step.key === openStep) ?? null;

  const handleSubmit = async () => {
    setSubmitting(true);
    setSaveError(null);
    const payload: ModelOnboardingState = {
      ...state,
      streaming_platforms: streamPlatforms,
      streaming_other: safeTrim(streamOther),
      streaming_handles: streamHandles,
      subscription_platforms: subPlatforms,
      subscription_other: safeTrim(subOther),
      stage_name: safeTrim(stageName),
      handle: safeTrim(handle) ? '@' + safeTrim(handle).replace(/^@+/, '') : '',
      country,
      geo_regions: geoRegions,
      id_document_front: idFront,
      id_document_back: idBack,
      verification_selfie: selfie,
      photos,
      videos,
      schedule_start_date: scheduleStartDate,
      booked_days: bookedDays,
      submitted: true,
    };
    const saved = submitOnboarding(effectiveCreatorId, payload);
    setSubmitting(false);
    if (!saved) {
      setSaveError('Could not submit. Please try again.');
      return;
    }
    setState(saved);
    hydrateDrafts(saved);
    setSubmittedFlash(true);
    window.setTimeout(() => setSubmittedFlash(false), 4000);
  };

  return (
    <div className="w-full space-y-8">
      {/* Welcome & progress */}
      <section className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 sm:p-8">
        <div className="flex items-start gap-3">
          {isSubmitted && <PartyPopper size={26} className="mt-1 shrink-0" style={{ color: ACCENT }} />}
          <div>
            <h1 className="text-[26px] font-bold leading-tight text-white sm:text-[28px]">
              {isSubmitted ? 'You are all set.' : 'Welcome to Mini Cookies!'}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-[#888888]">
              {isSubmitted
                ? 'Your success is closer than you think!'
                : 'Complete your quick setup checklist below so we can launch your accounts.'}
            </p>
          </div>
        </div>
        <div className="mt-6 flex items-end justify-between">
          <span className="text-lg font-bold text-white">{pct}% Complete</span>
          <span className="text-sm text-[#888888]">
            {doneCount} of {steps.length} steps done
          </span>
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: pct + '%', backgroundColor: ACCENT }}
          />
        </div>
        {submittedFlash && (
          <p className="mt-4 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-300">
            Setup submitted! Everything is synced to your Settings, Vault, schedule, and the agency
            dashboard.
          </p>
        )}
      </section>

      {/* Step 1: path selector */}
      <section>
        <h2 className="text-xl font-bold text-white">Step 1: Choose Your Account Setup</h2>
        <div className="mt-4 space-y-4">
          {SETUP_PATHS.map((path) => (
            <PathCard
              key={path}
              path={path}
              active={state.setup_path === path}
              onPick={(next) => {
                setState({ ...state, setup_path: next });
                commit({ setup_path: next }, false);
              }}
            />
          ))}
        </div>

        {(state.setup_path === 'existing_accounts' || state.setup_path === 'hybrid') && (
          <div className="mt-4 space-y-4">
            <PlatformMultiSelect
              title="Streaming Platforms"
              options={STREAMING_PLATFORM_OPTIONS}
              selected={streamPlatforms}
              otherValue={streamOther}
              handles={streamHandles}
              onToggle={(platform) => {
                if (streamPlatforms.includes(platform)) {
                  setStreamPlatforms(streamPlatforms.filter((entry) => entry !== platform));
                  const nextHandles = { ...streamHandles };
                  delete nextHandles[platform];
                  setStreamHandles(nextHandles);
                } else {
                  setStreamPlatforms([...streamPlatforms, platform]);
                }
              }}
              onOtherChange={setStreamOther}
              onHandleChange={(platform, value) =>
                setStreamHandles({ ...streamHandles, [platform]: value })
              }
            />
            <PlatformMultiSelect
              title="Subscription Pages"
              options={SUBSCRIPTION_PLATFORM_OPTIONS}
              selected={subPlatforms}
              otherValue={subOther}
              handles={{}}
              onToggle={(platform) => {
                if (subPlatforms.includes(platform)) setSubPlatforms(subPlatforms.filter((entry) => entry !== platform));
                else setSubPlatforms([...subPlatforms, platform]);
              }}
              onOtherChange={setSubOther}
              onHandleChange={() => undefined}
            />
            <button
              onClick={() =>
                commit(
                  {
                    streaming_platforms: streamPlatforms,
                    streaming_other: safeTrim(streamOther),
                    streaming_handles: streamHandles,
                    subscription_platforms: subPlatforms,
                    subscription_other: safeTrim(subOther),
                  },
                  false
                )
              }
              className="flex min-h-[52px] w-full items-center justify-center rounded-xl border border-[#FF1493]/40 bg-[#FF1493]/10 px-6 text-base font-semibold transition-colors hover:bg-[#FF1493]/20"
              style={{ color: ACCENT }}
            >
              Save My Platforms
            </button>
          </div>
        )}
        <ErrorNote message={saveError && !openStep ? saveError : null} />
      </section>

      {/* Step 2: checklist */}
      <section>
        <h2 className="text-xl font-bold text-white">Step 2: Your Setup Checklist</h2>
        <p className="mt-2 text-sm text-[#888888]">
          Tap a step, fill in the simple form, and it turns green. Take your time.
        </p>
        <div className="mt-4 space-y-4">
          {steps.map((step, index) => {
            const status = statuses[index];
            return (
              <button
                key={step.key}
                onClick={() => {
                  hydrateDrafts(state);
                  setSaveError(null);
                  if (step.key === 'schedule') {
                    setOpenStep(null);
                    setScheduleBookingKey((current) => current + 1);
                    setScheduleBookingOpen(true);
                  } else {
                    setOpenStep(step.key);
                  }
                }}
                className={
                  'flex w-full items-center gap-4 rounded-2xl border p-5 text-left transition-colors min-h-[56px] ' +
                  (status.done
                    ? 'border-emerald-400/40 bg-emerald-400/5'
                    : 'border-white/10 bg-[#0A0A0A] hover:border-[#FF1493]/50')
                }
              >
                {status.done ? (
                  <CheckCircle2 size={26} className="shrink-0 text-emerald-400" />
                ) : (
                  <Circle size={26} className="shrink-0 text-[#555555]" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold text-white">
                    {step.number}. {step.title}
                  </span>
                  {status.done ? (
                    <span className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-emerald-300">
                      <BadgeCheck size={14} />
                      {status.detail}
                    </span>
                  ) : (
                    <span className="mt-1.5 block text-sm leading-snug text-[#888888]">
                      {step.teaser}
                    </span>
                  )}
                </span>
                <span
                  className={
                    'shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-medium ' +
                    (status.done
                      ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
                      : 'border-[#FF1493]/40 bg-[#FF1493]/10 text-[#FF1493]')
                  }
                >
                  {status.done ? 'Done' : 'Pending'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Submit */}
      <section className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 sm:p-8">
        <button
          onClick={handleSubmit}
          disabled={submitting || readingFiles}
          className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl px-6 text-lg font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          style={{ backgroundColor: ACCENT }}
        >
          {submitting && <Loader2 size={18} className="animate-spin" />}
          Submit &amp; Save Setup
        </button>
        <p className="mt-3 text-center text-xs leading-relaxed text-[#666666]">
          Saves everything and syncs it to your Settings, Vault, weekly schedule, and the agency
          dashboard.
        </p>
        <ErrorNote message={saveError && !openStep ? saveError : null} />
      </section>

      {/* Step modals */}
      {openStepDef && openStepDef.key !== 'schedule' && (
        <StepModal
          title={openStepDef.number + '. ' + openStepDef.title}
          subtitle={stepSubtitle(openStepDef.key)}
          onClose={() => setOpenStep(null)}
        >
          {/* 1 — Identity */}
          {openStepDef.key === 'identity' && (
            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-base font-semibold text-[#888888]">Stage Name</label>
                <input
                  className={FIELD_CLASS}
                  placeholder="e.g. Sara"
                  value={stageName}
                  onChange={(event) => setStageName(event.target.value)}
                />
              </div>
              <div>
                <label className="mb-2 block text-base font-semibold text-[#888888]">Username</label>
                <div className="flex items-center rounded-xl border border-white/10 bg-black/50 focus-within:border-[#FF1493]/60">
                  <span className="pl-4 text-base text-[#888888]">@</span>
                  <input
                    className="min-h-[52px] w-full bg-transparent px-2 py-3.5 text-base text-white placeholder:text-[#555555] outline-none"
                    placeholder="sara_baby"
                    value={handle}
                    onChange={(event) => setHandle(event.target.value)}
                  />
                </div>
              </div>
              <button
                onClick={() =>
                  commit(
                    {
                      stage_name: safeTrim(stageName),
                      handle: safeTrim(handle) ? '@' + safeTrim(handle).replace(/^@+/, '') : '',
                    },
                    true
                  )
                }
                disabled={savingStep || !safeTrim(stageName) || !safeTrim(handle)}
                className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl px-6 text-base font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                style={{ backgroundColor: ACCENT }}
              >
                {savingStep && <Loader2 size={16} className="animate-spin" />}
                Save My Name
              </button>
            </div>
          )}

          {/* 2 — Geo */}
          {openStepDef.key === 'geo' && (
            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-base font-semibold text-[#888888]">
                  Country / Region
                </label>
                <div className="relative">
                  <select
                    className={FIELD_CLASS + ' appearance-none pr-10'}
                    value={country}
                    onChange={(event) => setCountry(event.target.value)}
                  >
                    <option value="" className="bg-[#111111]">
                      Select your country
                    </option>
                    {COUNTRIES.map((entry) => (
                      <option key={entry} value={entry} className="bg-[#111111]">
                        {entry}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={16}
                    className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#888888]"
                  />
                </div>
              </div>
              <div>
                <label className="mb-2 block text-base font-semibold text-[#888888]">
                  Regions to geo-block (optional)
                </label>
                <TagInput
                  placeholder="Add a state, city, or region — e.g. California, Berlin"
                  tags={geoRegions}
                  onAdd={(value) => {
                    const trimmed = safeTrim(value);
                    if (trimmed && !geoRegions.includes(trimmed)) setGeoRegions([...geoRegions, trimmed]);
                  }}
                  onRemove={(tag) => setGeoRegions(geoRegions.filter((entry) => entry !== tag))}
                />
                <p className="mt-2 text-xs leading-relaxed text-[#666666]">
                  People in these areas will not see your streams or profile.
                </p>
              </div>
              <button
                onClick={() => commit({ country, geo_regions: geoRegions }, true)}
                disabled={savingStep || !country}
                className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl px-6 text-base font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                style={{ backgroundColor: ACCENT }}
              >
                {savingStep && <Loader2 size={16} className="animate-spin" />}
                Save Privacy Settings
              </button>
            </div>
          )}

          {/* 3 — ID document & selfie */}
          {openStepDef.key === 'id_selfie' && (
            <div className="space-y-5">
              <SingleUploadSlot
                label="Government ID — Front"
                hint="A clear, well-lit photo of the front of your ID or passport"
                accept="image/*,application/pdf"
                file={idFront}
                busy={readingFiles}
                onPick={(files) => acceptFiles(files, (picked) => setIdFront(picked[0]))}
                onClear={() => setIdFront(null)}
              />
              <SingleUploadSlot
                label="Government ID — Back"
                hint="A clear photo of the back of your ID (optional for passports)"
                accept="image/*,application/pdf"
                file={idBack}
                busy={readingFiles}
                onPick={(files) => acceptFiles(files, (picked) => setIdBack(picked[0]))}
                onClear={() => setIdBack(null)}
              />
              <SingleUploadSlot
                label="Verification Selfie"
                hint="A quick selfie holding your ID next to your face"
                accept="image/*"
                file={selfie}
                busy={readingFiles}
                onPick={(files) => acceptFiles(files, (picked) => setSelfie(picked[0]))}
                onClear={() => setSelfie(null)}
              />
              <button
                onClick={() =>
                  commit(
                    {
                      id_document_front: idFront,
                      id_document_back: idBack,
                      verification_selfie: selfie,
                    },
                    true
                  )
                }
                disabled={savingStep || readingFiles || !idFront || !selfie}
                className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl px-6 text-base font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                style={{ backgroundColor: ACCENT }}
              >
                {savingStep && <Loader2 size={16} className="animate-spin" />}
                Save My Documents
              </button>
            </div>
          )}

          {/* 4 — Starter photos */}
          {openStepDef.key === 'photos' && (
            <div className="space-y-5">
              <div>
                <div className="flex items-end justify-between">
                  <span className="text-lg font-bold text-white">
                    {photos.length} / {STARTER_PHOTO_TARGET}
                  </span>
                  <span className="text-sm text-[#888888]">photos uploaded</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: Math.min(100, (photos.length / STARTER_PHOTO_TARGET) * 100) + '%',
                      backgroundColor: ACCENT,
                    }}
                  />
                </div>
              </div>
              <MultiUploadZone
                label="Upload starter photos"
                hint={'Pick up to ' + STARTER_PHOTO_TARGET + ' photos — multiple selection supported'}
                accept="image/*"
                busy={readingFiles}
                onPick={(files) =>
                  acceptFiles(files, (picked) =>
                    setPhotos((prev) => [...prev, ...picked].slice(0, STARTER_PHOTO_TARGET))
                  )
                }
              />
              {photos.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {photos.map((file, index) => {
                    const preview = filePreviewSrc(file);
                    return (
                      <div
                        key={file.name + index}
                        className="group relative aspect-square overflow-hidden rounded-xl border border-white/10 bg-black/50"
                      >
                        {preview && file.type.startsWith('image') ? (
                          <img src={preview} alt={file.name} className="h-full w-full object-cover" />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center">
                            <FileText size={20} style={{ color: ACCENT }} />
                          </span>
                        )}
                        <button
                          onClick={() => setPhotos(photos.filter((_, i) => i !== index))}
                          aria-label={'Remove ' + file.name}
                          className="absolute right-1.5 top-1.5 rounded-full bg-black/70 p-1 text-white transition-colors hover:bg-red-500"
                        >
                          <X size={12} />
                        </button>
                        <span className="absolute inset-x-0 bottom-0 truncate bg-black/70 px-1.5 py-1 text-[10px] text-white">
                          {file.name} · {fmtFileSize(file.size)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
              <button
                onClick={() => commit({ photos }, true)}
                disabled={savingStep || readingFiles || photos.length === 0}
                className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl px-6 text-base font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                style={{ backgroundColor: ACCENT }}
              >
                {savingStep && <Loader2 size={16} className="animate-spin" />}
                Save My Photos
              </button>
            </div>
          )}

          {/* 5 — Starter videos */}
          {openStepDef.key === 'videos' && (
            <div className="space-y-5">
              <div>
                <div className="flex items-end justify-between">
                  <span className="text-lg font-bold text-white">
                    {videos.length} / {STARTER_VIDEO_TARGET}
                  </span>
                  <span className="text-sm text-[#888888]">SFW videos uploaded</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: Math.min(100, (videos.length / STARTER_VIDEO_TARGET) * 100) + '%',
                      backgroundColor: ACCENT,
                    }}
                  />
                </div>
              </div>
              <MultiUploadZone
                label="Upload SFW starter videos"
                hint={'Short fully-clothed clips, up to 25 MB each — target ' + STARTER_VIDEO_TARGET}
                accept="video/*"
                busy={readingFiles}
                onPick={(files) =>
                  acceptFiles(files, (picked) =>
                    setVideos((prev) => [...prev, ...picked].slice(0, STARTER_VIDEO_TARGET))
                  )
                }
              />
              {videos.length > 0 && (
                <ul className="space-y-2">
                  {videos.map((file, index) => {
                    const preview = filePreviewSrc(file);
                    return (
                      <li
                        key={file.name + index}
                        className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#111111] p-2"
                      >
                        {preview && file.type.startsWith('video') ? (
                          <video src={preview} className="h-12 w-16 shrink-0 rounded-lg object-cover" muted playsInline />
                        ) : (
                          <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-black/50">
                            <FileText size={16} style={{ color: ACCENT }} />
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm text-white">{file.name}</span>
                          <span className="block text-xs text-[#666666]">{fmtFileSize(file.size)}</span>
                        </span>
                        <button
                          onClick={() => setVideos(videos.filter((_, i) => i !== index))}
                          aria-label={'Remove ' + file.name}
                          className="shrink-0 rounded-lg p-2 text-[#888888] transition-colors hover:bg-white/5 hover:text-white"
                        >
                          <Trash2 size={15} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <button
                onClick={() => commit({ videos }, true)}
                disabled={savingStep || readingFiles || videos.length === 0}
                className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl px-6 text-base font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                style={{ backgroundColor: ACCENT }}
              >
                {savingStep && <Loader2 size={16} className="animate-spin" />}
                Save My Videos
              </button>
            </div>
          )}

          <ErrorNote message={openStep ? saveError : null} />
        </StepModal>
      )}

      {scheduleBookingOpen && (
        <BookingSheet
          key={scheduleBookingKey}
          platforms={bookingPlatforms}
          existing={null}
          initialDate={nextScheduleDate || undefined}
          onClose={() => setScheduleBookingOpen(false)}
          onConfirm={(draft) => {
            const nextDays = [
              ...bookedDays.filter((day) => day.date !== draft.date),
              { date: draft.date, start: draft.start, end: draft.end },
            ];
            if (!handleScheduleBook(draft)) return;
            if (nextDays.length >= 7) {
              setScheduleBookingOpen(false);
            } else {
              setScheduleBookingKey((current) => current + 1);
            }
          }}
        />
      )}
    </div>
  );
}
