import {
  anchorDay,
  normalizePayee,
  scoreCandidates,
  trimOutliers,
  NO_CATEGORY_SCALE,
  SCORE_MAX,
  type CandidateSourceRow,
} from './candidate-scoring';

const row = (
  payeeName: string,
  date: string,
  amountUnits: number,
  extra: Partial<CandidateSourceRow> = {},
): CandidateSourceRow => ({
  payeeId: payeeName,
  payeeName,
  date,
  amountUnits,
  approved: false,
  categoryId: null,
  categoryName: null,
  ...extra,
});

const filed = (categoryId: string, categoryName: string) => ({
  approved: true,
  categoryId,
  categoryName,
});

const monthly = (
  payee: string,
  days: number[],
  amounts: number[],
  extra: Partial<CandidateSourceRow> = {},
  startMonth = 1,
) =>
  days.map((d, i) =>
    row(
      payee,
      `2026-${String(startMonth + i).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      amounts[i],
      extra,
    ),
  );

describe('normalizePayee', () => {
  it('merges Royal Credit Uni variants', () => {
    const keys = [
      'Royal Credit Uni CK-WTH PPD ID: 291880411',
      'Royal Credit Uni SAV-WTH PPD ID: 291880411',
    ].map(normalizePayee);

    expect(new Set(keys)).toEqual(new Set(['royal credit uni']));
  });

  it('strips store numbers', () => {
    expect(normalizePayee('Speedway #1234')).toBe('speedway');
  });
});

describe('anchorDay', () => {
  it('picks the day the group clusters around', () => {
    expect(anchorDay([4, 6, 4, 4, 5, 4])).toBe(4);
  });
});

describe('trimOutliers', () => {
  const r = (a: number) => ({ amountUnits: a });

  it('drops amounts far from the median', () => {
    const { kept, dropped } = trimOutliers([
      r(-155),
      r(-201),
      r(-215),
      r(-356),
      r(-678),
    ]);

    expect(dropped).toEqual([r(-678)]);
    expect(kept).toHaveLength(4);
  });

  it('leaves small groups alone', () => {
    expect(trimOutliers([r(-10), r(-900), r(-12)]).dropped).toEqual([]);
  });
});

describe('scoreCandidates', () => {
  const electric = filed('electric', 'Electric');
  const dining = filed('dining', 'Dining Out');

  // Xcel: monthly bill that swings with the seasons, plus a one-off repair.
  const xcelBills = monthly(
    'Xcel Energy',
    [12, 11, 13, 12],
    [-155, -201, -215, -356],
    electric,
  );
  const xcelRepair = row('Xcel Energy', '2026-03-20', -678, {
    ...filed('contracts', 'Home contracts'),
  });
  const xcelNew = row('Xcel Energy', '2026-05-12', -230);

  // Jamba Juice: weekend treats, irregular days and amounts, always dining.
  const jamba = [
    row('Jamba Juice', '2026-01-04', -18.5, dining),
    row('Jamba Juice', '2026-01-25', -22.1, dining),
    row('Jamba Juice', '2026-03-08', -31.4, dining),
    row('Jamba Juice', '2026-04-19', -15.9, dining),
    row('Jamba Juice', '2026-06-02', -27.3),
  ];

  const loan = monthly(
    'Student Loan',
    [4, 6, 4, 4, 5, 4],
    Array(6).fill(-372.91),
  );
  const gas = [
    row('Speedway', '2026-01-03', -40),
    row('Speedway', '2026-01-17', -60),
    row('Speedway', '2026-02-09', -90),
    row('Speedway', '2026-02-25', -45),
    row('Speedway', '2026-03-02', -70),
    row('Speedway', '2026-03-21', -55),
  ];
  const royal = [
    row('Royal Credit Uni CK-WTH PPD ID: 291880411', '2026-01-15', -100, {
      payeeId: 'a',
    }),
    row('Royal Credit Uni SAV-WTH PPD ID: 291880411', '2026-02-15', -100, {
      payeeId: 'b',
    }),
    row('Royal Credit Uni SAV-WTH PPD ID: 291880411', '2026-03-15', -100, {
      payeeId: 'b',
    }),
  ];

  const result = scoreCandidates([
    ...xcelBills,
    xcelRepair,
    xcelNew,
    ...jamba,
    ...loan,
    ...gas,
    ...royal,
  ]);
  const by = (k: string) => result.find((c) => c.key === k)!;

  it('rates the Xcel electric bill high despite the one-off repair', () => {
    const c = by('xcel energy::electric');

    expect(c.confidence).toBe('high');
    expect(c.categoryName).toBe('Electric');
    expect(c.evidenceCount).toBe(4);
    expect(c.breakdown.find((l) => l.id === 'consistency')!.points).toBe(55);
    // The repair is far outside the 155-356 band, so it is not a conflict.
    expect(c.categoryMix).toContainEqual({
      categoryName: 'Home contracts',
      count: 1,
      excluded: true,
    });
    expect(c.suggestedAmountMin).toBeLessThanOrEqual(-356);
    expect(c.suggestedAmountMax).toBeGreaterThanOrEqual(-155);
    expect(c.wouldFixCount).toBe(1);
  });

  it('lists every transaction with its role', () => {
    const c = by('xcel energy::electric');
    const status = (amt: number) =>
      c.transactions.find((t) => t.amountUnits === amt)!.status;

    expect(c.transactions).toHaveLength(6);
    expect(status(-678)).toBe('other_category');
    expect(status(-356)).toBe('included');
    expect(status(-230)).toBe('would_fix');
    expect(c.transactions[0].date >= c.transactions[5].date).toBe(true);
  });

  it('does not propose a rule for the single repair', () => {
    expect(result.some((c) => c.key === 'xcel energy::contracts')).toBe(false);
  });

  it('rates Jamba Juice high from category history alone', () => {
    const c = by('jamba juice::dining');

    expect(c.confidence).toBe('high');
    expect(c.suggestedAmountMin).toBeNull();
    expect(c.suggestedAmountMax).toBeNull();
    expect(c.wouldFixCount).toBe(1);
    // Low cadence and date regularity cost points but don't sink it.
    expect(c.breakdown.find((l) => l.id === 'date')!.points).toBeLessThan(5);
  });

  it('breakdown lines sum to the score', () => {
    for (const c of result) {
      const sum = c.breakdown.reduce((a, l) => a + l.points, 0);

      expect(Math.abs(sum - c.score)).toBeLessThan(0.15);
    }
  });

  it('caps never-categorized payees below high', () => {
    const c = by('student loan::none');

    expect(c.categoryId).toBeNull();
    expect(c.score).toBeLessThanOrEqual(
      NO_CATEGORY_SCALE * (100 - SCORE_MAX.consistency),
    );
    expect(c.confidence).toBe('medium');
    expect(c.breakdown.some((l) => l.id === 'consistency')).toBe(false);
  });

  it('ranks irregular uncategorized spend low and last', () => {
    expect(by('speedway::none').confidence).toBe('low');
    expect(result[result.length - 1].key).toBe('speedway::none');
  });

  it('merges payee spellings', () => {
    const r = by('royal credit uni::none');

    expect(r.payeeNames).toHaveLength(2);
    expect(r.payeeId).toBeNull();
    expect(r.transactionCount).toBe(3);
  });

  it('skips payees with fewer than 3 transactions', () => {
    expect(scoreCandidates(loan.slice(0, 2))).toEqual([]);
  });

  it('penalizes a payee whose latest transaction was filed differently', () => {
    const drifted = scoreCandidates([
      ...monthly('Gym', [5, 5, 5, 5], Array(4).fill(-30), dining),
      row('Gym', '2026-06-05', -30, filed('fitness', 'Fitness')),
    ]);

    expect(
      drifted
        .find((c) => c.categoryId === 'dining')!
        .breakdown.some((l) => l.id === 'drift' && l.points < 0),
    ).toBe(true);
  });

  it('flags payees already covered by an enabled rule', () => {
    const covered = scoreCandidates(loan, [
      {
        enabled: true,
        payeeId: null,
        payeeMatchType: 'starts_with',
        payeePattern: 'student',
      },
    ]);
    const disabled = scoreCandidates(loan, [
      {
        enabled: false,
        payeeId: 'Student Loan',
        payeeMatchType: null,
        payeePattern: null,
      },
    ]);

    expect(covered[0].coveredByRule).toBe(true);
    expect(disabled[0].coveredByRule).toBe(false);
  });
});
