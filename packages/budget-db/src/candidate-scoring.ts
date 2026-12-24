import type { PayeeMatchType } from './schema/budget-filter-selections';

/** One transaction as read from `ynab_transactions_enriched`. */
export type CandidateSourceRow = {
  payeeId: string | null;
  payeeName: string | null;
  /** `YYYY-MM-DD` */
  date: string;
  /** Signed units (outflows negative), not milliunits. */
  amountUnits: number;
  approved: boolean;
  categoryId: string | null;
  categoryName: string | null;
};

/** The parts of a rule needed to tell whether a payee is already covered. */
export type CoverageRule = {
  enabled: boolean;
  payeeId: string | null;
  payeeMatchType: PayeeMatchType | null;
  payeePattern: string | null;
};

export type CandidateConfidence = 'high' | 'medium' | 'low';

export type ScoreSignalId =
  | 'consistency'
  | 'volume'
  | 'cadence'
  | 'amount'
  | 'date'
  | 'drift';

/** One itemised line of a candidate's score. Lines sum to `score`. */
export type ScoreLine = {
  id: ScoreSignalId;
  label: string;
  /** Signed: penalties are negative. */
  points: number;
  /** Largest magnitude this line can take (0 for the cap line). */
  max: number;
  detail: string;
};

export type MonthBucket = {
  /** `YYYY-MM` */
  month: string;
  count: number;
  /** Sum of absolute amounts. */
  total: number;
};

export type CategoryMixEntry = {
  categoryName: string;
  count: number;
  /** True when these rows sit outside the proposal's amount band. */
  excluded: boolean;
};

/**
 * How a transaction relates to a proposal:
 * - `included`: evidence the score is built on
 * - `outlier`: same category, but amount too far from the typical band
 * - `other_category`: approved under a different category
 * - `would_fix`: un-approved (or uncategorized) and inside the rule's reach
 * - `unmatched`: not categorized evidence and outside the amount band
 */
export type CandidateTxnStatus =
  | 'included'
  | 'outlier'
  | 'other_category'
  | 'would_fix'
  | 'unmatched';

export type CandidateTransaction = {
  date: string;
  payeeName: string;
  amountUnits: number;
  categoryName: string | null;
  approved: boolean;
  status: CandidateTxnStatus;
};

export type Candidate = {
  /** `<normalized payee>::<categoryId | none>`; one per proposal. */
  key: string;
  /** Display name: the most common raw payee name in the group. */
  payeeName: string;
  /** Distinct raw payee names merged into this group. */
  payeeNames: string[];
  /** Set only when the group is a single YNAB payee. */
  payeeId: string | null;
  /** Longest common prefix of the names, for a `starts_with` rule. */
  commonPrefix: string;
  /** The category the rule would apply; null when there is no history. */
  categoryId: string | null;
  categoryName: string | null;
  score: number;
  confidence: CandidateConfidence;
  breakdown: ScoreLine[];
  /** Evidence transactions (approved, in this category, outliers removed). */
  evidenceCount: number;
  /** Same-category transactions dropped as amount outliers. */
  outlierCount: number;
  /** All transactions in the payee group inside the amount band. */
  transactionCount: number;
  /** Un-approved transactions in the band. */
  unapprovedCount: number;
  /** Un-approved rows in the band a rule would categorize and/or approve. */
  wouldFixCount: number;
  lastDate: string;
  /** e.g. `~4th monthly` */
  schedule: string;
  anchorDay: number;
  amountMin: number;
  amountMax: number;
  amountMean: number;
  /** Coefficient of variation of absolute amounts. */
  amountCv: number;
  /**
   * Signed band to put on the rule, or null when the payee-wide range is
   * fine (no amount filter needed).
   */
  suggestedAmountMin: number | null;
  suggestedAmountMax: number | null;
  monthly: MonthBucket[];
  categoryMix: CategoryMixEntry[];
  /** Every transaction in the payee group, newest first, with its role. */
  transactions: CandidateTransaction[];
  coveredByRule: boolean;
  /** Short human-readable facts, derived from the breakdown. */
  reasons: string[];
};

export const MIN_TRANSACTIONS = 3;
export const DATE_TOLERANCE_DAYS = 3;
export const HIGH_CONFIDENCE_SCORE = 75;
export const MEDIUM_CONFIDENCE_SCORE = 50;

/** Maximum points per positive signal; they sum to 100. */
export const SCORE_MAX = {
  consistency: 55,
  volume: 15,
  cadence: 10,
  amount: 10,
  date: 10,
} as const;

export const DRIFT_PENALTY = 10;
/**
 * Without category history only recurrence can be judged, so those signals
 * count 1.5x. The best possible score is then 67.5: never "high".
 */
export const NO_CATEGORY_SCALE = 1.5;

const AVG_MONTH_DAYS = 30.4;
/** Amount stability decays gently: seasonal bills legitimately swing. */
const CV_DECAY = 3;
const VOLUME_FULL_AT = 5;
const CONSISTENCY_FULL_AT = 3;
/** Amounts further than this ratio from the median are outliers. */
const OUTLIER_RATIO = 2.5;
const BAND_PAD = 0.2;
const MONTHLY_BUCKETS = 12;

/**
 * Reduces bank-style payee names to a key shared by logical duplicates, e.g.
 * `Royal Credit Uni CK-WTH PPD ID: 291880411` and
 * `Royal Credit Uni SAV-WTH PPD ID: 291880411` -> `royal credit uni`.
 */
export const normalizePayee = (name: string): string =>
  name
    .toLowerCase()
    .replace(/\bppd\s*id:?\s*\w*/g, ' ')
    .replace(/\b(ck|sav|chk|sv)[-\s]?(wth|dep)\b/g, ' ')
    .replace(/#\s*\d+/g, ' ')
    .replace(/\b\d{3,}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const round = (n: number, places = 3): number => {
  const f = 10 ** places;

  return Math.round(n * f) / f;
};

const mean = (xs: number[]): number =>
  xs.reduce((a, b) => a + b, 0) / xs.length;

const median = (xs: number[]): number => {
  const sorted = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);

  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const stddev = (xs: number[]): number => {
  const m = mean(xs);

  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};

const circularDayDistance = (a: number, b: number): number => {
  const d = Math.abs(a - b);

  return Math.min(d, AVG_MONTH_DAYS - d);
};

const ordinal = (n: number): string => {
  const mod100 = n % 100;

  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;

  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
};

const parseDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);

  return { year: y, month: m, day: d, monthIndex: y * 12 + (m - 1) };
};

/** Day of month that minimizes total circular distance to all `days`. */
export const anchorDay = (days: number[]): number => {
  let best = 1;
  let bestCost = Infinity;

  for (let candidate = 1; candidate <= 31; candidate++) {
    const cost = days.reduce(
      (sum, d) => sum + circularDayDistance(candidate, d),
      0,
    );

    if (cost < bestCost) {
      bestCost = cost;
      best = candidate;
    }
  }

  return best;
};

/**
 * Day-of-month regularity (share within a few days of the anchor, so weekend
 * slides are fine) and monthly cadence (misses when months are skipped, and
 * when several land in one month). Both 0-1.
 */
export const scoreDates = (
  dates: string[],
): {
  anchor: number;
  withinShare: number;
  cadence: number;
  months: number;
  span: number;
} => {
  const parsed = dates.map(parseDate);
  const days = parsed.map((p) => p.day);
  const anchor = anchorDay(days);
  const within = days.filter(
    (d) => circularDayDistance(anchor, d) <= DATE_TOLERANCE_DAYS,
  ).length;
  const monthIndexes = parsed.map((p) => p.monthIndex);
  const months = new Set(monthIndexes).size;
  const span = Math.max(...monthIndexes) - Math.min(...monthIndexes) + 1;

  return {
    anchor,
    withinShare: within / days.length,
    cadence: (months / span) * (months / days.length),
    months,
    span,
  };
};

/**
 * 0-1 from the coefficient of variation of absolute amounts:
 * identical -> 1, a few cents of drift -> ~1, +-30% -> ~0.4.
 */
export const scoreAmounts = (
  amounts: number[],
): { score: number; cv: number; mean: number } => {
  const abs = amounts.map(Math.abs);
  const m = mean(abs);
  const cv = m === 0 ? 0 : stddev(abs) / m;

  return { score: Math.exp(-CV_DECAY * cv), cv, mean: m };
};

export const confidenceFor = (score: number): CandidateConfidence =>
  score >= HIGH_CONFIDENCE_SCORE
    ? 'high'
    : score >= MEDIUM_CONFIDENCE_SCORE
      ? 'medium'
      : 'low';

/**
 * Splits off amounts far from the median (a one-off 678 among ~200 bills).
 * Needs 4+ rows to judge, and never trims below the minimum group size.
 */
export const trimOutliers = <T extends { amountUnits: number }>(
  rows: T[],
): { kept: T[]; dropped: T[] } => {
  if (rows.length < 4) return { kept: rows, dropped: [] };

  const m = median(rows.map((r) => Math.abs(r.amountUnits)));
  const kept = rows.filter((r) => {
    const a = Math.abs(r.amountUnits);

    return a <= m * OUTLIER_RATIO && a >= m / OUTLIER_RATIO;
  });

  if (kept.length < MIN_TRANSACTIONS) return { kept: rows, dropped: [] };

  return { kept, dropped: rows.filter((r) => !kept.includes(r)) };
};

const commonPrefix = (names: string[]): string => {
  let prefix = names[0] ?? '';

  for (const name of names.slice(1)) {
    let i = 0;

    while (
      i < prefix.length &&
      i < name.length &&
      prefix[i].toLowerCase() === name[i].toLowerCase()
    ) {
      i++;
    }
    prefix = prefix.slice(0, i);
  }

  return prefix.trim();
};

const mostCommon = (values: string[]): string | null => {
  const counts = new Map<string, number>();

  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);

  let best: string | null = null;
  let bestCount = 0;

  for (const [v, c] of counts) {
    if (c > bestCount) {
      best = v;
      bestCount = c;
    }
  }

  return best;
};

const money = (n: number): string => n.toFixed(2);

const plural = (n: number, word: string): string =>
  `${n} ${word}${n === 1 ? '' : 's'}`;

const ruleCoversPayee = (
  rule: CoverageRule,
  payeeIds: Set<string>,
  names: string[],
): boolean => {
  if (!rule.enabled) return false;

  if (rule.payeeId != null) return payeeIds.has(rule.payeeId);

  if (rule.payeePattern != null) {
    const pattern = rule.payeePattern.toLowerCase();
    const type = rule.payeeMatchType ?? 'equals';

    return names.some((n) => {
      const name = n.toLowerCase();

      switch (type) {
        case 'starts_with':
          return name.startsWith(pattern);
        case 'contains':
          return name.includes(pattern);
        case 'ends_with':
          return name.endsWith(pattern);
        default:
          return name === pattern;
      }
    });
  }

  return false;
};

/** Month keys (`YYYY-MM`) from the latest row back, oldest first. */
const monthlyBuckets = (
  rows: Pick<CandidateSourceRow, 'date' | 'amountUnits'>[],
): MonthBucket[] => {
  if (rows.length === 0) return [];

  const byMonth = new Map<string, MonthBucket>();

  for (const r of rows) {
    const month = r.date.slice(0, 7);
    const bucket = byMonth.get(month) ?? { month, count: 0, total: 0 };

    bucket.count += 1;
    bucket.total += Math.abs(r.amountUnits);
    byMonth.set(month, bucket);
  }

  const months = [...byMonth.keys()].sort();
  const last = parseDate(`${months[months.length - 1]}-01`).monthIndex;
  const first = Math.max(
    parseDate(`${months[0]}-01`).monthIndex,
    last - MONTHLY_BUCKETS + 1,
  );
  const out: MonthBucket[] = [];

  for (let i = first; i <= last; i++) {
    const key = `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
    const b = byMonth.get(key);

    out.push(
      b
        ? { month: key, count: b.count, total: round(b.total, 2) }
        : { month: key, count: 0, total: 0 },
    );
  }

  return out;
};

type PayeeGroup = {
  key: string;
  rows: CandidateSourceRow[];
  names: string[];
  distinctNames: string[];
  payeeIds: Set<string>;
};

/** The signed amount range a proposal covers, padded a little each side. */
type Band = { sign: 1 | -1; lo: number; hi: number };

const bandOf = (kept: CandidateSourceRow[]): Band => {
  const abs = kept.map((r) => Math.abs(r.amountUnits));
  const negatives = kept.filter((r) => r.amountUnits < 0).length;

  return {
    sign: negatives * 2 >= kept.length ? -1 : 1,
    lo: Math.min(...abs) * (1 - BAND_PAD),
    hi: Math.max(...abs) * (1 + BAND_PAD),
  };
};

const inBand = (band: Band, r: CandidateSourceRow): boolean => {
  const a = Math.abs(r.amountUnits);

  return (
    (r.amountUnits < 0 ? -1 : 1) === band.sign && a >= band.lo && a <= band.hi
  );
};

type ProposalInput = {
  group: PayeeGroup;
  categoryId: string | null;
  categoryName: string | null;
  /** The rows the proposal is judged on (this category, or the whole payee). */
  evidence: CandidateSourceRow[];
  hasHistory: boolean;
};

const buildProposal = (
  { group, categoryId, categoryName, evidence, hasHistory }: ProposalInput,
  rules: CoverageRule[],
): Candidate => {
  const { kept, dropped } = trimOutliers(evidence);
  const band = bandOf(kept);
  const bandRows = group.rows.filter((r) => inBand(band, r));
  const dates = scoreDates(kept.map((r) => r.date));
  const amounts = scoreAmounts(kept.map((r) => r.amountUnits));
  const signed = kept.map((r) => r.amountUnits);

  // Other-category history inside the band counts against consistency; rows
  // far outside the band (the one-off 678) are a different thing entirely.
  const approvedCategorized = bandRows.filter(
    (r) => r.approved && r.categoryId != null,
  );
  const otherInBand = approvedCategorized.filter(
    (r) => r.categoryId !== categoryId,
  ).length;
  const consistencyDenominator = kept.length + otherInBand;
  const share = hasHistory ? kept.length / consistencyDenominator : 0;

  const raw = {
    consistency:
      SCORE_MAX.consistency *
      share *
      Math.min(1, kept.length / CONSISTENCY_FULL_AT),
    volume: SCORE_MAX.volume * Math.min(1, kept.length / VOLUME_FULL_AT),
    cadence: SCORE_MAX.cadence * dates.cadence,
    amount: SCORE_MAX.amount * amounts.score,
    date: SCORE_MAX.date * dates.withinShare,
  };
  const scale = hasHistory ? 1 : NO_CATEGORY_SCALE;
  const pts = (n: number): number => round(n * scale, 1);

  const breakdown: ScoreLine[] = [];

  if (hasHistory) {
    const other = otherInBand;

    breakdown.push({
      id: 'consistency',
      label: 'Category consistency',
      points: pts(raw.consistency),
      max: SCORE_MAX.consistency,
      detail:
        `Filed under ${categoryName} ${kept.length} of ${consistencyDenominator} times` +
        (other > 0 ? ` (${other} elsewhere in this amount range)` : '') +
        (kept.length < CONSISTENCY_FULL_AT
          ? `; ${CONSISTENCY_FULL_AT}+ gives full credit`
          : ''),
    });
  }

  breakdown.push(
    {
      id: 'volume',
      label: 'Volume',
      points: pts(raw.volume),
      max: round(SCORE_MAX.volume * scale, 1),
      detail: `${plural(kept.length, 'transaction')}; ${VOLUME_FULL_AT}+ gives full credit`,
    },
    {
      id: 'cadence',
      label: 'Recurring',
      points: pts(raw.cadence),
      max: round(SCORE_MAX.cadence * scale, 1),
      detail: `${plural(dates.months, 'month')} of ${dates.span} with a transaction, ${Math.round(dates.cadence * 100)}% one-per-month`,
    },
    {
      id: 'amount',
      label: 'Stable amount',
      points: pts(raw.amount),
      max: round(SCORE_MAX.amount * scale, 1),
      detail:
        Math.max(...signed) === Math.min(...signed)
          ? `Identical (${money(signed[0])})`
          : `Varies ${Math.round(amounts.cv * 100)}% (${money(Math.min(...signed))} to ${money(Math.max(...signed))})` +
            (dropped.length > 0
              ? `, ${plural(dropped.length, 'outlier')} excluded`
              : ''),
    },
    {
      id: 'date',
      label: 'Regular day',
      points: pts(raw.date),
      max: round(SCORE_MAX.date * scale, 1),
      detail: `${Math.round(dates.withinShare * 100)}% within ${DATE_TOLERANCE_DAYS} days of the ${ordinal(dates.anchor)}`,
    },
  );

  if (hasHistory) {
    const latest = [...approvedCategorized].sort((a, b) =>
      b.date.localeCompare(a.date),
    )[0];

    if (latest && latest.categoryId !== categoryId) {
      breakdown.push({
        id: 'drift',
        label: 'Recent change',
        points: -DRIFT_PENALTY,
        max: DRIFT_PENALTY,
        detail: `Latest transaction (${latest.date}) was filed as ${latest.categoryName ?? 'something else'}`,
      });
    }
  }

  const score = Math.min(
    100,
    Math.max(
      0,
      round(
        breakdown.reduce((a, l) => a + l.points, 0),
        1,
      ),
    ),
  );

  const widerThanBand =
    hasHistory &&
    group.rows.some(
      (r) => r.categoryId != null && r.approved && !inBand(band, r),
    );
  const bandMin = band.sign === -1 ? -band.hi : band.lo;
  const bandMax = band.sign === -1 ? -band.lo : band.hi;

  const categoryCounts = new Map<
    string,
    { count: number; excluded: boolean }
  >();

  for (const r of group.rows) {
    if (!(r.approved && r.categoryName)) continue;

    const excluded = !inBand(band, r) || dropped.includes(r);
    const k = `${r.categoryName}|${excluded}`;
    const entry = categoryCounts.get(k) ?? { count: 0, excluded };

    entry.count += 1;
    categoryCounts.set(k, entry);
  }

  const bucketRows = hasHistory
    ? bandRows.filter(
        (r) =>
          !dropped.includes(r) &&
          (r.categoryId === categoryId || r.categoryId == null),
      )
    : bandRows;

  const statusOf = (r: CandidateSourceRow): CandidateTxnStatus => {
    if (kept.includes(r)) return 'included';
    if (dropped.includes(r)) return 'outlier';
    if (r.approved && r.categoryId != null && r.categoryId !== categoryId)
      return 'other_category';
    if (
      !r.approved &&
      inBand(band, r) &&
      (r.categoryId == null || r.categoryId === categoryId)
    )
      return 'would_fix';

    return 'unmatched';
  };

  return {
    key: `${group.key}::${categoryId ?? 'none'}`,
    payeeName: mostCommon(group.names) ?? group.names[0],
    payeeNames: group.distinctNames,
    payeeId:
      group.payeeIds.size === 1 && group.distinctNames.length === 1
        ? [...group.payeeIds][0]
        : null,
    commonPrefix: commonPrefix(group.distinctNames),
    categoryId,
    categoryName,
    score,
    confidence: confidenceFor(score),
    breakdown,
    evidenceCount: kept.length,
    outlierCount: dropped.length,
    transactionCount: bandRows.length,
    unapprovedCount: bandRows.filter((r) => !r.approved).length,
    wouldFixCount: bandRows.filter(
      (r) =>
        !r.approved && (r.categoryId == null || r.categoryId === categoryId),
    ).length,
    lastDate: bandRows.map((r) => r.date).sort()[bandRows.length - 1],
    schedule: `~${ordinal(dates.anchor)} monthly`,
    anchorDay: dates.anchor,
    amountMin: Math.min(...signed),
    amountMax: Math.max(...signed),
    amountMean: round(amounts.mean, 2),
    amountCv: round(amounts.cv),
    suggestedAmountMin:
      widerThanBand || dropped.length > 0 ? round(bandMin, 2) : null,
    suggestedAmountMax:
      widerThanBand || dropped.length > 0 ? round(bandMax, 2) : null,
    monthly: monthlyBuckets(bucketRows),
    categoryMix: [...categoryCounts.entries()]
      .map(([k, v]) => ({
        categoryName: k.slice(0, k.lastIndexOf('|')),
        ...v,
      }))
      .sort(
        (a, b) => Number(a.excluded) - Number(b.excluded) || b.count - a.count,
      ),
    transactions: [...group.rows]
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((r) => ({
        date: r.date,
        payeeName: r.payeeName ?? '',
        amountUnits: r.amountUnits,
        categoryName: r.categoryName,
        approved: r.approved,
        status: statusOf(r),
      })),
    coveredByRule: rules.some((r) =>
      ruleCoversPayee(r, group.payeeIds, group.distinctNames),
    ),
    reasons: breakdown
      .filter((l) => l.points !== 0)
      .sort((a, b) => Math.abs(b.points) - Math.abs(a.points))
      .slice(0, 3)
      .map((l) => l.detail),
  };
};

/**
 * Groups transactions by logical payee, then proposes one rule per category
 * the payee has been filed under (3+ approved transactions each), scored with
 * an itemised breakdown. A payee that was never categorized gets a single
 * recurrence-only proposal. Sorted best first.
 */
export const scoreCandidates = (
  rows: CandidateSourceRow[],
  rules: CoverageRule[] = [],
): Candidate[] => {
  const groups = new Map<string, CandidateSourceRow[]>();

  for (const row of rows) {
    if (!row.payeeName) continue;

    const key = normalizePayee(row.payeeName);

    if (!key) continue;

    const group = groups.get(key) ?? [];

    group.push(row);
    groups.set(key, group);
  }

  const candidates: Candidate[] = [];

  for (const [key, groupRows] of groups) {
    const names = groupRows.map((r) => r.payeeName as string);
    const group: PayeeGroup = {
      key,
      rows: groupRows,
      names,
      distinctNames: [...new Set(names)],
      payeeIds: new Set(
        groupRows
          .map((r) => r.payeeId)
          .filter((id): id is string => id != null),
      ),
    };

    const history = groupRows.filter((r) => r.approved && r.categoryId != null);

    if (history.length === 0) {
      if (groupRows.length >= MIN_TRANSACTIONS) {
        candidates.push(
          buildProposal(
            {
              group,
              categoryId: null,
              categoryName: null,
              evidence: groupRows,
              hasHistory: false,
            },
            rules,
          ),
        );
      }
      continue;
    }

    const byCategory = new Map<string, CandidateSourceRow[]>();

    for (const r of history) {
      const list = byCategory.get(r.categoryId as string) ?? [];

      list.push(r);
      byCategory.set(r.categoryId as string, list);
    }

    for (const [categoryId, evidence] of byCategory) {
      if (evidence.length < MIN_TRANSACTIONS) continue;

      candidates.push(
        buildProposal(
          {
            group,
            categoryId,
            categoryName: evidence[0].categoryName,
            evidence,
            hasHistory: true,
          },
          rules,
        ),
      );
    }
  }

  return candidates.sort(
    (a, b) =>
      b.score - a.score ||
      b.wouldFixCount - a.wouldFixCount ||
      b.transactionCount - a.transactionCount,
  );
};
