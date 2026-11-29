import {
  DEFAULT_RULE_FILTERS,
  NO_CATEGORY,
  categoryOptions,
  computeSummary,
  filterRules,
  isStale,
  paginate,
  sortRules,
  summarize,
  trailingQuietWeeks,
  type RuleFilters,
} from '../../src/app/budget/filters/filter-list';
import type { FilterSelectionListItem } from '../../src/app/budget/lib/budget-api';

const now = new Date('2026-11-29T12:00:00Z');
const weeks = (last: number[]): number[] => [
  ...new Array<number>(52 - last.length).fill(0),
  ...last,
];

const rule = (
  over: Partial<FilterSelectionListItem> = {},
): FilterSelectionListItem => ({
  id: 'r',
  name: 'Rule',
  enabled: true,
  planId: 'p',
  accountId: null,
  payeeId: null,
  payeeMatchType: null,
  payeePattern: null,
  amountMinMilliunits: null,
  amountMaxMilliunits: null,
  categoryId: null,
  autoApprove: false,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-06-01T00:00:00Z',
  auditEntryCount: 0,
  auditAppliedCount: 0,
  lastAppliedAt: null,
  weeklyApplied: weeks([]),
  ...over,
});

describe('summarize', () => {
  it('describes conditions and actions, resolving names from reference', () => {
    const s = summarize(
      rule({
        payeeId: 'pay',
        amountMinMilliunits: -9880,
        amountMaxMilliunits: -9880,
        categoryId: 'cat',
        autoApprove: true,
      }),
      {
        accounts: [],
        payees: [{ id: 'pay', name: 'Audible' }],
        categories: [{ id: 'cat', name: 'Streaming' }],
      } as never,
    );

    expect(s.conditions).toEqual([
      { label: 'Payee', value: 'Audible' },
      { label: 'Amount', value: '-9.88 to -9.88' },
    ]);
    expect(s.actions).toEqual([
      { label: 'Categorize as', value: 'Streaming' },
      { label: 'Approve', value: 'Yes' },
    ]);
    expect(s.then).toBe('categorize as Streaming, approve');
  });

  it('falls back to ids without reference data', () => {
    expect(summarize(rule({ accountId: 'a1' }), null).when).toBe('account a1');
  });
});

describe('isStale', () => {
  it('flags enabled rules whose last application is old', () => {
    expect(isStale(rule({ lastAppliedAt: '2026-08-01T00:00:00Z' }), now)).toBe(
      true,
    );
    expect(isStale(rule({ lastAppliedAt: '2026-11-20T00:00:00Z' }), now)).toBe(
      false,
    );
  });

  it('uses createdAt for never-applied rules', () => {
    expect(isStale(rule({ createdAt: '2026-01-01T00:00:00Z' }), now)).toBe(
      true,
    );
    expect(isStale(rule({ createdAt: '2026-11-25T00:00:00Z' }), now)).toBe(
      false,
    );
  });

  it('never flags disabled rules', () => {
    expect(isStale(rule({ enabled: false }), now)).toBe(false);
  });
});

describe('trailingQuietWeeks', () => {
  it('counts trailing zeros', () => {
    expect(trailingQuietWeeks([1, 0, 0, 0])).toBe(3);
    expect(trailingQuietWeeks([0, 2])).toBe(0);
    expect(trailingQuietWeeks([0, 0])).toBe(2);
  });
});

describe('computeSummary', () => {
  it('counts statuses and sums the weekly series', () => {
    const s = computeSummary(
      [
        rule({
          id: 'a',
          lastAppliedAt: '2026-11-25T00:00:00Z',
          weeklyApplied: weeks([1, 2]),
        }),
        rule({
          id: 'b',
          enabled: false,
          weeklyApplied: weeks([0, 3]),
        }),
        rule({ id: 'c', lastAppliedAt: '2026-01-01T00:00:00Z' }),
      ],
      now,
    );

    expect(s).toMatchObject({
      total: 3,
      active: 2,
      disabled: 1,
      stale: 1,
      appliedRecently: 6,
    });
    expect(s.weekly.slice(-2)).toEqual([1, 5]);
    expect(s.weekly).toHaveLength(52);
  });

  it('handles no rules', () => {
    expect(computeSummary([], now)).toMatchObject({
      total: 0,
      weekly: [],
      appliedRecently: 0,
    });
  });
});

describe('filterRules', () => {
  const reference = {
    accounts: [],
    payees: [{ id: 'pay', name: 'Audible' }],
    categories: [
      { id: 'cat-s', name: 'Streaming', groupName: 'Fun', hidden: false },
      { id: 'cat-g', name: 'Groceries', groupName: 'Food', hidden: false },
    ],
  } as never;
  const rules = [
    rule({
      id: 'a',
      name: 'Audible',
      payeeId: 'pay',
      categoryId: 'cat-s',
      lastAppliedAt: '2026-11-25T00:00:00Z',
    }),
    rule({ id: 'b', name: 'Tips', enabled: false, categoryId: 'cat-g' }),
    rule({
      id: 'c',
      name: 'Approve only',
      categoryId: null,
      lastAppliedAt: '2026-01-01T00:00:00Z',
    }),
  ];
  const ids = (filters: Partial<RuleFilters>) =>
    filterRules(
      rules,
      { ...DEFAULT_RULE_FILTERS, ...filters },
      now,
      reference,
    ).map((r) => r.id);

  it('filters by status', () => {
    expect(ids({})).toEqual(['a', 'b', 'c']);
    expect(ids({ status: 'active' })).toEqual(['a', 'c']);
    expect(ids({ status: 'disabled' })).toEqual(['b']);
    expect(ids({ status: 'stale' })).toEqual(['c']);
  });

  it('filters by category, including approve-only rules', () => {
    expect(ids({ categoryId: 'cat-s' })).toEqual(['a']);
    expect(ids({ categoryId: NO_CATEGORY })).toEqual(['c']);
  });

  it('searches name, resolved payee and action text, case-insensitively', () => {
    expect(ids({ query: 'TIPS' })).toEqual(['b']);
    expect(ids({ query: 'audible' })).toEqual(['a']);
    expect(ids({ query: 'categorize as streaming' })).toEqual(['a']);
    expect(ids({ query: '  nothing  ' })).toEqual([]);
  });

  it('combines filters', () => {
    expect(
      ids({ status: 'active', categoryId: 'cat-s', query: 'aud' }),
    ).toEqual(['a']);
    expect(ids({ status: 'disabled', categoryId: 'cat-s' })).toEqual([]);
  });

  it('lists used categories grouped, with counts and a no-category row', () => {
    expect(categoryOptions(rules, reference)).toEqual([
      { value: 'cat-g', label: 'Groceries (1)', group: 'Food' },
      { value: 'cat-s', label: 'Streaming (1)', group: 'Fun' },
      { value: NO_CATEGORY, label: 'No category, approve only (1)' },
    ]);
  });

  it('keeps ids of categories missing from the reference', () => {
    expect(categoryOptions([rule({ categoryId: 'gone' })], null)).toEqual([
      { value: 'gone', label: 'gone (1)', group: undefined },
    ]);
  });
});

describe('sortRules', () => {
  const rules = [
    rule({
      id: 'old',
      name: 'B',
      updatedAt: '2026-01-01T00:00:00Z',
      lastAppliedAt: '2026-03-01T00:00:00Z',
    }),
    rule({
      id: 'never',
      name: 'C',
      updatedAt: '2026-05-01T00:00:00Z',
      lastAppliedAt: null,
    }),
    rule({
      id: 'new',
      name: 'A',
      updatedAt: '2026-09-01T00:00:00Z',
      lastAppliedAt: '2026-11-20T00:00:00Z',
    }),
  ];
  const ids = (key: Parameters<typeof sortRules>[1]) =>
    sortRules(rules, key).map((r) => r.id);

  it('sorts by last updated, newest first', () => {
    expect(ids('updated')).toEqual(['new', 'never', 'old']);
  });

  it('sorts most recently applied first, never-applied last', () => {
    expect(ids('applied-recent')).toEqual(['new', 'old', 'never']);
  });

  it('sorts least recently applied first, never-applied first', () => {
    expect(ids('applied-oldest')).toEqual(['never', 'old', 'new']);
  });

  it('sorts by name and does not mutate the input', () => {
    expect(ids('name')).toEqual(['new', 'old', 'never']);
    expect(rules.map((r) => r.id)).toEqual(['old', 'never', 'new']);
  });

  it('breaks ties by name', () => {
    const tied = [rule({ id: 'z', name: 'Z' }), rule({ id: 'a', name: 'A' })];

    expect(sortRules(tied, 'applied-oldest').map((r) => r.id)).toEqual([
      'a',
      'z',
    ]);
  });
});

describe('paginate', () => {
  const rows = Array.from({ length: 12 }, (_, i) => i + 1);

  it('returns the first page with its range', () => {
    expect(paginate(rows, 1, 10)).toMatchObject({
      rows: rows.slice(0, 10),
      page: 1,
      totalPages: 2,
      from: 1,
      to: 10,
      total: 12,
    });
  });

  it('returns a partial last page', () => {
    expect(paginate(rows, 2, 10)).toMatchObject({ from: 11, to: 12 });
  });

  it('clamps out-of-range pages', () => {
    expect(paginate(rows, 99, 10).page).toBe(2);
    expect(paginate(rows, 0, 10).page).toBe(1);
  });

  it('handles an empty list', () => {
    expect(paginate([], 1)).toMatchObject({
      rows: [],
      page: 1,
      totalPages: 1,
      from: 0,
      to: 0,
    });
  });
});
