import type { FilterAuditEntry } from '../../src/app/budget/lib/budget-api';
import {
  DEFAULT_FILTERS,
  countByDay,
  filterAuditGroups,
  formatDayLabel,
  formatDayMeta,
  groupByDay,
  paginate,
} from '../../src/app/budget/audit/audit-timeline';
import { groupAuditEntries } from '../../src/app/budget/audit/group-audit-entries';

const entry = (o: Partial<FilterAuditEntry>): FilterAuditEntry => ({
  id: Math.random().toString(),
  appliedAt: '2026-11-27T10:00:00Z',
  jobId: null,
  filterSelectionId: 'r1',
  ruleName: 'Rule',
  ruleDescription: 'desc',
  planId: 'p',
  transactionId: Math.random().toString(),
  transactionDate: '2026-11-20',
  transactionAmount: -5000,
  accountName: 'Checking',
  payeeName: 'Shop',
  action: 'categorize',
  fromValue: null,
  toValue: 'Groceries',
  status: 'applied',
  error: null,
  ...o,
});

const NOW = new Date('2026-11-28T12:00:00Z');

describe('filterAuditGroups', () => {
  const groups = groupAuditEntries([
    entry({ payeeName: 'Audible', appliedAt: '2026-11-27T10:00:00Z' }),
    entry({
      payeeName: 'Spotify',
      status: 'failed',
      appliedAt: '2026-11-20T10:00:00Z',
    }),
    entry({
      payeeName: 'Old',
      toValue: 'Gym',
      appliedAt: '2026-08-01T10:00:00Z',
    }),
  ]);

  it('returns everything by default', () => {
    expect(filterAuditGroups(groups, DEFAULT_FILTERS, NOW)).toHaveLength(3);
  });
  it('filters by status', () => {
    const r = filterAuditGroups(
      groups,
      { ...DEFAULT_FILTERS, status: 'failed' },
      NOW,
    );
    expect(r.map((g) => g.base.payeeName)).toEqual(['Spotify']);
  });
  it('filters by range', () => {
    const r = filterAuditGroups(
      groups,
      { ...DEFAULT_FILTERS, range: '7' },
      NOW,
    );
    expect(r.map((g) => g.base.payeeName)).toEqual(['Audible']);
  });
  it('searches payee and target category case-insensitively', () => {
    expect(
      filterAuditGroups(groups, { ...DEFAULT_FILTERS, query: 'SPOT' }, NOW),
    ).toHaveLength(1);
    expect(
      filterAuditGroups(groups, { ...DEFAULT_FILTERS, query: 'gym' }, NOW),
    ).toHaveLength(1);
  });
  it('returns nothing when no match', () => {
    expect(
      filterAuditGroups(groups, { ...DEFAULT_FILTERS, query: 'zzz' }, NOW),
    ).toEqual([]);
  });
});

describe('groupByDay', () => {
  it('buckets consecutive groups by UTC day, preserving order', () => {
    const groups = groupAuditEntries([
      entry({ appliedAt: '2026-11-27T23:00:00Z' }),
      entry({ appliedAt: '2026-11-27T01:00:00Z' }),
      entry({ appliedAt: '2026-11-26T12:00:00Z' }),
    ]);
    const days = groupByDay(groups, false);
    expect(days.map((d) => [d.dayKey, d.groups.length])).toEqual([
      ['2026-11-27', 2],
      ['2026-11-26', 1],
    ]);
  });
  it('is empty for no groups', () => {
    expect(groupByDay([], false)).toEqual([]);
  });
});

describe('labels', () => {
  it('formats the day chip', () => {
    expect(formatDayLabel('2026-11-07')).toBe('NOV 07, 2026');
  });
  it('formats meta with today/yesterday and pluralization', () => {
    expect(formatDayMeta('a', 3, 'a', 'b')).toBe('TODAY · 3 EVENTS');
    expect(formatDayMeta('b', 1, 'a', 'b')).toBe('YESTERDAY · 1 EVENT');
    expect(formatDayMeta('c', 2, 'a', 'b')).toBe('2 EVENTS');
  });
});

describe('paginate', () => {
  const items = Array.from({ length: 42 }, (_, i) => i + 1);

  it('slices full pages and a short last page', () => {
    const first = paginate(items, 1, 25);
    expect(first).toMatchObject({
      page: 1,
      totalPages: 2,
      total: 42,
      from: 1,
      to: 25,
    });
    expect(first.items).toHaveLength(25);

    const last = paginate(items, 2, 25);
    expect(last).toMatchObject({ page: 2, from: 26, to: 42 });
    expect(last.items).toEqual(items.slice(25));
  });

  it('covers every item exactly once across pages', () => {
    const seen = [1, 2].flatMap((p) => paginate(items, p, 25).items);
    expect(seen).toEqual(items);
  });

  it('has exactly one page when the count is a multiple of the page size', () => {
    expect(paginate(items.slice(0, 25), 1, 25).totalPages).toBe(1);
    expect(paginate(items.slice(0, 26), 1, 25).totalPages).toBe(2);
  });

  it('clamps out-of-range pages and handles an empty list', () => {
    expect(paginate(items, 9, 25).page).toBe(2);
    expect(paginate(items, 0, 25).page).toBe(1);
    expect(paginate([], 3, 25)).toMatchObject({
      items: [],
      page: 1,
      totalPages: 1,
      total: 0,
      from: 0,
      to: 0,
    });
  });
});

describe('countByDay', () => {
  it('counts a day across the whole list, not one page', () => {
    const groups = groupAuditEntries([
      ...Array.from({ length: 30 }, () =>
        entry({ appliedAt: '2026-11-28T10:00:00Z' }),
      ),
      ...Array.from({ length: 2 }, () =>
        entry({ appliedAt: '2026-11-27T10:00:00Z' }),
      ),
    ]);
    const counts = countByDay(groups, false);

    expect(counts.get('2026-11-28')).toBe(30);
    expect(counts.get('2026-11-27')).toBe(2);
    // The first page of 25 only holds part of Nov 28.
    expect(
      groupByDay(paginate(groups, 1, 25).items, false)[0].groups,
    ).toHaveLength(25);
  });
});
