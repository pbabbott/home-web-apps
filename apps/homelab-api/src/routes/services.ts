import { Router } from 'express';
import { validateBody, validateParams } from '@abbottland/express';
import {
  createService,
  deleteService,
  getProbeTargets,
  getServiceById,
  getServices,
  updateService,
} from '../controllers/services';
import {
  createServiceBodySchema,
  serviceParamsSchema,
  updateServiceBodySchema,
} from '../schemas/services';

export const servicesRouter = Router();

servicesRouter.get('/services', getServices);
servicesRouter.post(
  '/services',
  validateBody(createServiceBodySchema),
  createService,
);
// Before /services/:id, which would otherwise swallow it.
servicesRouter.get('/services/targets', getProbeTargets);
servicesRouter.get(
  '/services/:id',
  validateParams(serviceParamsSchema),
  getServiceById,
);
servicesRouter.patch(
  '/services/:id',
  validateParams(serviceParamsSchema),
  validateBody(updateServiceBodySchema),
  updateService,
);
servicesRouter.delete(
  '/services/:id',
  validateParams(serviceParamsSchema),
  deleteService,
);
