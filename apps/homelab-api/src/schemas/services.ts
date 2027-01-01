import { z } from 'zod';

export const serviceParamsSchema = z.object({
  id: z.string().min(1).meta({ example: 'postgres' }),
});

export type ServiceParams = z.infer<typeof serviceParamsSchema>;
