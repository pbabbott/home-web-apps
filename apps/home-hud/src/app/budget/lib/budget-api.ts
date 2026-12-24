const BUDGET_API_URL = process.env.BUDGET_API_URL ?? 'http://localhost:4005';
const BUDGET_WORKER_URL =
  process.env.BUDGET_WORKER_URL ?? 'http://localhost:4006';

export type BudgetJobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface BudgetJob {
  id: string;
  operation: string;
  status: BudgetJobStatus;
  parameters: Record<string, unknown>;
  workerId: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  heartbeatAt: string | null;
  error: string | null;
  message: string | null;
  /** Shared by the jobs of one sync chain; null for jobs created before run ids. */
  runId: string | null;
}

export interface YnabSyncState {
  planId: string;
  endpoint: string;
  serverKnowledge: number;
  lastSyncedAt: string;
}

/** Metadata about a stored raw response. The payload itself is never exposed. */
export interface YnabRawResponseSummary {
  id: string;
  jobId: string | null;
  planId: string | null;
  endpoint: string;
  serverKnowledgeRequested: number | null;
  serverKnowledgeReturned: number | null;
  httpStatus: number;
  payloadBytes: number;
  payloadSha256: string;
  fetchedAt: string;
}

export interface YnabPlan {
  id: string;
  name: string;
}

/** One sync job's worth of stored responses. */
export interface YnabSyncRun {
  jobId: string | null;
  startedAt: string;
  responses: number;
  /** Full downloads (no cursor sent). */
  snapshots: number;
  /** Incremental requests (a cursor was sent). */
  deltas: number;
  totalBytes: number;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BUDGET_API_URL}${path}`, { cache: 'no-store' });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`budget-api GET ${path} returned ${res.status}: ${body}`);
  }

  return res.json();
}

export async function getJobs(): Promise<BudgetJob[]> {
  const data = await get<{ jobs: BudgetJob[] }>('/jobs');
  return data.jobs;
}

export const RUNS_PAGE_SIZE = 5;

/** One server-side page of sync runs (newest first), as returned by budget-api `/jobs/runs`. */
export interface RunsPage {
  /** The jobs of this page's runs, oldest first. */
  jobs: BudgetJob[];
  /** Total number of runs across all pages. */
  total: number;
  /** 1-based page number actually served (clamped to the last page). */
  page: number;
  pageSize: number;
}

interface RunsResponse {
  runs: { runId: string; jobs: BudgetJob[] }[];
  total: number;
}

export async function getRunsPage(
  page: number,
  pageSize = RUNS_PAGE_SIZE,
): Promise<RunsPage> {
  const fetchPage = (n: number) =>
    get<RunsResponse>(
      `/jobs/runs?limit=${pageSize}&offset=${(n - 1) * pageSize}`,
    );

  let served = Math.max(1, page);
  let data = await fetchPage(served);
  const lastPage = Math.max(1, Math.ceil(data.total / pageSize));

  // A stale or hand-edited ?runsPage past the end shows the last page, not an empty list.
  if (served > lastPage) {
    served = lastPage;
    data = await fetchPage(served);
  }

  return {
    jobs: data.runs.flatMap((r) => r.jobs),
    total: data.total,
    page: served,
    pageSize,
  };
}

export async function getSyncState(): Promise<YnabSyncState[]> {
  const data = await get<{ syncState: YnabSyncState[] }>('/ynab/sync-state');
  return data.syncState;
}

export async function getRawResponses(
  limit = 100,
): Promise<YnabRawResponseSummary[]> {
  const data = await get<{ rawResponses: YnabRawResponseSummary[] }>(
    `/ynab/raw-responses?limit=${limit}`,
  );
  return data.rawResponses;
}

export async function getPlans(): Promise<YnabPlan[]> {
  const data = await get<{ plans: YnabPlan[] }>('/ynab/plans');
  return data.plans;
}

export async function getSyncRuns(): Promise<YnabSyncRun[]> {
  const data = await get<{ syncRuns: YnabSyncRun[] }>('/ynab/sync-runs');
  return data.syncRuns;
}

export type PayeeMatchType =
  | 'equals'
  | 'starts_with'
  | 'contains'
  | 'ends_with';

export interface FilterSelection {
  id: string;
  name: string;
  enabled: boolean;
  planId: string;
  accountId: string | null;
  payeeId: string | null;
  payeeMatchType: PayeeMatchType | null;
  payeePattern: string | null;
  amountMinMilliunits: number | null;
  amountMaxMilliunits: number | null;
  categoryId: string | null;
  autoApprove: boolean;
  createdAt: string;
  updatedAt: string;
}

/** A rule as listed: with how many audited transactions point at it. */
export interface FilterSelectionListItem extends FilterSelection {
  auditEntryCount: number;
  auditAppliedCount: number;
  /** ISO time the rule last applied/confirmed a change; null if never. */
  lastAppliedAt: string | null;
  /** Transactions applied per UTC week, oldest first (52 entries). */
  weeklyApplied: number[];
}

/** Body for creating/replacing a rule; amounts are signed milliunits. */
export interface FilterSelectionInput {
  name: string;
  enabled: boolean;
  planId: string;
  accountId: string | null;
  payeeId: string | null;
  payeeMatchType: PayeeMatchType | null;
  payeePattern: string | null;
  amountMinMilliunits: number | null;
  amountMaxMilliunits: number | null;
  categoryId: string | null;
  autoApprove: boolean;
}

export interface FilterMatchRow {
  id: string;
  date: string;
  amountUnits: string;
  memo: string | null;
  approved: boolean;
  accountName: string | null;
  payeeName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryGroupName: string | null;
  isTransfer: boolean;
  isSplit: boolean;
}

export interface FilterPreview {
  matched: number;
  actionable: number;
  rows: FilterMatchRow[];
  truncated: boolean;
}

export interface FilterAuditEntry {
  id: string;
  appliedAt: string;
  jobId: string | null;
  filterSelectionId: string | null;
  ruleName: string;
  ruleDescription: string;
  planId: string;
  transactionId: string;
  transactionDate: string;
  transactionAmount: number;
  accountName: string | null;
  payeeName: string | null;
  action: 'categorize' | 'approve';
  fromValue: string | null;
  toValue: string | null;
  status: 'applied' | 'skipped_conflict' | 'unchanged' | 'failed';
  error: string | null;
}

export interface YnabReference {
  accounts: { id: string; name: string; closed: boolean }[];
  payees: { id: string; name: string }[];
  categories: {
    id: string;
    name: string;
    groupName: string;
    hidden: boolean;
  }[];
}

export async function getFilterSelections(): Promise<
  FilterSelectionListItem[]
> {
  const data = await get<{ filterSelections: FilterSelectionListItem[] }>(
    '/filter-selections',
  );
  return data.filterSelections;
}

export async function getFilterSelection(id: string): Promise<FilterSelection> {
  return get<FilterSelection>(`/filter-selections/${id}`);
}

const AUDIT_PAGE_SIZE = 500; // budget-api's per-request maximum
/** Safety cap on rows loaded into the page; the log is append-only. */
export const AUDIT_MAX_ROWS = 5000;

export interface FilterAuditLoad {
  entries: FilterAuditEntry[];
  /** True if the log has more rows than were loaded (older history missing). */
  truncated: boolean;
}

/**
 * Pages through a newest-first list until a short page, or `maxRows`. Loading
 * everything (rather than one fixed window) keeps the client-side grouping,
 * filtering and paging honest: no event is cut in half at a window edge.
 */
export async function collectAuditPages(
  fetchPage: (limit: number, offset: number) => Promise<FilterAuditEntry[]>,
  maxRows = AUDIT_MAX_ROWS,
  pageSize = AUDIT_PAGE_SIZE,
): Promise<FilterAuditLoad> {
  const entries: FilterAuditEntry[] = [];
  while (entries.length < maxRows) {
    const limit = Math.min(pageSize, maxRows - entries.length);
    const page = await fetchPage(limit, entries.length);
    entries.push(...page);
    if (page.length < limit) return { entries, truncated: false };
  }

  // Hit the cap exactly: there is more only if one more row exists.
  const [extra] = await fetchPage(1, entries.length);

  return { entries, truncated: extra !== undefined };
}

export async function getAllFilterAudit(): Promise<FilterAuditLoad> {
  return collectAuditPages(async (limit, offset) => {
    const data = await get<{ entries: FilterAuditEntry[] }>(
      `/filter-selections/audit?limit=${limit}&offset=${offset}`,
    );

    return data.entries;
  });
}

export async function getYnabReference(planId: string): Promise<YnabReference> {
  return get<YnabReference>(
    `/ynab/reference?planId=${encodeURIComponent(planId)}`,
  );
}

export type CandidateConfidence = 'high' | 'medium' | 'low';

export type ScoreSignalId =
  | 'consistency'
  | 'volume'
  | 'cadence'
  | 'amount'
  | 'date'
  | 'drift';

/** One itemised line of a candidate's score; lines sum to `score`. */
export interface ScoreLine {
  id: ScoreSignalId;
  label: string;
  /** Signed: penalties are negative. */
  points: number;
  max: number;
  detail: string;
}

export interface MonthBucket {
  /** `YYYY-MM` */
  month: string;
  count: number;
  total: number;
}

export interface CategoryMixEntry {
  categoryName: string;
  count: number;
  /** Outside the proposal's amount band (e.g. a one-off). */
  excluded: boolean;
}

export type CandidateTxnStatus =
  | 'included'
  | 'outlier'
  | 'other_category'
  | 'would_fix'
  | 'unmatched';

export interface CandidateTransaction {
  date: string;
  payeeName: string;
  amountUnits: number;
  categoryName: string | null;
  approved: boolean;
  status: CandidateTxnStatus;
}

export interface Candidate {
  /** One per payee and category. */
  key: string;
  payeeName: string;
  payeeNames: string[];
  /** Set only when the group is a single YNAB payee. */
  payeeId: string | null;
  commonPrefix: string;
  categoryId: string | null;
  categoryName: string | null;
  score: number;
  confidence: CandidateConfidence;
  breakdown: ScoreLine[];
  evidenceCount: number;
  outlierCount: number;
  transactionCount: number;
  unapprovedCount: number;
  wouldFixCount: number;
  lastDate: string;
  schedule: string;
  anchorDay: number;
  amountMin: number;
  amountMax: number;
  amountMean: number;
  amountCv: number;
  suggestedAmountMin: number | null;
  suggestedAmountMax: number | null;
  monthly: MonthBucket[];
  categoryMix: CategoryMixEntry[];
  /** Every transaction in the payee group, newest first, with its role. */
  transactions: CandidateTransaction[];
  coveredByRule: boolean;
  reasons: string[];
}

export async function getCandidates(
  planId: string,
  options: {
    unapprovedOnly: boolean;
    includeCovered: boolean;
    sinceMonths?: number;
  },
): Promise<Candidate[]> {
  const query = new URLSearchParams({
    planId,
    unapprovedOnly: String(options.unapprovedOnly),
    includeCovered: String(options.includeCovered),
  });

  if (options.sinceMonths)
    query.set('sinceMonths', String(options.sinceMonths));

  const data = await get<{ candidates: Candidate[] }>(
    `/candidates?${query.toString()}`,
  );
  return data.candidates;
}

/** True when budget-worker answers `/readyz` (HTTP up, database reachable). */
export async function getWorkerReady(): Promise<boolean> {
  try {
    const res = await fetch(`${BUDGET_WORKER_URL}/readyz`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    });

    return res.ok;
  } catch (err) {
    console.error('budget-worker readiness check failed:', err);
    return false;
  }
}
