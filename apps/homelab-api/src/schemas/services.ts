import { WALL_SLOT_COUNT } from '@abbottland/homelab-db';
import { z } from 'zod';

export const serviceParamsSchema = z.object({
  id: z.string().min(1).meta({ example: 'postgres' }),
});

export type ServiceParams = z.infer<typeof serviceParamsSchema>;

type CheckType = 'http' | 'tcp' | 'redis';

/** Why `target` does not suit the check type, or null when it does. */
export function targetError(checkType: CheckType, target: string) {
  if (checkType === 'http') {
    const url = URL.canParse(target) ? new URL(target) : null;

    return url && ['http:', 'https:'].includes(url.protocol)
      ? null
      : 'target must be an http:// or https:// URL';
  }

  const port = Number(/^[A-Za-z0-9.-]+:(\d{1,5})$/.exec(target)?.[1]);

  return port >= 1 && port <= 65535 ? null : 'target must be host:port';
}

// Shown in the HUD's pixel font, which only has ASCII.
const ascii = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^[\x20-\x7e]*$/, 'use plain ASCII characters');

const slot = z.number().int().min(1).max(WALL_SLOT_COUNT);
const checkType = z.enum(['http', 'tcp', 'redis']);

const fields = {
  slot,
  name: ascii(20),
  checkType,
  target: ascii(300),
  usedBy: z.array(ascii(60)).max(20),
};

export const createServiceBodySchema = z
  .object({ ...fields, usedBy: fields.usedBy.default([]) })
  .superRefine((body, ctx) => {
    const message = targetError(body.checkType, body.target);
    if (message) {
      ctx.addIssue({ code: 'custom', path: ['target'], message });
    }
  });

export type CreateServiceBody = z.infer<typeof createServiceBodySchema>;

export const updateServiceBodySchema = z.object(fields).partial().strict();

export type UpdateServiceBody = z.infer<typeof updateServiceBodySchema>;
