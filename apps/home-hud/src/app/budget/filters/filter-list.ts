import type {
  FilterSelection,
  FilterSelectionListItem,
  YnabReference,
} from '../lib/budget-api';
import { MATCH_TYPE_PHRASES, formatUnits } from '../lib/budget-display';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** An enabled rule that hasn't applied for this many weeks is flagged stale. */
export const STALE_AFTER_WEEKS = 8;
export const PAGE_SIZE = 10;

export interface RuleLine {
  label: string;
  value: string;
}

export interface RuleSummary {
  conditions: RuleLine[];
  actions: RuleLine[];
  /** One-line text: "when a · b" and "then x, y". */
  when: string;
  then: string;
}

/** Structured and one-line description of what a rule selects and does. */
export function summarize(
  rule: FilterSelection,
  reference: YnabReference | null,
): RuleSummary {
  const conditions: RuleLine[] = [];

  if (rule.accountId) {
    conditions.push({
      label: 'Account',
      value:
        reference?.accounts.find((a) => a.id === rule.accountId)?.name ??
        rule.accountId,
    });
  }

  if (rule.payeeId) {
    conditions.push({
      label: 'Payee',
      value:
        reference?.payees.find((p) => p.id === rule.payeeId)?.name ??
        rule.payeeId,
    });
  }

  if (rule.payeePattern) {
    conditions.push({
      label: 'Payee',
      value: `${MATCH_TYPE_PHRASES[rule.payeeMatchType ?? 'equals']} "${rule.payeePattern}"`,
    });
  }

  const { amountMinMilliunits: min, amountMaxMilliunits: max } = rule;

  if (min !== null && max !== null) {
    conditions.push({
      label: 'Amount',
      value: `${formatUnits(min / 1000)} to ${formatUnits(max / 1000)}`,
    });
  } else if (min !== null) {
    conditions.push({ label: 'Amount', value: `≥ ${formatUnits(min / 1000)}` });
  } else if (max !== null) {
    conditions.push({ label: 'Amount', value: `≤ ${formatUnits(max / 1000)}` });
  }

  const actions: RuleLine[] = [];

  if (rule.categoryId) {
    actions.push({
      label: 'Categorize as',
      value:
        reference?.categories.find((c) => c.id === rule.categoryId)?.name ??
        rule.categoryId,
    });
  }

  if (rule.autoApprove) actions.push({ label: 'Approve', value: 'Yes' });

  return {
    conditions,
    actions,
    when: conditions
      .map((c) => `${c.label.toLowerCase()} ${c.value}`)
      .join(' · '),
    then: actions
      .map((a) =>
        a.label === 'Approve'
          ? 'approve'
          : `${a.label.toLowerCase()} ${a.value}`,
      )
      .join(', '),
  };
}

/**
 * Enabled, but hasn't applied for STALE_AFTER_WEEKS: either its last
 * application is that old, or it has never applied and is itself that old.
 * Disabled rules are never stale (they are expected to be quiet).
 */
export function isStale(rule: FilterSelectionListItem, now: Date): boolean {
  if (!rule.enabled) return false;

  const cutoff = now.getTime() - STALE_AFTER_WEEKS * WEEK_MS;
  const reference = rule.lastAppliedAt ?? rule.createdAt;

  return new Date(reference).getTime() < cutoff;
}

/** Trailing weeks with no applications (0 when the latest week has one). */
export function trailingQuietWeeks(weekly: number[]): number {
  let count = 0;

  for (let i = weekly.length - 1; i >= 0 && weekly[i] === 0; i--) count++;

  return count;
}

export const sumWeekly = (weekly: number[]): number =>
  weekly.reduce((a, b) => a + b, 0);

export interface FilterSummary {
  total: number;
  active: number;
  disabled: number;
  stale: number;
  /** Applications in the last ~30 days (4 trailing weeks, a close proxy). */
  appliedRecently: number;
  /** All rules' weekly applications summed, oldest first. */
  weekly: number[];
}

export function computeSummary(
  rules: FilterSelectionListItem[],
  now: Date,
): FilterSummary {
  const length = rules.reduce((n, r) => Math.max(n, r.weeklyApplied.length), 0);
  const weekly = new Array<number>(length).fill(0);

  for (const rule of rules) {
    const offset = length - rule.weeklyApplied.length;

    rule.weeklyApplied.forEach((n, i) => {
      weekly[offset + i] += n;
    });
  }

  return {
    total: rules.length,
    active: rules.filter((r) => r.enabled).length,
    disabled: rules.filter((r) => !r.enabled).length,
    stale: rules.filter((r) => isStale(r, now)).length,
    appliedRecently: sumWeekly(weekly.slice(-4)),
    weekly,
  };
}

export type StatusFilter = 'all' | 'active' | 'disabled' | 'stale';
export type SortKey = 'updated' | 'applied-recent' | 'applied-oldest' | 'name';

export const NO_CATEGORY = '__none__';

export interface RuleFilters {
  status: StatusFilter;
  /** A YNAB category id, `NO_CATEGORY` (approve-only rules) or null for any. */
  categoryId: string | null;
  /** Free text over name, conditions, actions and category name. */
  query: string;
}

export const DEFAULT_RULE_FILTERS: RuleFilters = {
  status: 'all',
  categoryId: null,
  query: '',
};

/** Lower-cased text a free-text search matches a rule against. */
export function searchText(
  rule: FilterSelection,
  reference: YnabReference | null,
): string {
  const { when, then } = summarize(rule, reference);

  return `${rule.name} ${when} ${then}`.toLowerCase();
}

export function filterRules(
  rules: FilterSelectionListItem[],
  filters: RuleFilters,
  now: Date,
  reference: YnabReference | null = null,
): FilterSelectionListItem[] {
  const query = filters.query.trim().toLowerCase();

  return rules.filter((rule) => {
    if (filters.status === 'active' && !rule.enabled) return false;
    if (filters.status === 'disabled' && rule.enabled) return false;
    if (filters.status === 'stale' && !isStale(rule, now)) return false;

    if (filters.categoryId === NO_CATEGORY) {
      if (rule.categoryId !== null) return false;
    } else if (
      filters.categoryId !== null &&
      rule.categoryId !== filters.categoryId
    ) {
      return false;
    }

    return !query || searchText(rule, reference).includes(query);
  });
}

export interface CategoryOption {
  value: string;
  label: string;
  group?: string;
}

/**
 * YNAB categories that at least one rule files into (with how many), grouped
 * by category group, plus a "No category" row when approve-only rules exist.
 * Ids missing from the reference (deleted categories) keep their id as label.
 */
export function categoryOptions(
  rules: FilterSelectionListItem[],
  reference: YnabReference | null,
): CategoryOption[] {
  const counts = new Map<string, number>();
  let none = 0;

  for (const rule of rules) {
    if (rule.categoryId === null) none++;
    else counts.set(rule.categoryId, (counts.get(rule.categoryId) ?? 0) + 1);
  }

  const options: CategoryOption[] = [...counts].map(([id, count]) => {
    const category = reference?.categories.find((c) => c.id === id);

    return {
      value: id,
      label: `${category?.name ?? id} (${count})`,
      group: category?.groupName,
    };
  });

  options.sort(
    (a, b) =>
      (a.group ?? '').localeCompare(b.group ?? '') ||
      a.label.localeCompare(b.label),
  );

  if (none > 0) {
    options.push({
      value: NO_CATEGORY,
      label: `No category, approve only (${none})`,
    });
  }

  return options;
}

const time = (iso: string | null): number =>
  iso === null ? Number.NEGATIVE_INFINITY : new Date(iso).getTime();

/** New sorted copy. Never-applied rules count as the oldest application. */
export function sortRules(
  rules: FilterSelectionListItem[],
  key: SortKey,
): FilterSelectionListItem[] {
  const byName = (a: FilterSelectionListItem, b: FilterSelectionListItem) =>
    a.name.localeCompare(b.name);
  const compare: Record<
    SortKey,
    (a: FilterSelectionListItem, b: FilterSelectionListItem) => number
  > = {
    updated: (a, b) => time(b.updatedAt) - time(a.updatedAt),
    'applied-recent': (a, b) =>
      cmp(time(b.lastAppliedAt), time(a.lastAppliedAt)),
    'applied-oldest': (a, b) =>
      cmp(time(a.lastAppliedAt), time(b.lastAppliedAt)),
    name: byName,
  };

  return [...rules].sort((a, b) => compare[key](a, b) || byName(a, b));
}

// `-Infinity - -Infinity` is NaN, so compare explicitly.
const cmp = (a: number, b: number): number => (a === b ? 0 : a < b ? -1 : 1);

export interface Page<T> {
  rows: T[];
  page: number;
  totalPages: number;
  /** 1-based inclusive range shown; 0/0 when empty. */
  from: number;
  to: number;
  total: number;
}

/** Clamps `page` into range so a shrinking list never shows an empty page. */
export function paginate<T>(
  rows: T[],
  page: number,
  pageSize: number = PAGE_SIZE,
): Page<T> {
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = (current - 1) * pageSize;
  const slice = rows.slice(start, start + pageSize);

  return {
    rows: slice,
    page: current,
    totalPages,
    from: slice.length === 0 ? 0 : start + 1,
    to: start + slice.length,
    total: rows.length,
  };
}
