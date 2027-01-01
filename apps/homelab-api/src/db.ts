import { createDb, type Database } from '@abbottland/homelab-db';
import { config } from './config';

export let db: Database;

export const initDb = () => {
  db = createDb(config.postgres);
};

let ready = true;

/** False from startup until migrations have been applied; DB-backed routes answer 503 meanwhile. */
export const isDbReady = () => ready;

export const setDbReady = (value: boolean) => {
  ready = value;
};
