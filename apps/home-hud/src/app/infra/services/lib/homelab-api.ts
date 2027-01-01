import type { HexStatus } from '@abbottland/fui-components';

const HOMELAB_API_URL = process.env.HOMELAB_API_URL ?? 'http://localhost:4003';
const TIMEOUT_MS = 15_000;

export type ServiceGroup = 'data' | 'apps' | 'network';

export interface ServiceSummary {
  id: string;
  name: string;
  group: ServiceGroup;
  status: HexStatus;
  statusReason: string;
  responseTimeMs: number | null;
  check: { description: string; target: string; portOnly: boolean } | null;
  usedBy: string[];
}

export interface ServiceList {
  prometheusReachable: boolean;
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
