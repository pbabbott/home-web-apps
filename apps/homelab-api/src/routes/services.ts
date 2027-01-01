import { Router } from 'express';
import { validateParams } from '@abbottland/express';
import { getServiceById, getServices } from '../controllers/services';
import { serviceParamsSchema } from '../schemas/services';

export const servicesRouter = Router();

servicesRouter.get('/services', getServices);
servicesRouter.get(
  '/services/:id',
  validateParams(serviceParamsSchema),
  getServiceById,
);
