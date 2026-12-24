import {
  createRuleHref,
  filterCandidates,
  formatPoints,
  summarize,
  ALL_CONFIDENCE,
} from '../../src/app/budget/candidates/candidate-helpers';
import type { Candidate } from '../../src/app/budget/lib/budget-api';

const candidate = (over: Partial<Candidate> = {}): Candidate => ({
  key: 'xcel energy::electric',
  payeeName: 'Xcel Energy',
  payeeNames: ['Xcel Energy'],
  payeeId: 'p1',
  commonPrefix: 'Xcel Energy',
  categoryId: 'electric',
  categoryName: 'Electric',
  score: 90,
  confidence: 'high',
  breakdown: [],
  evidenceCount: 4,
  outlierCount: 0,
  transactionCount: 5,
  unapprovedCount: 1,
  wouldFixCount: 1,
  lastDate: '2026-05-12',
  schedule: '~12th monthly',
  anchorDay: 12,
  amountMin: -356,
  amountMax: -155,
  amountMean: 231.75,
  amountCv: 0.3,
  suggestedAmountMin: null,
  suggestedAmountMax: null,
  monthly: [
    { month: '2026-01', count: 1, total: 155 },
    { month: '2026-02', count: 2, total: 400 },
  ],
  categoryMix: [],
  transactions: [],
  coveredByRule: false,
  reasons: [],
  ...over,
});

describe('createRuleHref', () => {
  it('prefills payee and category', () => {
    const url = new URL(createRuleHref(candidate()), 'http://x');

    expect(url.searchParams.get('payeeId')).toBe('p1');
    expect(url.searchParams.get('categoryId')).toBe('electric');
    expect(url.searchParams.has('amountMin')).toBe(false);
  });

  it('adds the amount band when suggested', () => {
    const url = new URL(
      createRuleHref(
        candidate({ suggestedAmountMin: -427.2, suggestedAmountMax: -124 }),
      ),
      'http://x',
    );

    expect(url.searchParams.get('amountMin')).toBe('-427.2');
    expect(url.searchParams.get('amountMax')).toBe('-124');
  });

  it('falls back to a text pattern without a single payee id', () => {
    const url = new URL(
      createRuleHref(candidate({ payeeId: null, categoryId: null })),
      'http://x',
    );

    expect(url.searchParams.get('matchType')).toBe('starts_with');
    expect(url.searchParams.get('pattern')).toBe('Xcel Energy');
    expect(url.searchParams.has('categoryId')).toBe(false);
  });
});

describe('filterCandidates', () => {
  const list = [
    candidate(),
    candidate({ key: 'b', confidence: 'low', categoryName: null }),
  ];

  it('filters by confidence and category', () => {
    expect(
      filterCandidates(list, {
        confidence: { ...ALL_CONFIDENCE, low: false },
        category: null,
      }),
    ).toHaveLength(1);
    expect(
      filterCandidates(list, {
        confidence: ALL_CONFIDENCE,
        category: 'Electric',
      }),
    ).toHaveLength(1);
  });
});

describe('summarize', () => {
  it('totals and counts each confidence band', () => {
    const s = summarize([candidate(), candidate({ confidence: 'low' })]);

    expect(s.total).toBe(2);
    expect(s.high).toBe(1);
    expect(s.wouldFix).toBe(2);
    expect(s.medium).toBe(0);
    expect(s.low).toBe(1);
  });
});

describe('formatPoints', () => {
  it('signs points', () => {
    expect(formatPoints(12)).toBe('+12.0');
    expect(formatPoints(-10)).toBe('-10.0');
  });
});
