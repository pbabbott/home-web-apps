import { listWallServices, type WallService } from '@abbottland/homelab-db';
import { db, isDbReady } from '../db';
import { SERVICE_CATALOG, type ServiceDefinition } from './service-catalog';

// The NAS (and so Postgres) being down must not stall the page.
const READ_TIMEOUT_MS = 2000;

// Last good read, so services added in the UI survive a database outage.
let cache: WallService[] | null = null;

export const clearWallCache = () => {
  cache = null;
};

const readRows = async (): Promise<WallService[]> => {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(
      () => reject(new Error('timed out reading wall services')),
      READ_TIMEOUT_MS,
    );
  });

  try {
    return await Promise.race([listWallServices(db), timeout]);
  } finally {
    clearTimeout(timer);
  }
};

const targetOf = (row: WallService) => ({
  description: {
    http: 'HTTP 200',
    tcp: 'TCP connect',
    redis: 'PING, expects PONG',
  }[row.checkType!],
  target: row.target!,
  portOnly: row.checkType === 'tcp',
});

/** Built-ins (with any moved positions) plus the services added in the UI. */
export const toDefinitions = (rows: WallService[]): ServiceDefinition[] => {
  const moved = new Map(rows.map((row) => [row.builtinId, row.slot]));

  const builtIns = SERVICE_CATALOG.map(({ defaultSlot, ...service }) => ({
    ...service,
    slot: moved.get(service.id) ?? defaultSlot,
    builtIn: true,
    checkType: null,
  }));

  const custom = rows
    .filter((row) => row.builtinId === null)
    .map((row) => ({
      id: row.id,
      name: row.name!,
      slot: row.slot,
      builtIn: false,
      checkType: row.checkType,
      check: targetOf(row),
      usedBy: row.usedBy,
    }));

  return [...builtIns, ...custom].sort((a, b) => a.slot - b.slot);
};

export type Wall = {
  services: ServiceDefinition[];
  /** false = the database could not be read just now. */
  available: boolean;
  /** false = no rows at all, not even cached ones. */
  known: boolean;
};

export async function loadWall(): Promise<Wall> {
  if (isDbReady()) {
    try {
      cache = await readRows();

      return { services: toDefinitions(cache), available: true, known: true };
    } catch (err) {
      console.warn('[services] could not read wall services', err);
    }
  }

  return {
    services: toDefinitions(cache ?? []),
    available: false,
    known: cache !== null,
  };
}
