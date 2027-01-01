import * as dotenv from 'dotenv';
import { defineConfig } from 'drizzle-kit';

dotenv.config();

export default defineConfig({
  dialect: 'postgresql',
  schema: [
    './src/schema/hosts.ts',
    './src/schema/discovery/index.ts',
    './src/schema/backup.ts',
    './src/schema/wall.ts',
  ],
  out: './drizzle/migrations',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? '',
  },
});
