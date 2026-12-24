'use client';

import { Icon } from '@abbottland/fui-icons';
import {
  Badge,
  Modal,
  ModalContent,
  ModalDescription,
  ModalTitle,
  ModalTrigger,
  OutlinedButton,
  Typography,
} from '@abbottland/fui-components';
import type { Candidate, CandidateTxnStatus } from '../lib/budget-api';
import { formatUnits } from '../lib/budget-display';

const STATUS: Record<
  CandidateTxnStatus,
  {
    label: string;
    color: 'success' | 'warning' | 'error' | 'dark';
    note: string;
  }
> = {
  included: {
    label: 'Included',
    color: 'success',
    note: 'Counts toward the score',
  },
  outlier: {
    label: 'Outlier',
    color: 'warning',
    note: 'Same category, amount too far from typical',
  },
  other_category: {
    label: 'Other category',
    color: 'error',
    note: 'Filed under a different category',
  },
  would_fix: {
    label: 'Would fix',
    color: 'dark',
    note: 'The rule would categorize and approve this',
  },
  unmatched: {
    label: 'Not matched',
    color: 'dark',
    note: 'Outside the rule',
  },
};

const ORDER: CandidateTxnStatus[] = [
  'included',
  'outlier',
  'other_category',
  'would_fix',
  'unmatched',
];

/** Lists every transaction behind a proposal, with why it is in or out. */
export function InspectModal({ candidate: c }: { candidate: Candidate }) {
  const counts = ORDER.map((s) => ({
    status: s,
    n: c.transactions.filter((t) => t.status === s).length,
  })).filter((x) => x.n > 0);

  return (
    <Modal>
      <ModalTrigger asChild>
        <OutlinedButton size="small">
          <span className="inline-flex items-center gap-2">
            <Icon
              name="radix-magnifying-glass"
              size={14}
              className="shrink-0"
            />
            Inspect transactions
          </span>
        </OutlinedButton>
      </ModalTrigger>
      <ModalContent
        color="secondary"
        className="flex max-h-[85vh] max-w-3xl flex-col"
      >
        <ModalTitle>
          {c.payeeName}
          {c.categoryName ? ` - ${c.categoryName}` : ''}
        </ModalTitle>
        <ModalDescription>
          Every transaction for this payee and how this proposal treats it.
        </ModalDescription>

        <div className="mt-3 flex flex-wrap gap-2">
          {counts.map(({ status, n }) => (
            <Badge key={status} color={STATUS[status].color}>
              {STATUS[status].label} {n}
            </Badge>
          ))}
        </div>

        <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
          <ul className="flex flex-col">
            {c.transactions.map((t, i) => {
              const s = STATUS[t.status];
              const dim = t.status === 'unmatched';

              return (
                <li
                  key={`${t.date}-${i}`}
                  className={`grid grid-cols-[5.5rem_1fr_auto] items-center gap-x-3 gap-y-1 border-b border-neutral-800 py-2 ${dim ? 'opacity-60' : ''}`}
                >
                  <Typography variant="body2" component="span">
                    {t.date}
                  </Typography>
                  <Typography
                    variant="body2"
                    component="span"
                    className="truncate text-neutral-100"
                  >
                    {t.categoryName ?? 'Uncategorized'}
                  </Typography>
                  <Typography
                    variant="body2"
                    component="span"
                    className="text-right"
                  >
                    {formatUnits(t.amountUnits)}
                  </Typography>
                  <div className="col-span-3 flex flex-wrap items-center gap-2">
                    <Badge color={s.color}>{s.label}</Badge>
                    <Typography
                      variant="caption"
                      component="span"
                      className="text-neutral-400"
                    >
                      {s.note}
                    </Typography>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </ModalContent>
    </Modal>
  );
}
