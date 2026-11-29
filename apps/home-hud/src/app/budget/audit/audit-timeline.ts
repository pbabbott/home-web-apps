import type { AuditGroup } from './group-audit-entries';

export type StatusFilter = 'all' | AuditGroup['status'];
export type RangeFilter = '7' | '30' | '90' | 'all';

export interface AuditFilters {
  status: StatusFilter;
  range: RangeFilter;
  query: string;
}

export const DEFAULT_FILTERS: AuditFilters = {
  status: 'all',
  range: 'all',
  query: '',
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Filter groups by status, free-text search and "last N days". */
export function filterAuditGroups(
  groups: AuditGroup[],
  filters: AuditFilters,
  now: Date,
): AuditGroup[] {
  const q = filters.query.trim().toLowerCase();
  const cutoff =
    filters.range === 'all'
      ? null
      : now.getTime() - Number(filters.range) * DAY_MS;

  return groups.filter((g) => {
    if (filters.status !== 'all' && g.status !== filters.status) return false;
    if (cutoff !== null && new Date(g.appliedAt).getTime() < cutoff) {
      return false;
    }
    if (!q) return true;
    const b = g.base;
    return [
      b.payeeName,
      b.accountName,
      b.ruleName,
      b.ruleDescription,
      g.categorize?.toValue,
      g.approve?.toValue,
    ].some((v) => v?.toLowerCase().includes(q));
  });
}

export interface AuditDay {
  /** YYYY-MM-DD in the chosen timezone. */
  dayKey: string;
  groups: AuditGroup[];
}

/** YYYY-MM-DD of an instant, in UTC or the viewer's timezone. */
export function dayKeyOf(iso: string, local: boolean): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return local
    ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    : `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Bucket groups (newest first) by day, preserving order. */
export function groupByDay(groups: AuditGroup[], local: boolean): AuditDay[] {
  const days: AuditDay[] = [];
  for (const g of groups) {
    const dayKey = dayKeyOf(g.appliedAt, local);
    const last = days[days.length - 1];
    if (last && last.dayKey === dayKey) last.groups.push(g);
    else days.push({ dayKey, groups: [g] });
  }
  return days;
}

const MONTHS = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
];

/** `2026-11-27` -> `NOV 27, 2026`. */
export function formatDayLabel(dayKey: string): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  return `${MONTHS[m - 1]} ${String(d).padStart(2, '0')}, ${y}`;
}

/** `TODAY · 3 EVENTS`, `YESTERDAY · 1 EVENT`, or just the count. */
export function formatDayMeta(
  dayKey: string,
  count: number,
  todayKey: string,
  yesterdayKey: string,
): string {
  const n = `${count} ${count === 1 ? 'EVENT' : 'EVENTS'}`;
  if (dayKey === todayKey) return `TODAY · ${n}`;
  if (dayKey === yesterdayKey) return `YESTERDAY · ${n}`;
  return n;
}
