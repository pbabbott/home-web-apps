import { Request, Response } from 'express';
import {
  encodeRawExportCursor,
  exportYnabRawResponses,
  listYnabPlans,
  listYnabRawResponseSummaries,
  listYnabSyncRuns,
  listYnabSyncState,
} from '@abbottland/budget-db';
import { db } from '../db';
import type {
  ExportRawResponsesQuery,
  ListRawResponsesQuery,
} from '../schemas/jobs';

const EXPORT_DEFAULT_LIMIT = 20;

export const listSyncState = async (_req: Request, res: Response) => {
  try {
    const syncState = await listYnabSyncState(db);

    res.status(200).json({ syncState });
  } catch (err) {
    console.error('GET /ynab/sync-state failed:', err);
    res.status(500).json({ message: 'internal server error' });
  }
};

export const listRawResponses = async (req: Request, res: Response) => {
  // Validated/typed by validateQuery(listRawResponsesQuerySchema).
  const { planId, endpoint, limit } = req.query as ListRawResponsesQuery;

  try {
    const rawResponses = await listYnabRawResponseSummaries(db, {
      planId,
      endpoint,
      limit,
    });

    res.status(200).json({ rawResponses });
  } catch (err) {
    console.error('GET /ynab/raw-responses failed:', err);
    res.status(500).json({ message: 'internal server error' });
  }
};

export const listPlans = async (_req: Request, res: Response) => {
  try {
    res.status(200).json({ plans: await listYnabPlans(db) });
  } catch (err) {
    console.error('GET /ynab/plans failed:', err);
    res.status(500).json({ message: 'internal server error' });
  }
};

export const listSyncRuns = async (_req: Request, res: Response) => {
  try {
    res.status(200).json({ syncRuns: await listYnabSyncRuns(db) });
  } catch (err) {
    console.error('GET /ynab/sync-runs failed:', err);
    res.status(500).json({ message: 'internal server error' });
  }
};

/**
 * Full raw rows, payloads included, for cloning this environment into a local
 * database (`pnpm local:pull-remote`). Unlike `/ynab/raw-responses` this does
 * return payloads, so it is only for trusted (LAN) callers.
 */
export const exportRawResponses = async (req: Request, res: Response) => {
  const { after, limit = EXPORT_DEFAULT_LIMIT } =
    req.query as unknown as ExportRawResponsesQuery;

  try {
    const rawResponses = await exportYnabRawResponses(db, { after, limit });
    const next =
      rawResponses.length === limit
        ? encodeRawExportCursor(rawResponses[rawResponses.length - 1])
        : null;

    res.status(200).json({ rawResponses, next });
  } catch (err) {
    console.error('GET /ynab/raw-responses/export failed:', err);
    res.status(500).json({ message: 'internal server error' });
  }
};
