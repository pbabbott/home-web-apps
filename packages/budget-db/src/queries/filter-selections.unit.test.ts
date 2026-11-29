import { ACTIVITY_WEEKS, bucketWeekly } from './filter-selections';

describe('bucketWeekly', () => {
  // Wednesday; its week starts Monday 2026-11-23.
  const now = new Date('2026-11-25T12:00:00Z');

  it('zero-fills a full window', () => {
    expect(bucketWeekly([], now)).toEqual(new Array(ACTIVITY_WEEKS).fill(0));
  });

  it('puts the current week last and earlier weeks before it', () => {
    const series = bucketWeekly(
      [
        { week: '2026-11-23', count: 3 },
        { week: '2026-11-16', count: 2 },
      ],
      now,
    );

    expect(series[ACTIVITY_WEEKS - 1]).toBe(3);
    expect(series[ACTIVITY_WEEKS - 2]).toBe(2);
  });

  it('places the oldest in-window week first and drops older ones', () => {
    const series = bucketWeekly(
      [
        { week: '2025-12-01', count: 5 },
        { week: '2025-11-24', count: 9 },
      ],
      now,
    );

    expect(series[0]).toBe(5);
    expect(series.reduce((a, b) => a + b, 0)).toBe(5);
  });

  it('honours a custom window length', () => {
    expect(bucketWeekly([{ week: '2026-11-23', count: 1 }], now, 4)).toEqual([
      0, 0, 0, 1,
    ]);
  });
});
