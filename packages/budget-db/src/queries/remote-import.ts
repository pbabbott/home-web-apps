import { and, asc, gt, or, sql } from 'drizzle-orm';
import type { Database } from '../client';
import {
  budgetFilterSelectionAudit,
  budgetFilterSelections,
  type BudgetFilterSelection,
  type BudgetFilterSelectionAudit,
} from '../schema/budget-filter-selections';
import {
  ynabRawResponses,
  type YnabRawResponse,
} from '../schema/ynab-raw-responses';
import { ynabSyncState, type YnabSyncState } from '../schema/ynab-sync-state';

/**
 * Helpers for the remote -> local clone (`local:pull-remote` in budget-api).
 * Export reads from the remote's database; import writes verbatim rows into a
 * LOCAL database, keeping ids so cross-references (the transform watermark,
 * audit rows pointing at rules) stay valid.
 */

const IMPORT_CHUNK = 50;

const chunks = <T>(rows: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));

  return out;
};

/** Opaque keyset cursor over (fetched_at, id). */
export const encodeRawExportCursor = (
  row: Pick<YnabRawResponse, 'fetchedAt' | 'id'>,
): string => `${row.fetchedAt.toISOString()}|${row.id}`;

const decodeRawExportCursor = (cursor: string) => {
  const [fetchedAt, id] = cursor.split('|');
  const date = new Date(fetchedAt);
  if (!id || Number.isNaN(date.getTime())) {
    throw new Error('invalid raw export cursor');
  }

  return { fetchedAt: date, id };
};

export type ExportYnabRawResponsesOptions = {
  after?: string;
  limit: number;
};

/**
 * Full rows including payloads, oldest first, so replaying them folds in the
 * original order. Pass the last row's `encodeRawExportCursor` as `after`.
 */
export const exportYnabRawResponses = async (
  db: Database,
  { after, limit }: ExportYnabRawResponsesOptions,
): Promise<YnabRawResponse[]> => {
  const cursor = after ? decodeRawExportCursor(after) : undefined;
  // Postgres keeps microseconds, a JS Date (and so the cursor) only
  // milliseconds. Order and compare at millisecond precision so the two agree
  // and a page boundary can neither repeat nor skip a row.
  const fetchedAtMs = sql`date_trunc('milliseconds', ${ynabRawResponses.fetchedAt})`;

  return db
    .select()
    .from(ynabRawResponses)
    .where(
      cursor
        ? or(
            sql`${fetchedAtMs} > ${cursor.fetchedAt}`,
            and(
              sql`${fetchedAtMs} = ${cursor.fetchedAt}`,
              gt(ynabRawResponses.id, cursor.id),
            ),
          )
        : undefined,
    )
    .orderBy(asc(fetchedAtMs), asc(ynabRawResponses.id))
    .limit(limit);
};

/** Raw rows are append-only and keep the remote id; re-runs skip existing ids. */
export const importYnabRawResponses = async (
  db: Database,
  rows: YnabRawResponse[],
): Promise<void> => {
  for (const chunk of chunks(rows, IMPORT_CHUNK)) {
    await db.insert(ynabRawResponses).values(chunk).onConflictDoNothing();
  }
};

export const importYnabSyncState = async (
  db: Database,
  rows: YnabSyncState[],
): Promise<void> => {
  for (const row of rows) {
    await db
      .insert(ynabSyncState)
      .values(row)
      .onConflictDoUpdate({
        target: [ynabSyncState.planId, ynabSyncState.endpoint],
        set: {
          serverKnowledge: row.serverKnowledge,
          lastSyncedAt: row.lastSyncedAt,
        },
      });
  }
};

/** Upsert by id so audit rows keep pointing at their rule. */
export const importFilterSelections = async (
  db: Database,
  rows: BudgetFilterSelection[],
): Promise<void> => {
  for (const row of rows) {
    const set: Partial<BudgetFilterSelection> = { ...row };
    delete set.id;
    await db
      .insert(budgetFilterSelections)
      .values(row)
      .onConflictDoUpdate({ target: budgetFilterSelections.id, set });
  }
};

export const importFilterAuditEntries = async (
  db: Database,
  rows: BudgetFilterSelectionAudit[],
): Promise<void> => {
  for (const chunk of chunks(rows, IMPORT_CHUNK)) {
    await db
      .insert(budgetFilterSelectionAudit)
      .values(chunk)
      .onConflictDoNothing();
  }
};

export const countYnabRawResponses = async (db: Database): Promise<number> => {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(ynabRawResponses);

  return row.count;
};
