import type { ServiceCheckType } from '@abbottland/homelab-db';

export type ServiceDefinition = {
  /** Matches the `service` label Prometheus puts on the probe results. */
  id: string;
  name: string;
  /** Position on the wall, 1-20. */
  slot: number;
  /** Probe defined in home-kubernetes; can be moved but not edited here. */
  builtIn: boolean;
  /** null for built-ins. */
  checkType: ServiceCheckType | null;
  check: { description: string; target: string; portOnly: boolean };
  usedBy: string[];
};

export type BuiltInService = Omit<
  ServiceDefinition,
  'slot' | 'builtIn' | 'checkType'
> & { defaultSlot: number };

// Deliberately code, not Postgres: these have to load while the NAS is down.
// Only a moved position is stored in the database.
export const SERVICE_CATALOG: BuiltInService[] = [
  {
    id: 'postgres',
    name: 'Postgres',
    defaultSlot: 1,
    check: {
      description: 'TCP connect',
      target: 'nas.local.abbottland.io:5432',
      portOnly: true,
    },
    usedBy: [
      'Harbor',
      'umami',
      'Coder',
      'sonarr, radarr, prowlarr',
      'budget, video and homelab APIs and workers',
      'Terraform state',
    ],
  },
  {
    id: 'redis',
    name: 'Redis',
    defaultSlot: 2,
    check: {
      description: 'PING, expects PONG',
      target: 'nas.local.abbottland.io:6379',
      portOnly: false,
    },
    usedBy: ['Harbor'],
  },
  {
    id: 'nfs',
    name: 'NFS',
    defaultSlot: 4,
    check: {
      description: 'TCP connect',
      target: 'nas.local.abbottland.io:2049',
      portOnly: true,
    },
    usedBy: [
      'Harbor registry',
      'media volumes',
      'Longhorn backups',
      'CI pnpm store',
    ],
  },
  {
    id: 'plex',
    name: 'Plex',
    defaultSlot: 11,
    check: {
      description: 'HTTP 200 from /identity',
      target: 'http://192.168.4.124:32400/identity',
      portOnly: false,
    },
    usedBy: ['streaming'],
  },
  {
    id: 'harbor',
    name: 'Harbor',
    defaultSlot: 9,
    check: {
      description:
        'Health API reports every component healthy. History counts degraded time as down',
      target: 'https://harbor.local.abbottland.io/api/v2.0/health',
      portOnly: false,
    },
    usedBy: ['CI', 'image pulls', 'image automation'],
  },
  {
    id: 'pihole',
    name: 'Pi-hole',
    defaultSlot: 15,
    check: {
      description: 'DNS lookup of nas.local.abbottland.io',
      target: '192.168.4.144:53',
      portOnly: false,
    },
    usedBy: ['internal DNS'],
  },
];
