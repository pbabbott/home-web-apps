import type { HexStatus } from '@abbottland/fui-components';

const HOMELAB_API_URL = process.env.HOMELAB_API_URL ?? 'http://localhost:4003';
const TIMEOUT_MS = 15_000;

export type CheckType = 'http' | 'tcp' | 'redis';

export interface ServiceSummary {
  id: string;
  name: string;
  /** Position on the wall. */
  slot: number;
  /** Check defined in home-kubernetes: can be moved, not edited. */
  builtIn: boolean;
  checkType: CheckType | null;
  status: HexStatus;
  statusReason: string;
  responseTimeMs: number | null;
  check: { description: string; target: string; portOnly: boolean } | null;
  usedBy: string[];
}

export interface ServiceList {
  prometheusReachable: boolean;
  /** false = the database is down; added services may be missing. */
  registryAvailable: boolean;
  services: ServiceSummary[];
}

export interface ServiceDetail {
  service: ServiceSummary;
  history: {
    bucketSeconds: number;
    buckets: { start: number; state: 'up' | 'down' | 'unknown' }[];
  } | null;
  lastOutage: {
    start: number;
    end: number | null;
    durationSeconds: number;
    startedBeforeHistory: boolean;
  } | null;
  components: { name: string; status: string }[] | null;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${HOMELAB_API_URL}${path}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`homelab-api GET ${path} returned ${res.status}`);
  }

  return (await res.json()) as T;
}

export const fetchServices = () => get<ServiceList>('/services');

export const fetchService = (id: string) =>
  get<ServiceDetail>(`/services/${encodeURIComponent(id)}`);

export interface ServiceInput {
  slot: number;
  name: string;
  checkType: CheckType;
  target: string;
  usedBy: string[];
}

/** null on success, otherwise a message for the user. */
export async function sendService(
  method: 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: Partial<ServiceInput>,
): Promise<string | null> {
  try {
    const res = await fetch(`${HOMELAB_API_URL}${path}`, {
      method,
      headers: body && { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) return null;

    const error = (await res.json().catch(() => null)) as {
      message?: string;
      errors?: { field: string; message: string }[];
    } | null;
    const invalid = error?.errors?.[0];
    if (invalid) return `${invalid.field}: ${invalid.message}`;

    return error?.message ?? `homelab-api returned ${res.status}`;
  } catch (err) {
    console.error(`homelab-api ${method} ${path} failed:`, err);
    return 'homelab-api is unreachable';
  }
}
