import { sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export type Database = NodePgDatabase<typeof schema> & { $client: Pool };

export type PostgresConnectionOptions = {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
};

export const createDb = (options: PostgresConnectionOptions): Database => {
  // Without a timeout, queries hang while the database host is rebooting.
  const pool = new Pool({ connectionTimeoutMillis: 5000, ...options });

  // A dropped connection is emitted as an 'error' event, which crashes the
  // process when unhandled. Idle clients report it on the pool, checked-out
  // ones on the client.
  const logError = (err: Error) =>
    console.error('Postgres connection error:', err.message);
  pool.on('error', logError);
  pool.on('connect', (client) => client.on('error', logError));

  return drizzle(pool, { schema });
};

export const closeDb = async (db: Database): Promise<void> => {
  await db.$client.end();
};

/** Throws if the database is unreachable. */
export const pingDb = async (db: Database): Promise<void> => {
  await db.execute(sql`select 1`);
};
