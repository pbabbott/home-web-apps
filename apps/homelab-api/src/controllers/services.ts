import { Request, Response } from 'express';
import { listProbeTargets } from '../services/probe-targets';
import { getService, listServices } from '../services/service-status';
import {
  addService,
  editService,
  removeService,
  WallError,
} from '../services/wall-editor';
import type {
  CreateServiceBody,
  ServiceParams,
  UpdateServiceBody,
} from '../schemas/services';
import type { Operation } from './operation';

export const listServicesOperation = {
  summary: 'Every service on the wall with its current status',
  description:
    'Reads the blackbox probe results from Prometheus. A service with no data, or an unreachable Prometheus, is "unknown", never "healthy". "warning" means up now but failed within the last hour, or Harbor answering with an unhealthy component. Without the database the built-ins still show, plus the last known services added in the UI, and registryAvailable is false.',
} satisfies Operation;

export const getServiceOperation = {
  summary: 'One service with its last 24h of checks',
  description:
    'Adds 5 minute history buckets, the last outage and, for Harbor, its component health. history is null when it could not be read.',
} satisfies Operation;

export const getServices = async (_req: Request, res: Response) => {
  try {
    res.status(200).json(await listServices());
  } catch (err) {
    console.error('GET /services failed:', err);
    res.status(500).json({ message: 'internal server error' });
  }
};

export const getServiceById = async (req: Request, res: Response) => {
  const { id } = req.params as ServiceParams;

  try {
    const detail = await getService(id);
    if (!detail) {
      res.status(404).json({ message: 'service not found' });
      return;
    }

    res.status(200).json(detail);
  } catch (err) {
    console.error(`GET /services/${id} failed:`, err);
    res.status(500).json({ message: 'internal server error' });
  }
};

export const createServiceOperation = {
  summary: 'Register a service on a free hexagon',
} satisfies Operation;

export const updateServiceOperation = {
  summary: 'Move or edit a service',
  description: 'Built-in services accept only slot.',
} satisfies Operation;

export const deleteServiceOperation = {
  summary: 'Remove a service added through the API',
} satisfies Operation;

export const getProbeTargetsOperation = {
  summary: 'Prometheus HTTP service discovery for the added services',
  description:
    '503 while the registry is unknown, so that Prometheus keeps its previous targets.',
} satisfies Operation;

const sendError = (res: Response, route: string, err: unknown) => {
  if (err instanceof WallError) {
    res.status(err.status).json({ message: err.message });
    return;
  }

  console.error(`${route} failed:`, err);
  res.status(500).json({ message: 'internal server error' });
};

export const createService = async (req: Request, res: Response) => {
  try {
    const id = await addService(req.body as CreateServiceBody);
    res.status(201).json({ id });
  } catch (err) {
    sendError(res, 'POST /services', err);
  }
};

export const updateService = async (req: Request, res: Response) => {
  const { id } = req.params as ServiceParams;

  try {
    await editService(id, req.body as UpdateServiceBody);
    res.status(204).send();
  } catch (err) {
    sendError(res, `PATCH /services/${id}`, err);
  }
};

export const deleteService = async (req: Request, res: Response) => {
  const { id } = req.params as ServiceParams;

  try {
    await removeService(id);
    res.status(204).send();
  } catch (err) {
    sendError(res, `DELETE /services/${id}`, err);
  }
};

export const getProbeTargets = async (_req: Request, res: Response) => {
  try {
    const targets = await listProbeTargets();
    if (!targets) {
      res.status(503).json({ message: 'database unavailable' });
      return;
    }

    res.status(200).json(targets);
  } catch (err) {
    sendError(res, 'GET /services/targets', err);
  }
};
