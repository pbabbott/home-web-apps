import {
  collectAuditPages,
  type FilterAuditEntry,
} from '../../src/app/budget/lib/budget-api';

const row = (n: number) => ({ id: String(n) }) as FilterAuditEntry;

/** A newest-first remote with `total` rows, like GET /filter-selections/audit. */
const remote = (total: number) => {
  const calls: [number, number][] = [];
  const fetchPage = async (limit: number, offset: number) => {
    calls.push([limit, offset]);

    return Array.from(
      { length: Math.max(0, Math.min(limit, total - offset)) },
      (_, i) => row(offset + i),
    );
  };

  return { fetchPage, calls };
};

describe('collectAuditPages', () => {
  it('loads every row across pages, in order, with no duplicates', async () => {
    const { fetchPage, calls } = remote(1203);
    const { entries, truncated } = await collectAuditPages(
      fetchPage,
      5000,
      500,
    );

    expect(entries.map((e) => e.id)).toEqual(
      Array.from({ length: 1203 }, (_, i) => String(i)),
    );
    expect(truncated).toBe(false);
    expect(calls).toEqual([
      [500, 0],
      [500, 500],
      [500, 1000],
    ]);
  });

  it('stops after a short page, and after an empty log', async () => {
    expect(
      (await collectAuditPages(remote(81).fetchPage)).entries,
    ).toHaveLength(81);
    expect(await collectAuditPages(remote(0).fetchPage)).toEqual({
      entries: [],
      truncated: false,
    });
  });

  it('is not truncated when the log is exactly the cap', async () => {
    const { entries, truncated } = await collectAuditPages(
      remote(1000).fetchPage,
      1000,
      500,
    );

    expect(entries).toHaveLength(1000);
    expect(truncated).toBe(false);
  });

  it('reports truncation when the log is larger than the cap', async () => {
    const { entries, truncated } = await collectAuditPages(
      remote(1001).fetchPage,
      1000,
      500,
    );

    expect(entries).toHaveLength(1000);
    expect(truncated).toBe(true);
  });
});
