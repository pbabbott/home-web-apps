import { CandidatesClient } from './CandidatesClient';
import { DEFAULT_RANGE_MONTHS, RANGE_OPTIONS } from './candidate-helpers';
import { getCandidates, getPlans, type Candidate } from '../lib/budget-api';

async function load<T>(what: string, fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (err) {
    console.error(`Failed to load ${what} from budget-api:`, err);
    return null;
  }
}

export default async function CandidatesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  // Un-approved only by default; `?unapproved=0` shows everything.
  const unapprovedOnly = query.unapproved !== '0';
  const includeCovered = query.covered === '1';
  const requested = Number(query.months);
  const months = RANGE_OPTIONS.some((o) => o.months === requested)
    ? requested
    : DEFAULT_RANGE_MONTHS;
  const plans = await load('plans', getPlans);
  const planId = plans?.[0]?.id;
  const candidates: Candidate[] | null = planId
    ? await load('candidates', () =>
        getCandidates(planId, {
          unapprovedOnly,
          includeCovered,
          sinceMonths: months,
        }),
      )
    : null;

  return (
    <CandidatesClient
      candidates={candidates}
      unapprovedOnly={unapprovedOnly}
      includeCovered={includeCovered}
      months={months}
    />
  );
}
