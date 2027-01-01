import supertest from 'supertest';
import * as homelabDb from '@abbottland/homelab-db';
import { createServer } from '../../src/server';
import { initConfig } from '../../src/config';
import { setDbReady } from '../../src/db';
import { migrateWithRetry } from '../../src/lib/migrate-with-retry';
import {
  bucketHistory,
  deriveStatus,
  findLastOutage,
} from '../../src/services/service-status';
import { clearWallCache } from '../../src/services/wall-registry';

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

type Row = homelabDb.WallService;

const row = (values: Partial<Row>): Row => ({
  id: 'b7c1',
  slot: 3,
  builtinId: null,
  name: 'Grafana',
  checkType: 'http',
  target: 'http://grafana.example/api/health',
  usedBy: [],
  createdAt: new Date(0),
  ...values,
});

/** Stands in for the wall_services table. */
const mockRows = (rows: Row[] = []) =>
  jest.spyOn(homelabDb, 'listWallServices').mockResolvedValue(rows);

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  clearWallCache();
  mockRows();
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

const api = () => supertest(createServer());

const grafana = {
  slot: 3,
  name: 'Grafana',
  checkType: 'http',
  target: 'http://grafana.example/api/health',
};

describe('the wall', () => {
  beforeEach(() => {
    mockBackends({});
  });

  it('places built-ins by default, or where they were moved to', async () => {
    mockRows([row({ builtinId: 'postgres', name: null, slot: 20 }), row({})]);

    const { body } = await api().get('/services').expect(200);

    const slots = Object.fromEntries(
      body.services.map((s: { id: string; slot: number }) => [s.id, s.slot]),
    );
    expect(slots).toMatchObject({ postgres: 20, redis: 2, b7c1: 3 });
    expect(body.services).toHaveLength(7);
  });

  it('registers a service on a free hexagon', async () => {
    const create = jest
      .spyOn(homelabDb, 'createWallService')
      .mockResolvedValue(row({}));

    const res = await api().post('/services').send(grafana).expect(201);

    expect(res.body.id).toBe('b7c1');
    expect(create).toHaveBeenCalledWith(undefined, { ...grafana, usedBy: [] });
  });

  it.each([
    ['a URL for a TCP check', { ...grafana, checkType: 'tcp' }],
    ['a non-http URL', { ...grafana, target: 'file:///etc/passwd' }],
    ['a hexagon off the wall', { ...grafana, slot: 21 }],
    ['a name the font cannot draw', { ...grafana, name: 'Caf\u00e9' }],
  ])('refuses %s', async (_case, body) => {
    await api().post('/services').send(body).expect(400);
  });

  it('refuses a hexagon already used by a built-in or an added service', async () => {
    mockRows([row({})]);

    await api()
      .post('/services')
      .send({ ...grafana, slot: 1 })
      .expect(409);
    await api().post('/services').send(grafana).expect(409);
    await api().patch('/services/redis').send({ slot: 3 }).expect(409);
  });

  it('moves a built-in but will not edit or remove it', async () => {
    const move = jest
      .spyOn(homelabDb, 'setBuiltinSlot')
      .mockResolvedValue(undefined);

    await api().patch('/services/redis').send({ slot: 5 }).expect(204);
    await api().patch('/services/redis').send({ name: 'x' }).expect(400);
    await api().delete('/services/redis').expect(400);

    expect(move).toHaveBeenCalledWith(undefined, 'redis', 5);
    expect(move).toHaveBeenCalledTimes(1);
  });

  it('edits and removes an added service', async () => {
    mockRows([row({})]);
    const update = jest
      .spyOn(homelabDb, 'updateWallService')
      .mockResolvedValue(row({}));
    const remove = jest
      .spyOn(homelabDb, 'deleteWallService')
      .mockResolvedValue(undefined);

    await api().patch('/services/b7c1').send({ name: 'G2' }).expect(204);
    await api().patch('/services/b7c1').send({ checkType: 'tcp' }).expect(400);
    await api().delete('/services/b7c1').expect(204);
    await api().delete('/services/nope').expect(404);

    expect(update).toHaveBeenCalledWith(undefined, 'b7c1', { name: 'G2' });
    expect(remove).toHaveBeenCalledWith(undefined, 'b7c1');
  });

  it('lists only added services as probe targets', async () => {
    mockRows([
      row({}),
      row({ id: 'm', builtinId: 'postgres', name: null, slot: 20 }),
    ]);

    const { body } = await api().get('/services/targets').expect(200);

    expect(body).toEqual([
      {
        targets: [grafana.target],
        labels: { service: 'b7c1', __param_module: 'http_200' },
      },
    ]);
  });

  it('keeps the last read services when the database goes away', async () => {
    mockRows([row({})]);
    await api().get('/services').expect(200);
    mockRows().mockRejectedValue(new Error('ECONNREFUSED'));

    const { body } = await api().get('/services').expect(200);

    expect(body.registryAvailable).toBe(false);
    expect(body.services).toHaveLength(7);
    await api().get('/services/targets').expect(200);
    await api().post('/services').send(grafana).expect(503);
    await api().delete('/services/b7c1').expect(503);
  });

  it('answers 503 for targets, not an empty list, with nothing cached', async () => {
    setDbReady(false);

    await api().get('/services/targets').expect(503);
    const { body } = await api().get('/services').expect(200);
    expect(body.services).toHaveLength(6);
  });
});
