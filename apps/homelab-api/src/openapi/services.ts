import { z } from 'zod';
import type { ZodOpenApiPathsObject } from 'zod-openapi';
import { validationErrorResponse } from './common';
import {
  createServiceOperation,
  deleteServiceOperation,
  getProbeTargetsOperation,
  getServiceOperation,
  listServicesOperation,
  updateServiceOperation,
} from '../controllers/services';
import {
  createServiceBodySchema,
  serviceParamsSchema,
  updateServiceBodySchema,
} from '../schemas/services';

const serviceSchema = z.object({
  id: z.string().meta({ example: 'postgres' }),
  name: z.string(),
  slot: z.number().int(),
  builtIn: z.boolean(),
  checkType: z.enum(['http', 'tcp', 'redis']).nullable(),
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
  registryAvailable: z.boolean(),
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

const body = (schema: z.ZodType) => ({
  content: { 'application/json': { schema } },
});

const writeErrors = {
  400: validationErrorResponse,
  409: { description: 'That hexagon is already in use' },
  503: { description: 'Database unavailable' },
};

export const servicesPaths = {
  '/services': {
    get: {
      ...listServicesOperation,
      responses: { 200: json('Service statuses', serviceListSchema) },
    },
    post: {
      ...createServiceOperation,
      requestBody: body(createServiceBodySchema),
      responses: {
        201: json('Registered', z.object({ id: z.string() })),
        ...writeErrors,
      },
    },
  },
  '/services/targets': {
    get: {
      ...getProbeTargetsOperation,
      responses: {
        200: json(
          'Probe targets',
          z.array(
            z.object({
              targets: z.array(z.string()),
              labels: z.record(z.string(), z.string()),
            }),
          ),
        ),
        503: { description: 'Registry unknown' },
      },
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
    patch: {
      ...updateServiceOperation,
      requestParams: { path: serviceParamsSchema },
      requestBody: body(updateServiceBodySchema),
      responses: {
        204: { description: 'Updated' },
        404: { description: 'No service with that id' },
        ...writeErrors,
      },
    },
    delete: {
      ...deleteServiceOperation,
      requestParams: { path: serviceParamsSchema },
      responses: {
        204: { description: 'Removed' },
        400: { description: 'Built-in services cannot be removed' },
        404: { description: 'No service with that id' },
        503: { description: 'Database unavailable' },
      },
    },
  },
} satisfies ZodOpenApiPathsObject;
