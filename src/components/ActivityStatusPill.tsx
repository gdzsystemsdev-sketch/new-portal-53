import { useEffect, useState } from 'react';
import {
  ACTIVITY_STATUSES,
  activityPillClass,
  loadPlatformMetrics,
  setPlatformStatus,
  normalizeActivityStatus,
  type ActivityStatus,
} from '@/lib/modelStatistics';
import { subscribe } from '@/lib/snapshotStore';
import { safeTrim } from '@/lib/strings';

export type { ActivityStatus };

export function usePlatformMetrics(creatorId: string): PlatformStatusMap {
  const [map, setMap] = useState<PlatformStatusMap>(() => loadStatusMap(creatorId));

  useEffect(() => {
    const reload = () => setMap(loadStatusMap(creatorId));
    reload();
    const unsubscribe = subscribe(reload);
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith('minicookies_')) reload();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      unsubscribe();
    };
  }, [creatorId]);

  return map;
}

export interface PlatformStatusMap {
  byPlatform: Record<string, ActivityStatus>;
  activeCount: number;
}

function loadStatusMap(creatorId: string): PlatformStatusMap {
  const metrics = loadPlatformMetrics(creatorId);
  const byPlatform: Record<string, ActivityStatus> = {};
  let activeCount = 0;
  metrics.forEach((metric) => {
    byPlatform[metric.platform] = metric.status;
    if (metric.status === 'Active') activeCount++;
  });
  return { byPlatform, activeCount };
}

export default function ActivityStatusPill({
  creatorId,
  platform,
  status,
  interactive,
}: {
  creatorId: string;
  platform: string;
  status: ActivityStatus;
  interactive: boolean;
}) {
  const [open, setOpen] = useState(false);

  const apply = (next: ActivityStatus) => {
    setPlatformStatus(creatorId, platform, next);
    setOpen(false);
  };

  if (!interactive) {
    return (
      <span
        className={
          'inline-block max-w-[9.5rem] truncate rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ' +
          activityPillClass(status)
        }
      >
        {safeTrim(status) || 'No activity'}
      </span>
    );
  }

  return (
    <span className="relative inline-block">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        className={
          'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-opacity hover:opacity-80 ' +
          activityPillClass(status)
        }
      >
        {safeTrim(status) || 'No activity'}
        <span className="text-[8px] leading-none opacity-70">▼</span>
      </button>
      {open && (
        <>
          <span className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} aria-hidden="true" />
          <span
            role="menu"
            className="absolute right-0 z-50 mt-1 block w-36 overflow-hidden rounded-xl border border-white/10 bg-[#0A0A0A] shadow-xl"
          >
            {ACTIVITY_STATUSES.map((option) => (
              <button
                key={option}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  apply(normalizeActivityStatus(option));
                }}
                className={
                  'flex min-h-[40px] w-full items-center justify-between px-3 text-xs transition-colors ' +
                  (option === status ? 'bg-[#FF1493]/10 text-[#FF1493]' : 'text-white hover:bg-white/5')
                }
              >
                {option}
                <span
                  className={
                    'h-2 w-2 rounded-full ' +
                    (option === status
                      ? 'bg-[#FF1493]'
                      : option === 'In Setup'
                        ? 'bg-white/60'
                        : option === 'Active'
                          ? 'bg-[#FF1493]/40'
                          : 'bg-white/15')
                  }
                />
              </button>
            ))}
          </span>
        </>
      )}
    </span>
  );
}
