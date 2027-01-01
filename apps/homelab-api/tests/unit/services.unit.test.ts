import supertest from 'supertest';
import { createServer } from '../../src/server';
import { initConfig } from '../../src/config';
import { setDbReady } from '../../src/db';
import { migrateWithRetry } from '../../src/lib/migrate-with-retry';
import {
  bucketHistory,
  deriveStatus,
  findLastOutage,
} from '../../src/services/service-status';

type Values = Record<string, number>;

const NOW = 1_800_000_000;

const vector = (values: Values) =>
  Object.entries(values).map(([service, value]) => ({
    metric: { service },
    value: [NOW, String(value)],
  }));

const respond = (body: unknown) =>
  ({ ok: true, status: 200, json: async () => body }) as Response;

/** Fakes Prometheus (and Harbor) behind global fetch. */
const mockBackends = ({
  success = {},
  worst = success,
  httpStatus = {},
  history = [],
}: {
  success?: Values;
  worst?: Values;
  httpStatus?: Values;
  history?: [number, string][];
}) =>
  jest.spyOn(global, 'fetch').mockImplementation(async (input) => {
    const url = new URL(String(input));

    if (url.pathname.endsWith('/health')) {
      return respond({ components: [{ name: 'core', status: 'unhealthy' }] });
    }

    if (url.pathname.endsWith('/query_range')) {
      return respond({
        status: 'success',
        data: { result: [{ metric: {}, values: history }] },
      });
    }

    const query = url.searchParams.get('query') ?? '';
    const values = query.startsWith('min_over_time')
      ? worst
      : query.startsWith('probe_success')
        ? success
        : query.startsWith('probe_http')
          ? httpStatus
          : {};

    return respond({ status: 'success', data: { result: vector(values) } });
  });

const statuses = async () => {
  const res = await supertest(createServer()).get('/services').expect(200);

  return Object.fromEntries(
    res.body.services.map((s: { id: string; status: string }) => [
      s.id,
      s.status,
    ]),
  );
};

beforeAll(async () => {
  await initConfig();
});

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
  setDbReady(true);
});

describe('GET /services', () => {
  it('reports passing, failing, recovered, degraded and missing services', async () => {
    mockBackends({
      success: { postgres: 1, redis: 0, nfs: 1, harbor: 0, pihole: 1 },
      worst: { postgres: 1, redis: 0, nfs: 0, harbor: 0, pihole: 1 },
      httpStatus: { harbor: 200 },
    });

    expect(await statuses()).toEqual({
      postgres: 'healthy',
      redis: 'error',
      nfs: 'warning',
      plex: 'unknown',
      harbor: 'warning',
      pihole: 'healthy',
    });
  });

  it('reports everything unknown when Prometheus is unreachable', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('ECONNREFUSED'));

    const res = await supertest(createServer()).get('/services').expect(200);

    expect(res.body.prometheusReachable).toBe(false);
    expect(res.body.services).toHaveLength(6);
    for (const service of res.body.services) {
      expect(service.status).toBe('unknown');
      expect(service.responseTimeMs).toBeNull();
    }
  });

  it('treats a Harbor that does not answer 200 as an error', () => {
    expect(deriveStatus('harbor', { success: 0, httpStatus: 503 }).status).toBe(
      'error',
    );
  });
});

describe('GET /services/:id', () => {
  it('includes Harbor components and the history', async () => {
    mockBackends({ success: { harbor: 0 }, httpStatus: { harbor: 200 } });

    const res = await supertest(createServer())
      .get('/services/harbor')
      .expect(200);

    expect(res.body.components).toEqual([
      { name: 'core', status: 'unhealthy' },
    ]);
    expect(res.body.history.buckets).toHaveLength(288);
    expect(res.body.lastOutage).toBeNull();
  });

  it('returns null history, not "no outage", when Prometheus is unreachable', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('ECONNREFUSED'));

    const res = await supertest(createServer())
      .get('/services/postgres')
      .expect(200);

    expect(res.body.history).toBeNull();
    expect(res.body.service.status).toBe('unknown');
  });

  it('answers 404 for an unknown service', async () => {
    await supertest(createServer()).get('/services/nope').expect(404);
  });
});

describe('outage history', () => {
  const samples = (...values: number[]) =>
    values.map((value, i) => ({ t: NOW + i * 30, value }));

  it('finds the most recent finished outage', () => {
    expect(findLastOutage(samples(1, 0, 1, 1, 0, 0, 1), NOW + 180)).toEqual({
      start: NOW + 120,
      end: NOW + 180,
      durationSeconds: 60,
      startedBeforeHistory: false,
    });
  });

  it('leaves an ongoing outage open and flags one older than the data', () => {
    expect(findLastOutage(samples(0, 0), NOW + 60)).toEqual({
      start: NOW,
      end: null,
      durationSeconds: 60,
      startedBeforeHistory: true,
    });
  });

  it('marks a bucket down on any failure and unknown without data', () => {
    const { buckets } = bucketHistory(samples(1, 0, 1), NOW);

    expect(buckets[0].state).toBe('down');
    expect(buckets[1].state).toBe('unknown');
  });
});

describe('without a database', () => {
  it('answers 503 on DB routes while /services still works', async () => {
    mockBackends({ success: { postgres: 0 } });
    setDbReady(false);

    await supertest(createServer()).get('/hosts').expect(503);
    await supertest(createServer()).post('/mcp').expect(503);
    await supertest(createServer()).get('/healthz').expect(200);
    expect((await statuses()).postgres).toBe('error');
  });

  it('retries the migration with a capped backoff until it succeeds', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const migrate = jest.fn().mockResolvedValue(undefined);
    for (let i = 0; i < 7; i++) {
      migrate.mockRejectedValueOnce(new Error('down'));
    }
    const wait = jest.fn().mockResolvedValue(undefined);

    await migrateWithRetry(migrate, wait);

    expect(migrate).toHaveBeenCalledTimes(8);
    expect(wait.mock.calls.map(([ms]) => ms)).toEqual([
      1000, 2000, 4000, 8000, 16000, 30000, 30000,
    ]);
  });
});
