/* Shared view-builder for the model-facing "Earnings by Platform" statistics
   and the Statistics & Earnings landing cards. Reads the exact ledger rows
   buildLedger() produces (admin-locked dd/mm/yyyy batch periods) and scopes
   them for the model's view only — admin batch dates are never mutated.
   Zero Supabase calls, zero network. */

import { ddMmYyyyToIso, hasPeriod, isoToDdMmYyyy, type LedgerRow } from '@/lib/payouts';
import { safeTrim } from '@/lib/strings';

export interface EarningsDateRange {
  from: string; // dd/mm/yyyy
  to: string; // dd/mm/yyyy
}

export type EarningsCategoryFilter = 'All' | 'streaming' | 'off_platform' | 'subscription';

function mondayIso(): string {
  const now = new Date();
  const day = (now.getDay() + 6) % 7;
  now.setDate(now.getDate() - day);
  return now.toISOString().slice(0, 10);
}

function isoOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function thisWeekRange(): EarningsDateRange {
  const now = new Date();
  return { from: isoToDdMmYyyy(mondayIso()), to: isoToDdMmYyyy(isoOf(now)) };
}

export function thisMonthRange(): EarningsDateRange {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  return { from: isoToDdMmYyyy(isoOf(first)), to: isoToDdMmYyyy(isoOf(now)) };
}

/* Hours per platform from the model's unified bookings (24h "HH:MM" times). */
export function hoursByPlatformFromBookings(
  bookings: { start: string; end: string; platforms: string[] }[]
): Map<string, number> {
  const minutes = new Map<string, number>();
  for (const booking of bookings) {
    const parse = (value: string) => {
      const match = safeTrim(value).match(/^(\d{1,2}):(\d{2})/);
      return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
    };
    const start = parse(booking.start);
    const end = parse(booking.end);
    const mins = end - start;
    if (mins <= 0) continue;
    for (const platform of booking.platforms) {
      minutes.set(platform, (minutes.get(platform) ?? 0) + mins);
    }
  }
  const rounded = new Map<string, number>();
  for (const [platform, mins] of minutes) {
    rounded.set(platform, Math.round((mins / 60) * 10) / 10);
  }
  return rounded;
}

/* Hours per platform, scoped to bookings whose date falls inside the range
   (booking.date is stored as ISO yyyy-mm-dd). */
export function hoursByPlatformInRange(
  bookings: { start: string; end: string; platforms: string[]; date: string }[],
  range: EarningsDateRange
): Map<string, number> {
  const fromIso = ddMmYyyyToIso(range.from);
  const toIso = ddMmYyyyToIso(range.to);
  if (!fromIso || !toIso) return hoursByPlatformFromBookings(bookings);
  const scoped = bookings.filter((booking) => {
    const iso = safeTrim(booking.date);
    return /^\d{4}-\d{2}-\d{2}$/.test(iso) && iso >= fromIso && iso <= toIso;
  });
  return hoursByPlatformFromBookings(scoped);
}

/* A batch matches the range when its locked period overlaps it. Batches the
   agency has not locked a period for only appear with no filter (All Time). */
export function rowInRange(row: LedgerRow, range: EarningsDateRange | null): boolean {
  if (!range) return true;
  const fromIso = ddMmYyyyToIso(range.from);
  const toIso = ddMmYyyyToIso(range.to);
  if (!fromIso || !toIso) return true;
  if (!hasPeriod(row)) return false;
  const rowFromIso = ddMmYyyyToIso(row.periodFrom || row.periodTo);
  const rowToIso = ddMmYyyyToIso(row.periodTo || row.periodFrom);
  if (!rowFromIso || !rowToIso) return false;
  return rowFromIso <= toIso && rowToIso >= fromIso;
}

export interface ScopedLedgerRow {
  row: LedgerRow;
  hours: number;
}

export interface ScopedEarnings {
  rows: ScopedLedgerRow[];
  gross: number;
  net: number;
  splitPct: number;
  hours: number;
  /* Lifetime figures — always the full ledger, never range-scoped. */
  pending: number;
  paidOut: number;
}

export function buildScopedEarnings(
  ledger: LedgerRow[],
  hoursMap: Map<string, number>,
  range: EarningsDateRange | null,
  category: EarningsCategoryFilter
): ScopedEarnings {
  const rows: ScopedLedgerRow[] = ledger
    .filter((row) => (category === 'All' ? true : row.category === category))
    .filter((row) => rowInRange(row, range))
    .map((row) => ({ row, hours: hoursMap.get(row.platform) ?? 0 }))
    .sort((a, b) => b.row.net - a.row.net || a.row.platform.localeCompare(b.row.platform));

  const gross = rows.reduce((sum, entry) => sum + entry.row.gross, 0);
  const net = rows.reduce((sum, entry) => sum + entry.row.net, 0);
  const splitPct = gross > 0 ? ((gross - net) / gross) * 100 : 0;
  const hours = rows.reduce((sum, entry) => sum + entry.hours, 0);

  const pending = ledger
    .filter((row) => row.stage !== 'payment_issued')
    .reduce((sum, row) => sum + row.net, 0);
  const paidOut = ledger
    .filter((row) => row.stage === 'payment_issued')
    .reduce((sum, row) => sum + row.net, 0);

  return { rows, gross, net, splitPct, hours, pending, paidOut };
}

/* Lifetime paid-out totals per platform: issued + archived batches only. */
export function paidOutByPlatform(ledger: LedgerRow[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of ledger) {
    if (row.stage !== 'payment_issued') continue;
    map.set(row.platform, (map.get(row.platform) ?? 0) + row.net);
  }
  return map;
}

export interface EarningsTrendPoint {
  label: string;
  gross: number;
  net: number;
}

/* Gross vs net across the active range, bucketed by day (or month for wide
   spans / All Time). Net uses each entry's own agency_pct. */
export function earningsTrend(
  entries: { entry_date: string; gross_usd: number; agency_pct: number }[],
  range: EarningsDateRange | null
): EarningsTrendPoint[] {
  const fromIso = range ? ddMmYyyyToIso(range.from) : '';
  const toIso = range ? ddMmYyyyToIso(range.to) : '';
  const filtered = entries
    .map((entry) => ({ ...entry, entry_date: safeTrim(entry.entry_date) }))
    .filter((entry) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.entry_date)) return false;
      if (!fromIso || !toIso) return true;
      return entry.entry_date >= fromIso && entry.entry_date <= toIso;
    })
    .sort((a, b) => a.entry_date.localeCompare(b.entry_date));
  if (filtered.length === 0) return [];

  const spanDays = Math.round(
    (new Date(filtered[filtered.length - 1].entry_date).getTime() - new Date(filtered[0].entry_date).getTime()) / 86400000
  );
  const byMonth = !fromIso || !toIso || spanDays > 45;

  const buckets = new Map<string, { gross: number; net: number }>();
  for (const entry of filtered) {
    const key = byMonth ? entry.entry_date.slice(0, 7) : entry.entry_date;
    const gross = Number(entry.gross_usd) || 0;
    const net = gross * (1 - (Number(entry.agency_pct) || 0) / 100);
    const bucket = buckets.get(key) ?? { gross: 0, net: 0 };
    bucket.gross += gross;
    bucket.net += net;
    buckets.set(key, bucket);
  }
  return [...buckets.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, bucket]) => ({
      label: byMonth ? `${key.slice(5, 7)}/${key.slice(0, 4)}` : isoToDdMmYyyy(key),
      gross: Math.round(bucket.gross * 100) / 100,
      net: Math.round(bucket.net * 100) / 100,
    }));
}

export interface RangeActivity {
  hours: number;
  shifts: number;
}

/* Stream hours + completed shifts across the active range (booking.date ISO). */
export function activityInRange(
  bookings: { date: string; start: string; end: string }[],
  range: EarningsDateRange | null
): RangeActivity {
  const fromIso = range ? ddMmYyyyToIso(range.from) : '';
  const toIso = range ? ddMmYyyyToIso(range.to) : '';
  const parseHm = (value: string) => {
    const match = safeTrim(value).match(/^(\d{1,2}):(\d{2})/);
    return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
  };
  let minutes = 0;
  let shifts = 0;
  for (const booking of bookings) {
    const iso = safeTrim(booking.date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) continue;
    if (fromIso && toIso && (iso < fromIso || iso > toIso)) continue;
    const mins = parseHm(booking.end) - parseHm(booking.start);
    if (mins <= 0) continue;
    minutes += mins;
    shifts += 1;
  }
  return { hours: Math.round((minutes / 60) * 10) / 10, shifts };
}
