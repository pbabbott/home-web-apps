import { eq } from 'drizzle-orm';
import type { Database } from '../client';
import { isUniqueViolation } from '../pg-errors';
import {
  wallServices,
  type ServiceCheckType,
  type WallService,
} from '../schema/wall';

export class SlotTakenError extends Error {
  constructor() {
    super('wall slot is already taken');
  }
}

export type CustomServiceInput = {
  slot: number;
  name: string;
  checkType: ServiceCheckType;
  target: string;
  usedBy: string[];
};

const slotGuard = async <T>(write: () => Promise<T>): Promise<T> => {
  try {
    return await write();
  } catch (err) {
    if (isUniqueViolation(err)) throw new SlotTakenError();
    throw err;
  }
};

export const listWallServices = async (db: Database): Promise<WallService[]> =>
  db.select().from(wallServices).orderBy(wallServices.slot);

export const createWallService = async (
  db: Database,
  input: CustomServiceInput,
): Promise<WallService> =>
  slotGuard(async () => {
    const [row] = await db.insert(wallServices).values(input).returning();

    return row;
  });

export const updateWallService = async (
  db: Database,
  id: string,
  patch: Partial<CustomServiceInput>,
): Promise<WallService | undefined> =>
  slotGuard(async () => {
    const [row] = await db
      .update(wallServices)
      .set(patch)
      .where(eq(wallServices.id, id))
      .returning();

    return row;
  });

export const setBuiltinSlot = async (
  db: Database,
  builtinId: string,
  slot: number,
): Promise<void> => {
  await slotGuard(() =>
    db.insert(wallServices).values({ builtinId, slot }).onConflictDoUpdate({
      target: wallServices.builtinId,
      set: { slot },
    }),
  );
};

export const deleteWallService = async (
  db: Database,
  id: string,
): Promise<void> => {
  await db.delete(wallServices).where(eq(wallServices.id, id));
};
