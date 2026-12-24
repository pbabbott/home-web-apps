import { getRequest } from '../jest.integration.setup';

describe('/jobs', () => {
  it('creates a hello job, fetches it and lists it', async () => {
    const created = await getRequest()
      .post('/jobs')
      .send({ operation: 'hello', parameters: { name: 'test' } })
      .expect(201);

    expect(created.body.status).toBe('pending');

    const fetched = await getRequest()
      .get(`/jobs/${created.body.jobId}`)
      .expect(200);

    expect(fetched.body.operation).toBe('hello');

    const listed = await getRequest().get('/jobs?status=pending').expect(200);

    expect(
      listed.body.jobs.some((j: { id: string }) => j.id === created.body.jobId),
    ).toBe(true);
  });

  it('rejects an unknown operation', async () => {
    await getRequest()
      .post('/jobs')
      .send({ operation: 'nope', parameters: {} })
      .expect(400);
  });

  it('returns 404 for an unknown job id', async () => {
    await getRequest()
      .get('/jobs/123e4567-e89b-12d3-a456-426614174000')
      .expect(404);
  });

  it('lists raw response metadata without payloads', async () => {
    await getRequest()
      .get('/ynab/raw-responses?limit=5&endpoint=transactions')
      .expect(200)
      .then((res) => {
        expect(Array.isArray(res.body.rawResponses)).toBe(true);
        for (const row of res.body.rawResponses) {
          expect(row).not.toHaveProperty('payload');
          expect(typeof row.payloadBytes).toBe('number');
        }
      });
  });

  it('rejects an invalid raw-responses query', async () => {
    await getRequest().get('/ynab/raw-responses?limit=9999').expect(400);
  });

  it('exposes ynab plans and sync runs', async () => {
    await getRequest()
      .get('/ynab/plans')
      .expect(200)
      .then((res) => expect(Array.isArray(res.body.plans)).toBe(true));

    await getRequest()
      .get('/ynab/sync-runs')
      .expect(200)
      .then((res) => {
        expect(Array.isArray(res.body.syncRuns)).toBe(true);
        for (const run of res.body.syncRuns) {
          expect(typeof run.totalBytes).toBe('number');
        }
      });
  });

  it('exposes ynab sync state', async () => {
    await getRequest()
      .get('/ynab/sync-state')
      .expect(200)
      .then((res) => {
        expect(Array.isArray(res.body.syncState)).toBe(true);
      });
  });
});

describe('GET /jobs/runs', () => {
  it('pages through runs newest first and reports the total', async () => {
    const ids: string[] = [];

    for (let i = 0; i < 3; i++) {
      const created = await getRequest()
        .post('/jobs')
        .send({ operation: 'ynab_sync', parameters: {} })
        .expect(201);

      ids.push(created.body.jobId);
    }

    const first = await getRequest().get('/jobs/runs?limit=2').expect(200);

    expect(first.body.limit).toBe(2);
    expect(first.body.offset).toBe(0);
    expect(first.body.total).toBeGreaterThanOrEqual(3);
    expect(first.body.runs).toHaveLength(2);
    // Newest first: the last-created run leads, and each run carries its jobs.
    expect(first.body.runs[0].runId).toBe(ids[2]);
    expect(first.body.runs[0].jobs[0].id).toBe(ids[2]);

    const second = await getRequest()
      .get('/jobs/runs?limit=2&offset=2')
      .expect(200);

    expect(second.body.runs[0].runId).toBe(ids[0]);
    expect(second.body.total).toBe(first.body.total);
  });

  it('is not shadowed by /jobs/:id and rejects a bad limit', async () => {
    await getRequest().get('/jobs/runs').expect(200);
    await getRequest().get('/jobs/runs?limit=0').expect(400);
    await getRequest().get('/jobs/runs?limit=51').expect(400);
  });
});
