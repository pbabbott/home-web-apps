import { Badge, Timeline, Typography } from '@abbottland/fui-components';
import Link from 'next/link';
import { LocalDate } from '../lib/LocalDate';
import type { FilterAuditEntry } from '../lib/budget-api';
import { formatUnits } from '../lib/budget-display';
import { ChangeLine } from './ChangeLine';
import type { AuditGroup } from './group-audit-entries';

const statusColor = {
  applied: 'success',
  unchanged: 'primary',
  skipped_conflict: 'warning',
  failed: 'error',
} as const;

/** Dots stay primary unless something needs attention. */
const dotColor = {
  applied: 'primary',
  unchanged: 'primary',
  skipped_conflict: 'warning',
  failed: 'error',
} as const;

const statusLabel: Record<FilterAuditEntry['status'], string> = {
  applied: 'Applied',
  unchanged: 'Already set',
  skipped_conflict: 'Skipped',
  failed: 'Failed',
};

/** One audit event on the timeline: summary row + expandable change detail. */
export function AuditEntry({
  group,
  ruleExists,
  rulesLoaded,
  pulse,
}: {
  group: AuditGroup;
  ruleExists: boolean;
  rulesLoaded: boolean;
  pulse?: boolean;
}) {
  const { base, categorize, approve, status } = group;
  const amount = base.transactionAmount / 1000;
  const color = statusColor[status];
  const summaryChange =
    categorize?.toValue ?? approve?.toValue ?? 'No change recorded';

  return (
    <Timeline.Item
      color={dotColor[status]}
      pulse={pulse}
      toggleLabel={`Details for ${base.payeeName ?? 'transaction'}`}
      summary={
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 py-2">
          <Typography
            variant="body2"
            component="span"
            className="w-24 shrink-0 text-neutral-400"
          >
            <LocalDate iso={group.appliedAt} format="time" />
          </Typography>
          <div className="flex min-w-48 flex-1 flex-col">
            <Typography variant="h6" component="span" className="truncate">
              {base.payeeName ?? '—'}
            </Typography>
            <Typography variant="caption" className="text-neutral-400">
              {base.ruleDescription} · Rule:{' '}
              {base.filterSelectionId && ruleExists ? (
                <Link
                  href={`/budget/filters/${base.filterSelectionId}`}
                  className="text-primary-500 underline"
                >
                  {base.ruleName}
                </Link>
              ) : (
                <>
                  {base.ruleName}
                  {base.filterSelectionId && rulesLoaded && ' (deleted)'}
                </>
              )}
            </Typography>
          </div>
          <Typography
            variant="h6"
            component="span"
            className={amount > 0 ? 'text-green-400' : undefined}
          >
            {formatUnits(amount)}
          </Typography>
          <Badge color={color}>{statusLabel[status]}</Badge>
          <div className="flex min-w-40 flex-col">
            <Typography variant="caption" className="text-neutral-400">
              {categorize ? 'Categorized as' : 'Set to'}
            </Typography>
            <Typography
              variant="body2"
              component="span"
              className="truncate text-primary-400"
            >
              {summaryChange}
            </Typography>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-2">
        {categorize && (
          <ChangeLine entry={categorize} fallbackFrom="uncategorized" />
        )}
        {approve && <ChangeLine entry={approve} fallbackFrom="unapproved" />}
        <Typography variant="caption" className="text-neutral-400">
          Transaction {base.transactionDate}
          {base.accountName ? ` · ${base.accountName}` : ''}
          {base.jobId ? ` · job ${base.jobId.slice(0, 8)}` : ''}
        </Typography>
      </div>
    </Timeline.Item>
  );
}
