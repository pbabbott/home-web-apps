import { tryQueryInstant, tryQueryRange } from '../api/prometheus/client';
import { config } from '../config';
import type { ServiceDefinition } from './service-catalog';
import { loadWall } from './wall-registry';

const JOB = 'job="blackbox-services"';
const HISTORY_SECONDS = 24 * 60 * 60;
const STEP_SECONDS = 30;
const BUCKET_SECONDS = 300;
const HARBOR_TIMEOUT_MS = 3000;

export type ServiceStatus = 'healthy' | 'warning' | 'error' | 'unknown';

export type ServiceSummary = ServiceDefinition & {
  status: ServiceStatus;
  statusReason: string;
  responseTimeMs: number | null;
};

export type HistoryState = 'up' | 'down' | 'unknown';

export type Outage = {
  /** Unix seconds. */
  start: number;
  /** null = no successful check seen since. */
  end: number | null;
  durationSeconds: number;
  /** The history begins mid-outage, so the real start is earlier. */
  startedBeforeHistory: boolean;
};

export type ServiceHistory = {
  bucketSeconds: number;
  buckets: { start: number; state: HistoryState }[];
};

export type HarborComponent = { name: string; status: string };

type Sample = { t: number; value: number };

type Readings = {
  success?: number;
  durationSeconds?: number;
  httpStatus?: number;
  worstLastHour?: number;
};

export function deriveStatus(
  id: string,
  { success, httpStatus, worstLastHour }: Readings,
): { status: ServiceStatus; statusReason: string } {
  if (success === undefined) {
    return { status: 'unknown', statusReason: 'No recent check result' };
  }

  if (success !== 1) {
    // Harbor answers 200 when only some of its components are down.
    return id === 'harbor' && httpStatus === 200
      ? { status: 'warning', statusReason: 'A component is unhealthy' }
      : { status: 'error', statusReason: 'Check is failing' };
  }

  return worstLastHour === 0
    ? { status: 'warning', statusReason: 'Up, but failed in the last hour' }
    : { status: 'healthy', statusReason: 'Check is passing' };
}

/** `null` means Prometheus could not be queried at all. */
async function readCurrent(): Promise<Map<string, Readings> | null> {
  const queries: [keyof Readings, string][] = [
    ['success', `probe_success{${JOB}}`],
    ['durationSeconds', `probe_duration_seconds{${JOB}}`],
    ['httpStatus', `probe_http_status_code{${JOB}}`],
    ['worstLastHour', `min_over_time(probe_success{${JOB}}[1h])`],
  ];
  const results = await Promise.all(
    queries.map(([, promql]) => tryQueryInstant(promql)),
  );

  const readings = new Map<string, Readings>();
  for (const [index, samples] of results.entries()) {
    if (samples === null) return null;

    const [key] = queries[index];
    for (const { metric, value } of samples) {
      readings.set(metric.service, {
        ...readings.get(metric.service),
        [key]: value,
      });
    }
  }

  return readings;
}

function summarize(
  definition: ServiceDefinition,
  readings: Map<string, Readings> | null,
): ServiceSummary {
  if (readings === null) {
    return {
      ...definition,
      status: 'unknown',
      statusReason: 'Prometheus is unreachable',
      responseTimeMs: null,
    };
  }

  const current = readings.get(definition.id) ?? {};

  return {
    ...definition,
    ...deriveStatus(definition.id, current),
    responseTimeMs:
      current.success === undefined || current.durationSeconds === undefined
        ? null
        : Math.round(current.durationSeconds * 1000),
  };
}

export function bucketHistory(
  samples: Sample[],
  startSec: number,
): ServiceHistory {
  const buckets = Array.from(
    { length: HISTORY_SECONDS / BUCKET_SECONDS },
    (_, i) => ({
      start: startSec + i * BUCKET_SECONDS,
      state: 'unknown' as HistoryState,
    }),
  );

  for (const { t, value } of samples) {
    const index = Math.min(
      Math.floor((t - startSec) / BUCKET_SECONDS),
      buckets.length - 1,
    );
    const bucket = buckets[index];
    if (!bucket) continue;

    // One failed check marks the whole bucket down.
    if (value !== 1) bucket.state = 'down';
    else if (bucket.state === 'unknown') bucket.state = 'up';
  }

  return { bucketSeconds: BUCKET_SECONDS, buckets };
}

/** The most recent run of failed checks. A gap in data does not end it. */
export function findLastOutage(
  samples: Sample[],
  nowSec: number,
): Outage | null {
  let last: Outage | null = null;
  let open: Outage | null = null;

  for (const [index, { t, value }] of samples.entries()) {
    if (value !== 1 && !open) {
      open = {
        start: t,
        end: null,
        durationSeconds: 0,
        startedBeforeHistory: index === 0,
      };
      last = open;
    } else if (value === 1 && open) {
      open.end = t;
      open.durationSeconds = t - open.start;
      open = null;
    }
  }

  if (open) {
    const newest = samples[samples.length - 1].t;
    // If checks stopped reporting, don't keep counting past the last one.
    const until = nowSec - newest > 2 * STEP_SECONDS ? newest : nowSec;
    open.durationSeconds = until - open.start;
  }

  return last;
}

async function fetchHarborComponents(): Promise<HarborComponent[] | null> {
  try {
    const response = await fetch(config.harborHealthUrl, {
      signal: AbortSignal.timeout(HARBOR_TIMEOUT_MS),
    });
    if (!response.ok) return null;

    const body = (await response.json()) as { components?: HarborComponent[] };

    return (
      body.components?.map(({ name, status }) => ({ name, status })) ?? null
    );
  } catch (err) {
    console.warn('[services] Harbor health request failed', err);
    return null;
  }
}

export async function listServices() {
  const [wall, readings] = await Promise.all([loadWall(), readCurrent()]);

  return {
    prometheusReachable: readings !== null,
    registryAvailable: wall.available,
    checkedAt: new Date().toISOString(),
    services: wall.services.map((definition) =>
      summarize(definition, readings),
    ),
  };
}

/** `undefined` for an id that is not on the wall. */
export async function getService(id: string) {
  const wall = await loadWall();
  const definition = wall.services.find((service) => service.id === id);
  if (!definition) return undefined;

  const end = Math.floor(Date.now() / 1000);
  const start = end - HISTORY_SECONDS;
  const [readings, series, components] = await Promise.all([
    readCurrent(),
    tryQueryRange(
      `probe_success{${JOB},service="${definition.id}"}`,
      start,
      end,
      STEP_SECONDS,
    ),
    definition.id === 'harbor' ? fetchHarborComponents() : null,
  ]);

  // A recreated probe target yields more than one series; merge them by time.
  const samples =
    series?.flatMap((s) => s.values).sort((a, b) => a.t - b.t) ?? null;

  return {
    prometheusReachable: readings !== null,
    checkedAt: new Date().toISOString(),
    service: summarize(definition, readings),
    // null = history could not be read, which is not the same as "no outage".
    history: samples && bucketHistory(samples, start),
    lastOutage: samples && findLastOutage(samples, end),
    components,
  };
}
