import {
  importFilterAuditEntries,
  importFilterSelections,
  importYnabRawResponses,
  importYnabSyncState,
  type YnabRawResponse,
} from '@abbottland/budget-db';
import { db } from '../../src/db';
import { getRequest } from '../jest.integration.setup';

const rawRow = (n: number): YnabRawResponse => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  jobId: null,
  planId: 'plan-export',
  endpoint: 'accounts',
  requestParams: {},
  serverKnowledgeRequested: n === 1 ? null : n - 1,
  serverKnowledgeReturned: n,
  httpStatus: 200,
  payload: { data: { n } },
  payloadSha256: `sha-${n}`,
  fetchedAt: new Date(`2026-01-0${n}T00:00:00.000Z`),
});

describe('GET /ynab/raw-responses/export and the local import helpers', () => {
  it('pages payloads oldest first, and importing them is idempotent', async () => {
    const rows = [rawRow(1), rawRow(2), rawRow(3)];

    await importYnabRawResponses(db, rows);
    // A second import (a re-run of local:pull-remote) must not duplicate.
    await importYnabRawResponses(db, rows);

    const first = await getRequest()
      .get('/ynab/raw-responses/export?limit=2')
      .expect(200);

    expect(first.body.rawResponses.map((r: YnabRawResponse) => r.id)).toEqual([
      rows[0].id,
      rows[1].id,
    ]);
    expect(first.body.rawResponses[0].payload).toEqual({ data: { n: 1 } });
    expect(first.body.next).toEqual(expect.any(String));

    const second = await getRequest()
      .get(
        `/ynab/raw-responses/export?limit=2&after=${encodeURIComponent(first.body.next)}`,
      )
      .expect(200);

    expect(second.body.rawResponses.map((r: YnabRawResponse) => r.id)).toEqual([
      rows[2].id,
    ]);
    expect(second.body.next).toBeNull();
  });

  it('rejects a malformed cursor and an oversized page', async () => {
    await getRequest().get('/ynab/raw-responses/export?limit=51').expect(400);
    await getRequest()
      .get('/ynab/raw-responses/export?after=garbage')
      .expect(500);
  });

  it('imports sync cursors, rules and audit rows by id without duplicating', async () => {
    const now = new Date('2026-02-01T00:00:00.000Z');
    const rule = {
      id: '00000000-0000-4000-8000-0000000000a1',
      name: 'Imported',
      enabled: true,
      planId: 'plan-export',
      accountId: null,
      payeeId: 'payee',
      payeeMatchType: null,
      payeePattern: null,
      amountMinMilliunits: null,
      amountMaxMilliunits: null,
      categoryId: 'cat',
      autoApprove: false,
      createdAt: now,
      updatedAt: now,
    };

    await importYnabSyncState(db, [
      {
        planId: 'plan-export',
        endpoint: 'accounts',
        serverKnowledge: 3,
        lastSyncedAt: now,
      },
    ]);
    await importFilterSelections(db, [rule]);
    await importFilterSelections(db, [{ ...rule, name: 'Renamed' }]);
    const audit = {
      id: '00000000-0000-4000-8000-0000000000b1',
      appliedAt: now,
      jobId: null,
      filterSelectionId: rule.id,
      ruleName: 'Imported',
      ruleDescription: 'desc',
      ruleSnapshot: {},
      planId: 'plan-export',
      transactionId: 'txn',
      transactionDate: '2026-01-31',
      transactionAmount: -1000,
      accountName: null,
      payeeName: null,
      action: 'categorize' as const,
      fromValue: null,
      toValue: 'cat',
      status: 'applied' as const,
      error: null,
    };
    await importFilterAuditEntries(db, [audit]);
    await importFilterAuditEntries(db, [audit]);

    const rules = await getRequest().get('/filter-selections').expect(200);
    const imported = rules.body.filterSelections.filter(
      (r: { id: string }) => r.id === rule.id,
    );

    expect(imported).toHaveLength(1);
    expect(imported[0]).toMatchObject({ name: 'Renamed', auditEntryCount: 1 });

    const entries = await getRequest()
      .get(`/filter-selections/audit?filterSelectionId=${rule.id}`)
      .expect(200);

    expect(entries.body.entries).toHaveLength(1);
  });
});
