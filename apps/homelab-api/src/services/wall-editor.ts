import {
  createWallService,
  deleteWallService,
  setBuiltinSlot,
  SlotTakenError,
  updateWallService,
  type CustomServiceInput,
} from '@abbottland/homelab-db';
import { db } from '../db';
import {
  targetError,
  type CreateServiceBody,
  type UpdateServiceBody,
} from '../schemas/services';
import { loadWall, type Wall } from './wall-registry';

/** A refusal with the HTTP status that explains it. */
export class WallError extends Error {
  constructor(
    public readonly status: 400 | 404 | 409 | 503,
    message: string,
  ) {
    super(message);
  }
}

const slotTaken = () => new WallError(409, 'that hexagon is already in use');

/** Writes are only made against a fresh read, never the cache. */
const freshWall = async (): Promise<Wall> => {
  const wall = await loadWall();
  if (!wall.available) throw new WallError(503, 'database unavailable');

  return wall;
};

// Moved built-ins have no row until moved, so the unique column alone can't
// tell whether a hexagon is free.
const assertFree = (wall: Wall, slot: number, ownId?: string) => {
  if (wall.services.some((s) => s.slot === slot && s.id !== ownId)) {
    throw slotTaken();
  }
};

const write = async <T>(action: () => Promise<T>): Promise<T> => {
  try {
    return await action();
  } catch (err) {
    if (err instanceof SlotTakenError) throw slotTaken();
    throw err;
  }
};

export async function addService(body: CreateServiceBody): Promise<string> {
  assertFree(await freshWall(), body.slot);
  const row = await write(() => createWallService(db, body));

  return row.id;
}

export async function editService(
  id: string,
  patch: UpdateServiceBody,
): Promise<void> {
  const wall = await freshWall();
  const current = wall.services.find((service) => service.id === id);
  if (!current) throw new WallError(404, 'service not found');
  if (patch.slot !== undefined) assertFree(wall, patch.slot, id);

  if (current.builtIn) {
    const { slot, ...rest } = patch;
    if (slot === undefined || Object.keys(rest).length > 0) {
      throw new WallError(400, 'built-in services can only be moved');
    }
    await write(() => setBuiltinSlot(db, id, slot));
    return;
  }

  const invalid = targetError(
    patch.checkType ?? current.checkType!,
    patch.target ?? current.check.target,
  );
  if (invalid) throw new WallError(400, invalid);

  await write(() =>
    updateWallService(db, id, patch as Partial<CustomServiceInput>),
  );
}

export async function removeService(id: string): Promise<void> {
  const wall = await freshWall();
  const current = wall.services.find((service) => service.id === id);
  if (!current) throw new WallError(404, 'service not found');
  if (current.builtIn) {
    throw new WallError(400, 'built-in services cannot be removed');
  }

  await deleteWallService(db, id);
}
