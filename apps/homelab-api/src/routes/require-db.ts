import type { RequestHandler } from 'express';
import { isDbReady } from '../db';

/** Every path prefix whose handlers read or write Postgres. */
export const DB_BACKED_PATHS = [
  '/hosts',
  '/sources',
  '/discovery-jobs',
  '/queue-items',
  '/inventory-items',
  '/backup-destinations',
  '/backup-jobs',
  '/backup-job-items',
  '/audit-events',
  '/mcp',
];

export const requireDb: RequestHandler = (_req, res, next) => {
  if (isDbReady()) {
    next();
    return;
  }

  res.status(503).json({ message: 'database unavailable' });
};
