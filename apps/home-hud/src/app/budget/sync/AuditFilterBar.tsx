'use client';

import {
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  TransparentPanel,
} from '@abbottland/fui-components';
import type { AuditFilters, RangeFilter } from './audit-timeline';

const RANGES: { value: RangeFilter; label: string }[] = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: 'all', label: 'All loaded' },
];

/** Transparent dark panel: date-range dropdown and search. */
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
      <div className="flex flex-wrap items-center gap-3">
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
