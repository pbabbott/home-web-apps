import type { ServiceGroup, ServiceList, ServiceSummary } from './homelab-api';

export const GROUPS: { id: ServiceGroup; label: string }[] = [
  { id: 'data', label: 'Data' },
  { id: 'apps', label: 'Apps' },
  { id: 'network', label: 'Network' },
];

// Only what is needed to draw the hexagons when homelab-api itself is down.
// The full catalog lives in homelab-api.
const KNOWN_SERVICES: [string, string, ServiceGroup][] = [
  ['postgres', 'Postgres', 'data'],
  ['redis', 'Redis', 'data'],
  ['nfs', 'NFS', 'data'],
  ['plex', 'Plex', 'apps'],
  ['harbor', 'Harbor', 'apps'],
  ['pihole', 'Pi-hole', 'network'],
];

export function unreachableServices(): ServiceSummary[] {
  return KNOWN_SERVICES.map(([id, name, group]) => ({
    id,
    name,
    group,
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
    const { services, prometheusReachable } = await load();

    return {
      services,
      problem: prometheusReachable
        ? null
        : 'Prometheus is unreachable, so status is unknown.',
    };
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
