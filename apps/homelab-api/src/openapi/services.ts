import { z } from 'zod';
import type { ZodOpenApiPathsObject } from 'zod-openapi';
import { validationErrorResponse } from './common';
import {
  getServiceOperation,
  listServicesOperation,
} from '../controllers/services';
import { serviceParamsSchema } from '../schemas/services';

const serviceSchema = z.object({
  id: z.string().meta({ example: 'postgres' }),
  name: z.string(),
  group: z.enum(['data', 'apps', 'network']),
  check: z.object({
    description: z.string(),
    target: z.string(),
    portOnly: z.boolean(),
  }),
  usedBy: z.array(z.string()),
  status: z.enum(['healthy', 'warning', 'error', 'unknown']),
  statusReason: z.string(),
  responseTimeMs: z.number().nullable(),
});

const envelope = {
  prometheusReachable: z.boolean(),
  checkedAt: z.string(),
};

const serviceListSchema = z.object({
  ...envelope,
  services: z.array(serviceSchema),
});

const serviceDetailSchema = z.object({
  ...envelope,
  service: serviceSchema,
  history: z
    .object({
      bucketSeconds: z.number(),
      buckets: z.array(
        z.object({
          start: z.number(),
          state: z.enum(['up', 'down', 'unknown']),
        }),
      ),
    })
    .nullable(),
  lastOutage: z
    .object({
      start: z.number(),
      end: z.number().nullable(),
      durationSeconds: z.number(),
      startedBeforeHistory: z.boolean(),
    })
    .nullable(),
  components: z
    .array(z.object({ name: z.string(), status: z.string() }))
    .nullable(),
});

const json = (description: string, schema: z.ZodType) => ({
  description,
  content: { 'application/json': { schema } },
});

export const servicesPaths = {
  '/services': {
    get: {
      ...listServicesOperation,
      responses: { 200: json('Service statuses', serviceListSchema) },
    },
  },
  '/services/{id}': {
    get: {
      ...getServiceOperation,
      requestParams: { path: serviceParamsSchema },
      responses: {
        200: json('Service detail', serviceDetailSchema),
        400: validationErrorResponse,
        404: { description: 'No service with that id' },
      },
    },
  },
} satisfies ZodOpenApiPathsObject;
