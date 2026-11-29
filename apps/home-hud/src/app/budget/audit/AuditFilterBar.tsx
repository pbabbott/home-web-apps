'use client';

import {
  Input,
  OutlinedButton,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  TransparentPanel,
  Typography,
} from '@abbottland/fui-components';
import type { AuditFilters, RangeFilter, StatusFilter } from './audit-timeline';

const STATUSES: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All events' },
  { value: 'applied', label: 'Applied' },
  { value: 'unchanged', label: 'Already set' },
  { value: 'skipped_conflict', label: 'Skipped' },
  { value: 'failed', label: 'Failed' },
];

const RANGES: { value: RangeFilter; label: string }[] = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: 'all', label: 'All loaded' },
];

/** Transparent dark panel: status chips, search and the date-range dropdown. */
export function AuditFilterBar({
  filters,
  onChange,
}: {
  filters: AuditFilters;
  onChange: (next: AuditFilters) => void;
}) {
  return (
    <TransparentPanel
      color="dark"
      className="flex flex-wrap items-center gap-3 p-3"
    >
      <Typography
        variant="caption"
        component="span"
        className="uppercase tracking-widest text-primary-400"
      >
        Filter:
      </Typography>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Status">
        {STATUSES.map((s) => (
          <OutlinedButton
            key={s.value}
            size="small"
            aria-pressed={filters.status === s.value}
            selected={filters.status === s.value}
            onClick={() => onChange({ ...filters, status: s.value })}
          >
            {s.label}
          </OutlinedButton>
        ))}
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-3">
        <Select
          value={filters.range}
          onValueChange={(v) =>
            onChange({ ...filters, range: v as RangeFilter })
          }
        >
          <SelectTrigger
            aria-label="Date range"
            size="small"
            className="min-w-[160px]"
          />
          <SelectContent label="Date range">
            {RANGES.map((r) => (
              <SelectItem key={r.value} value={r.value}>
                {r.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="search"
          color="primary"
          aria-label="Search events"
          placeholder="Search events…"
          value={filters.query}
          onChange={(e) => onChange({ ...filters, query: e.target.value })}
          className="min-w-[220px]"
        />
      </div>
    </TransparentPanel>
  );
}
