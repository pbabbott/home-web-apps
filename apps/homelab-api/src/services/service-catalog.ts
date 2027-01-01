export type ServiceGroup = 'data' | 'apps' | 'network';

export type ServiceDefinition = {
  /** Matches the `service` label on the Probe in home-kubernetes. */
  id: string;
  name: string;
  group: ServiceGroup;
  check: { description: string; target: string; portOnly: boolean };
  usedBy: string[];
};

// Deliberately code, not Postgres: this has to load while the NAS is down.
export const SERVICE_CATALOG: ServiceDefinition[] = [
  {
    id: 'postgres',
    name: 'Postgres',
    group: 'data',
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
    group: 'data',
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
    group: 'data',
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
    group: 'apps',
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
    group: 'apps',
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
    group: 'network',
    check: {
      description: 'DNS lookup of nas.local.abbottland.io',
      target: '192.168.4.144:53',
      portOnly: false,
    },
    usedBy: ['internal DNS'],
  },
];
