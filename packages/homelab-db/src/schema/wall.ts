import { sql } from 'drizzle-orm';
import {
  check,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const serviceCheckTypeEnum = pgEnum('service_check_type', [
  'http',
  'tcp',
  'redis',
]);

export const WALL_SLOT_COUNT = 20;

/**
 * Positions on the services wall. Two kinds of row: a service registered in
 * the UI (name, checkType, target), or a moved built-in (builtinId only; its
 * definition lives in homelab-api's code).
 */
export const wallServices = pgTable(
  'wall_services',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slot: integer('slot').notNull().unique(),
    builtinId: text('builtin_id').unique(),
    name: text('name'),
    checkType: serviceCheckTypeEnum('check_type'),
    target: text('target'),
    usedBy: text('used_by').array().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      'wall_services_slot_range',
      sql`${table.slot} between 1 and ${sql.raw(String(WALL_SLOT_COUNT))}`,
    ),
    check(
      'wall_services_builtin_or_custom',
      sql`${table.builtinId} is not null or (${table.name} is not null and ${table.checkType} is not null and ${table.target} is not null)`,
    ),
  ],
);

export type WallService = typeof wallServices.$inferSelect;
export type ServiceCheckType = (typeof serviceCheckTypeEnum.enumValues)[number];
