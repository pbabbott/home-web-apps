import 'reflect-metadata';
import { runMigrationsWithLock } from '@abbottland/homelab-db';
import { config, initConfig, validateConfig } from './config';
import { initDb, setDbReady } from './db';
import { migrateWithRetry } from './lib/migrate-with-retry';
import { startServer } from './server';

const start = async () => {
  await initConfig();
  validateConfig();

  // Serve before the database is up: /services has to work while the NAS
  // (and so Postgres) is down. DB-backed routes answer 503 until migrated.
  initDb();
  setDbReady(false);
  startServer();

  await migrateWithRetry(() => runMigrationsWithLock(config.postgres));
  setDbReady(true);
  console.log('✅ Database migrations applied');
};

start();
