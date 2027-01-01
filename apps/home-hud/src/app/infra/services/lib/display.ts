import type { ServiceList, ServiceSummary } from './homelab-api';

// Only what is needed to draw the built-ins when homelab-api itself is down.
// The full list lives in homelab-api.
const BUILT_INS: [string, string, number][] = [
  ['postgres', 'Postgres', 1],
  ['redis', 'Redis', 2],
  ['nfs', 'NFS', 4],
  ['harbor', 'Harbor', 9],
  ['plex', 'Plex', 11],
  ['pihole', 'Pi-hole', 15],
];

export function unreachableServices(): ServiceSummary[] {
  return BUILT_INS.map(([id, name, slot]) => ({
    id,
    name,
    slot,
    builtIn: true,
    checkType: null,
    status: 'unknown',
    statusReason: 'homelab-api is unreachable',
    responseTimeMs: null,
    check: null,
    usedBy: [],
  }));
}

/** Runs the loader, falling back to every service unknown. */
export async function loadServices(
  load: () => Promise<ServiceList>,
): Promise<{ services: ServiceSummary[]; problem: string | null }> {
  try {
    const { services, prometheusReachable, registryAvailable } = await load();
    const problems = [
      !prometheusReachable &&
        'Prometheus is unreachable, so status is unknown.',
      !registryAvailable &&
        'The database is unreachable: added services may be missing and cannot be changed.',
    ].filter(Boolean);

    return { services, problem: problems.join(' ') || null };
  } catch (err) {
    console.error('Failed to load services from homelab-api:', err);

    return {
      services: unreachableServices(),
      problem: 'homelab-api is unreachable, so status is unknown.',
    };
  }
}

export function formatResponseTime(ms: number | null): string {
  return ms === null ? 'n/a' : `${ms}ms`;
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;

  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;

  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
