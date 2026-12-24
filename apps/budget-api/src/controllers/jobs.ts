import { Request, Response } from 'express';
import {
  createBudgetJob,
  getBudgetJobById,
  listBudgetJobs,
  listBudgetRuns,
} from '@abbottland/budget-db';
import { db } from '../db';
import type {
  CreateJobBody,
  ListJobsQuery,
  ListRunsQuery,
} from '../schemas/jobs';

export const postJob = async (req: Request, res: Response) => {
  // req.body is already validated/typed by the validateBody(createJobSchema) middleware.
  const { operation, parameters } = req.body as CreateJobBody;

  try {
    const job = await createBudgetJob(db, { operation, parameters });

    res.status(201).json({ jobId: job.id, status: job.status });
  } catch (err) {
    console.error('POST /jobs failed:', err);
    res.status(500).json({ message: 'internal server error' });
  }
};

export const getJob = async (req: Request, res: Response) => {
  try {
    const job = await getBudgetJobById(db, req.params.id);

    if (!job) return res.status(404).json({ message: 'job not found' });

    res.status(200).json(job);
  } catch (err) {
    console.error(`GET /jobs/${req.params.id} failed:`, err);
    res.status(500).json({ message: 'internal server error' });
  }
};

export const listJobs = async (req: Request, res: Response) => {
  // req.query is already validated/typed by the validateQuery(listJobsQuerySchema) middleware.
  const { status } = req.query as ListJobsQuery;

  try {
    const jobs = await listBudgetJobs(db, { status });

    res.status(200).json({ jobs });
  } catch (err) {
    console.error('GET /jobs failed:', err);
    res.status(500).json({ message: 'internal server error' });
  }
};

const RUNS_DEFAULT_LIMIT = 5;

export const listRuns = async (req: Request, res: Response) => {
  const { limit = RUNS_DEFAULT_LIMIT, offset = 0 } = req.query as ListRunsQuery;

  try {
    const { runs, total } = await listBudgetRuns(db, { limit, offset });

    res.status(200).json({ runs, total, limit, offset });
  } catch (err) {
    console.error('GET /jobs/runs failed:', err);
    res.status(500).json({ message: 'internal server error' });
  }
};
