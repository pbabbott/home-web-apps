import { Request, Response } from 'express';
import { getService, listServices } from '../services/service-status';
import type { ServiceParams } from '../schemas/services';
import type { Operation } from './operation';

export const listServicesOperation = {
  summary: 'Current status of the key homelab services',
  description:
    'Reads the blackbox probe results from Prometheus. A service with no data, or an unreachable Prometheus, is "unknown", never "healthy". "warning" means up now but failed within the last hour, or Harbor answering with an unhealthy component. Works without the database.',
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
