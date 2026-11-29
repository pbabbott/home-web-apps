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

/** Events per day across the whole list (a day can span several pages). */
export function countByDay(
  groups: AuditGroup[],
  local: boolean,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const g of groups) {
    const dayKey = dayKeyOf(g.appliedAt, local);
    counts.set(dayKey, (counts.get(dayKey) ?? 0) + 1);
  }

  return counts;
}

export interface Pagination<T> {
  items: T[];
  /** The requested page clamped into 1..totalPages. */
  page: number;
  totalPages: number;
  total: number;
  /** 1-based position of the first/last item on this page (0 when empty). */
  from: number;
  to: number;
}

export function paginate<T>(
  all: T[],
  requestedPage: number,
  pageSize: number,
): Pagination<T> {
  const total = all.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, requestedPage), totalPages);
  const start = (page - 1) * pageSize;
  const items = all.slice(start, start + pageSize);

  return {
    items,
    page,
    totalPages,
    total,
    from: items.length ? start + 1 : 0,
    to: start + items.length,
  };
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
