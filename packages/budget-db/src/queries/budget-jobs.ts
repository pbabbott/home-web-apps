import { randomUUID } from 'node:crypto';
import { desc, eq, inArray, sql } from 'drizzle-orm';
import type { Database } from '../client';
import {
  budgetJobs,
  type NewBudgetJob,
  type BudgetJob,
  type BudgetJobStatus,
} from '../schema/budget-jobs';

export type CreateBudgetJobInput = Pick<
  NewBudgetJob,
  'operation' | 'parameters'
> & {
  /** Run the new job belongs to; omit to start a new run (runId = job id). */
  runId?: string | null;
};

export const createBudgetJob = async (
  db: Database,
  input: CreateBudgetJobInput,
): Promise<BudgetJob> => {
  const id = randomUUID();
  const [job] = await db
    .insert(budgetJobs)
    .values({ ...input, id, runId: input.runId ?? id })
    .returning();

  return job;
};

export const getBudgetJobById = async (
  db: Database,
  id: string,
): Promise<BudgetJob | undefined> => {
  const [job] = await db.select().from(budgetJobs).where(eq(budgetJobs.id, id));

  return job;
};

export type ListBudgetJobsOptions = {
  status?: BudgetJobStatus;
};

const LIST_BUDGET_JOBS_LIMIT = 100;

export const listBudgetJobs = async (
  db: Database,
  options: ListBudgetJobsOptions = {},
): Promise<BudgetJob[]> => {
  return db
    .select()
    .from(budgetJobs)
    .where(options.status ? eq(budgetJobs.status, options.status) : undefined)
    .orderBy(desc(budgetJobs.createdAt))
    .limit(LIST_BUDGET_JOBS_LIMIT);
};

/** Jobs that make up a sync run (the /budget/sync page); others (e.g. `hello`) are not runs. */
export const SYNC_RUN_OPERATIONS = [
  'ynab_sync',
  'ynab_transform',
  'apply_filter_selections',
];

export type BudgetRun = {
  /** Shared run id; a job created before run ids existed is its own run (its id). */
  runId: string;
  /** The run's jobs, oldest first. */
  jobs: BudgetJob[];
};

export type ListBudgetRunsOptions = {
  limit: number;
  offset?: number;
};

// Jobs created before `run_id` existed have it null and count as a run of one.
const runKey = sql<string>`coalesce(${budgetJobs.runId}, ${budgetJobs.id})`;

/**
 * One page of sync runs, newest first (by the run's earliest job), each with all of
 * its jobs, plus the total number of runs so callers can paginate.
 */
export const listBudgetRuns = async (
  db: Database,
  { limit, offset = 0 }: ListBudgetRunsOptions,
): Promise<{ runs: BudgetRun[]; total: number }> => {
  const inScope = inArray(budgetJobs.operation, SYNC_RUN_OPERATIONS);
  const startedAt = sql`min(${budgetJobs.createdAt})`;

  const [page, [counted]] = await Promise.all([
    db
      .select({ runId: sql<string>`${runKey}`.as('run_key') })
      .from(budgetJobs)
      .where(inScope)
      .groupBy(runKey)
      // Tie-break on the key so pages stay stable when runs start in the same instant.
      .orderBy(desc(startedAt), desc(runKey))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: sql<number>`count(distinct ${runKey})::int` })
      .from(budgetJobs)
      .where(inScope),
  ]);

  if (page.length === 0) return { runs: [], total: counted.total };

  const jobs = await db
    .select()
    .from(budgetJobs)
    .where(
      sql`${inScope} and ${runKey} in (${sql.join(
        page.map((r) => sql`${r.runId}::uuid`),
        sql`, `,
      )})`,
    )
    .orderBy(budgetJobs.createdAt);

  const byRun = new Map<string, BudgetJob[]>();

  for (const job of jobs) {
    const key = job.runId ?? job.id;

    byRun.set(key, [...(byRun.get(key) ?? []), job]);
  }

  return {
    runs: page.map(({ runId }) => ({ runId, jobs: byRun.get(runId) ?? [] })),
    total: counted.total,
  };
};

/**
 * Atomically claims the oldest pending job for `workerId`. Uses
 * `FOR UPDATE SKIP LOCKED` inside a transaction so concurrent workers never
 * claim the same row: each competing transaction just skips rows already
 * locked by another claim in flight, instead of blocking on them.
 */
export const claimNextBudgetJob = async (
  db: Database,
  workerId: string,
): Promise<BudgetJob | undefined> => {
  return db.transaction(async (tx) => {
    const [next] = await tx
      .select({ id: budgetJobs.id })
      .from(budgetJobs)
      .where(eq(budgetJobs.status, 'pending'))
      .orderBy(budgetJobs.createdAt)
      .limit(1)
      .for('update', { skipLocked: true });

    if (!next) return undefined;

    const [job] = await tx
      .update(budgetJobs)
      .set({
        status: 'processing',
        workerId,
        startedAt: new Date(),
        heartbeatAt: new Date(),
      })
      .where(eq(budgetJobs.id, next.id))
      .returning();

    return job;
  });
};

export const heartbeatBudgetJob = async (
  db: Database,
  id: string,
): Promise<void> => {
  await db
    .update(budgetJobs)
    .set({ heartbeatAt: new Date() })
    .where(eq(budgetJobs.id, id));
};

export const completeBudgetJob = async (
  db: Database,
  id: string,
  message: string,
): Promise<BudgetJob> => {
  const [job] = await db
    .update(budgetJobs)
    .set({ status: 'completed', completedAt: new Date(), message })
    .where(eq(budgetJobs.id, id))
    .returning();

  return job;
};

export const failBudgetJob = async (
  db: Database,
  id: string,
  error: string,
): Promise<BudgetJob> => {
  const [job] = await db
    .update(budgetJobs)
    .set({ status: 'failed', completedAt: new Date(), error })
    .where(eq(budgetJobs.id, id))
    .returning();

  return job;
};
