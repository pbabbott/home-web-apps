import { budgetJobSelectSchema } from './budget-jobs';

describe('budgetJobSelectSchema', () => {
  it('accepts a realistic row shape', () => {
    const row = {
      id: '123e4567-e89b-12d3-a456-426614174000',
      operation: 'title_cards',
      status: 'pending',
      parameters: { seasonNumber: 3 },
      workerId: null,
      createdAt: new Date(),
      startedAt: null,
      completedAt: null,
      heartbeatAt: null,
      error: null,
      message: null,
      runId: null,
    };

    const result = budgetJobSelectSchema.safeParse(row);

    expect(result.success).toBe(true);
  });

  it('accepts a completed row', () => {
    const result = budgetJobSelectSchema.safeParse({
      id: '123e4567-e89b-12d3-a456-426614174000',
      operation: 'title_cards',
      status: 'completed',
      parameters: { seasonNumber: 3 },
      workerId: 'worker-1',
      createdAt: new Date(),
      startedAt: new Date(),
      completedAt: new Date(),
      heartbeatAt: new Date(),
      error: null,
      message: 'processed 2 title cards',
      runId: null,
    });

    expect(result.success).toBe(true);
  });

  it('rejects a row with an invalid status', () => {
    const result = budgetJobSelectSchema.safeParse({
      id: '123e4567-e89b-12d3-a456-426614174000',
      operation: 'title_cards',
      status: 'bogus',
      parameters: {},
      workerId: null,
      createdAt: new Date(),
      startedAt: null,
      completedAt: null,
      heartbeatAt: null,
      error: null,
      message: null,
      runId: null,
    });

    expect(result.success).toBe(false);
  });
});
