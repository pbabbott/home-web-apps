import type { Candidate, CandidateConfidence } from '../lib/budget-api';
import { formatUnits } from '../lib/budget-display';

export const confidenceColor: Record<
  CandidateConfidence,
  'success' | 'warning' | 'secondary'
> = { high: 'success', medium: 'warning', low: 'secondary' };

/** Bar fill classes per confidence, for the monthly pattern bars. */
export const confidenceFill: Record<CandidateConfidence, string> = {
  high: 'fill-success-500',
  medium: 'fill-warning-500',
  low: 'fill-secondary-500',
};

export const RANGE_OPTIONS = [
  { months: 3, label: 'Last 3 months' },
  { months: 6, label: 'Last 6 months' },
  { months: 12, label: 'Last 12 months' },
  { months: 24, label: 'Last 24 months' },
] as const;

export const DEFAULT_RANGE_MONTHS = 12;

export function amountLabel(c: Candidate): string {
  const lo = formatUnits(c.amountMin);
  const hi = formatUnits(c.amountMax);

  return lo === hi ? lo : `${lo} to ${hi}`;
}

/** Link to the rule editor, prefilled from the candidate. */
export function createRuleHref(c: Candidate): string {
  const params = new URLSearchParams({ name: c.payeeName });

  if (c.payeeId) {
    params.set('payeeId', c.payeeId);
  } else if (c.commonPrefix) {
    params.set('matchType', 'starts_with');
    params.set('pattern', c.commonPrefix);
  } else {
    params.set('matchType', 'equals');
    params.set('pattern', c.payeeName);
  }

  if (c.categoryId) params.set('categoryId', c.categoryId);

  if (c.suggestedAmountMin !== null && c.suggestedAmountMax !== null) {
    params.set('amountMin', String(c.suggestedAmountMin));
    params.set('amountMax', String(c.suggestedAmountMax));
  }

  return `/budget/filters/new?${params.toString()}`;
}

/** `+20.0` / `-10.0` */
export function formatPoints(points: number): string {
  return `${points < 0 ? '-' : '+'}${Math.abs(points).toFixed(1)}`;
}

export type CandidateFilters = {
  confidence: Record<CandidateConfidence, boolean>;
  /** null = all categories */
  category: string | null;
};

export const ALL_CONFIDENCE: CandidateFilters['confidence'] = {
  high: true,
  medium: true,
  low: true,
};

export function filterCandidates(
  candidates: Candidate[],
  filters: CandidateFilters,
): Candidate[] {
  return candidates.filter(
    (c) =>
      filters.confidence[c.confidence] &&
      (filters.category === null ||
        (c.categoryName ?? NO_CATEGORY_LABEL) === filters.category),
  );
}

export const NO_CATEGORY_LABEL = 'No category history';

export function categoryOptions(candidates: Candidate[]): string[] {
  return [
    ...new Set(candidates.map((c) => c.categoryName ?? NO_CATEGORY_LABEL)),
  ].sort((a, b) => a.localeCompare(b));
}

export type CandidateStats = {
  total: number;
  high: number;
  wouldFix: number;
  /** Transactions the candidates are built from. */
  reviewed: number;
  /** Sum of per-month counts across candidates, oldest first. */
  trend: number[];
};

export function summarize(candidates: Candidate[]): CandidateStats {
  const byMonth = new Map<string, number>();

  for (const c of candidates) {
    for (const m of c.monthly) {
      byMonth.set(m.month, (byMonth.get(m.month) ?? 0) + m.count);
    }
  }

  return {
    total: candidates.length,
    high: candidates.filter((c) => c.confidence === 'high').length,
    wouldFix: candidates.reduce((n, c) => n + c.wouldFixCount, 0),
    reviewed: candidates.reduce((n, c) => n + c.transactionCount, 0),
    trend: [...byMonth.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, n]) => n),
  };
}

/** `YYYY-MM` -> `Jan` */
export function monthShort(month: string): string {
  const [y, m] = month.split('-').map(Number);

  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en-US', {
    month: 'short',
    timeZone: 'UTC',
  });
}

/** Average absolute spend per month over the candidate's visible months. */
export function avgPerMonth(c: Candidate): number {
  if (c.monthly.length === 0) return 0;

  return c.monthly.reduce((n, m) => n + m.total, 0) / c.monthly.length;
}

/** Tailwind classes per confidence (static strings so Tailwind keeps them). */
export const confidenceTone: Record<
  CandidateConfidence,
  { edge: string; text: string; bar: string; glow: string }
> = {
  high: {
    edge: 'border-l-success-500',
    text: 'text-success-400',
    bar: 'bg-success-500',
    glow: 'shadow-[0_0_24px_-8px_var(--color-success-500)]',
  },
  medium: {
    edge: 'border-l-warning-500',
    text: 'text-warning-400',
    bar: 'bg-warning-500',
    glow: '',
  },
  low: {
    edge: 'border-l-secondary-500',
    text: 'text-secondary-400',
    bar: 'bg-secondary-500',
    glow: '',
  },
};
