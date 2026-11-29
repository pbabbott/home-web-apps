import 'reflect-metadata';
import * as dotenv from 'dotenv';
import {
  closeDb,
  createBudgetJob,
  importFilterAuditEntries,
  importFilterSelections,
  importYnabRawResponses,
  importYnabSyncState,
  runMigrationsWithLock,
  type BudgetFilterSelection,
  type BudgetFilterSelectionAudit,
  type YnabRawResponse,
  type YnabSyncState,
} from '@abbottland/budget-db';
import { config, initConfig } from '../config';
import { db } from '../db';
import { assertDatabaseIsLocal, initLocalDb } from './local-only';

/**
 * ONE WAY ONLY: remote -> local. Reads (GET only) from a remote budget-api —
 * e.g. production — and writes into the LOCAL database; `assertDatabaseIsLocal`
 * refuses to run if POSTGRES_HOST is not this machine.
 *
 * Copies the source-of-truth tables: the raw YNAB responses (append-only, ids
 * kept), the delta cursors, the saved filter rules and their audit log. The
 * typed tables are derived from raw, so rather than copying them this queues
 * a `ynab_transform` job locally; budget-worker folds the raw rows (no YNAB
 * calls). Everything is an upsert / insert-if-missing: re-running refreshes
 * and never deletes local-only rows.
 */
const DEFAULT_REMOTE_URL = 'https://budget-api.local.abbottland.io';

const RAW_PAGE_SIZE = 20;
const AUDIT_PAGE_SIZE = 500;

async function fetchRemoteJson<T>(url: string): Promise<T> {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(
      `GET ${url} failed: ${response.status} ${response.statusText}`,
    );
  }

  return (await response.json()) as T;
}

/** JSON carries timestamps as strings; the DB layer wants Dates. */
function reviveDates<T extends object>(row: T, fields: (keyof T)[]): T {
  const revived = { ...row };
  for (const field of fields) {
    const value = revived[field];
    if (typeof value === 'string') {
      revived[field] = new Date(value) as T[keyof T];
    }
  }

  return revived;
}

/** Returns false when the remote predates the export endpoint (404). */
async function pullRawResponses(remoteUrl: string): Promise<boolean> {
  let count = 0;
  let after: string | undefined;
  for (;;) {
    const query = new URLSearchParams({ limit: String(RAW_PAGE_SIZE) });
    if (after) query.set('after', after);

    const url = `${remoteUrl}/ynab/raw-responses/export?${query}`;
    if (count === 0) {
      // Probe the first page: a remote that predates the endpoint answers 404,
      // which is not worth failing the rest of the sync for.
      const probe = await fetch(url);
      if (probe.status === 404) {
        console.warn(
          '  ! remote has no /ynab/raw-responses/export yet (deploy it first); skipping raw responses',
        );

        return false;
      }
    }

    const { rawResponses, next } = await fetchRemoteJson<{
      rawResponses: YnabRawResponse[];
      next: string | null;
    }>(url);

    await importYnabRawResponses(
      db,
      rawResponses.map((row) => reviveDates(row, ['fetchedAt'])),
    );
    count += rawResponses.length;
    process.stdout.write(`\r  ~ ${count} raw response(s)`);
    if (!next) break;
    after = next;
  }
  process.stdout.write('\n');

  return true;
}

async function pullSyncState(remoteUrl: string): Promise<void> {
  const { syncState } = await fetchRemoteJson<{ syncState: YnabSyncState[] }>(
    `${remoteUrl}/ynab/sync-state`,
  );
  await importYnabSyncState(
    db,
    syncState.map((row) => reviveDates(row, ['lastSyncedAt'])),
  );
  console.log(`  ~ ${syncState.length} sync cursor(s)`);
}

async function pullFilterSelections(remoteUrl: string): Promise<void> {
  const { filterSelections } = await fetchRemoteJson<{
    // The list adds audit counts on top of the table row.
    filterSelections: (BudgetFilterSelection & {
      auditEntryCount?: number;
      auditAppliedCount?: number;
    })[];
  }>(`${remoteUrl}/filter-selections`);

  await importFilterSelections(
    db,
    filterSelections.map((remote) => {
      const rule: BudgetFilterSelection & Record<string, unknown> = {
        ...remote,
      };
      delete rule.auditEntryCount;
      delete rule.auditAppliedCount;

      return reviveDates(rule, ['createdAt', 'updatedAt']);
    }),
  );
  console.log(`  ~ ${filterSelections.length} filter rule(s)`);
}

async function pullFilterAudit(remoteUrl: string): Promise<void> {
  let count = 0;
  for (let offset = 0; ; offset += AUDIT_PAGE_SIZE) {
    const query = new URLSearchParams({
      limit: String(AUDIT_PAGE_SIZE),
      offset: String(offset),
    });
    const { entries } = await fetchRemoteJson<{
      entries: BudgetFilterSelectionAudit[];
    }>(`${remoteUrl}/filter-selections/audit?${query}`);

    await importFilterAuditEntries(
      db,
      entries.map((entry) => reviveDates(entry, ['appliedAt'])),
    );
    count += entries.length;
    if (entries.length < AUDIT_PAGE_SIZE) break;
  }
  console.log(`  ~ ${count} filter audit entr${count === 1 ? 'y' : 'ies'}`);
}

async function run() {
  dotenv.config();

  const remoteUrl = process.env.REMOTE_BUDGET_API_URL ?? DEFAULT_REMOTE_URL;

  await initConfig();
  // Check the target before anything touches it, migrations included.
  assertDatabaseIsLocal(config.postgres);
  // A freshly reset database has no tables yet; the API normally migrates at startup.
  await runMigrationsWithLock(config.postgres);
  initLocalDb(config.postgres);

  console.log(`Pulling FROM remote ${remoteUrl} INTO the local database ...`);
  const pulledRaw = await pullRawResponses(remoteUrl);
  await pullSyncState(remoteUrl);
  await pullFilterSelections(remoteUrl);
  await pullFilterAudit(remoteUrl);

  if (pulledRaw) {
    // Typed tables are derived from raw: queue a rebuild for budget-worker.
    const job = await createBudgetJob(db, {
      operation: 'ynab_transform',
      parameters: { rebuild: true },
    });
    console.log(
      `Queued ynab_transform (rebuild) job ${job.id}. Start budget-worker to build the typed tables.`,
    );
  }

  await closeDb(db);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
