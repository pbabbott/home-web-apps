import { Typography } from '@abbottland/fui-components';
import type { FilterAuditEntry } from '../lib/budget-api';

/** One before → after line. A change that did not land is struck through. */
export function ChangeLine({
  entry,
  fallbackFrom,
}: {
  entry: FilterAuditEntry;
  fallbackFrom: string;
}) {
  if (entry.status === 'unchanged') {
    return (
      <Typography variant="body1" component="div">
        <span>{entry.toValue}</span>
        <span className="text-neutral-400"> (already set in YNAB)</span>
      </Typography>
    );
  }

  const applied = entry.status === 'applied';
  return (
    <div className="flex flex-col gap-0.5">
      <Typography
        variant="body1"
        component="div"
        className={applied ? undefined : 'opacity-60'}
      >
        <span className="text-neutral-400">
          {entry.fromValue ?? fallbackFrom}
        </span>
        {' → '}
        <span className={applied ? undefined : 'line-through'}>
          {entry.toValue ?? '—'}
        </span>
        {!applied && (
          <span className="text-neutral-400">
            {' '}
            ({entry.status === 'failed' ? 'failed' : 'not applied'})
          </span>
        )}
      </Typography>
      {entry.error && (
        <Typography variant="caption" className="text-red-400">
          {entry.error}
        </Typography>
      )}
    </div>
  );
}
