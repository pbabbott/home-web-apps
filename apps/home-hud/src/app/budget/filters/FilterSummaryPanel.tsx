import { TransparentPanel, Typography } from '@abbottland/fui-components';
import { Sparkline } from './Sparkline';
import type { FilterSummary } from './filter-list';

function Stat({
  value,
  label,
  className = '',
}: {
  value: number;
  label: string;
  className?: string;
}) {
  return (
    <div className="flex flex-col">
      <Typography variant="h3" component="span" className={className}>
        {value}
      </Typography>
      <Typography
        variant="caption"
        component="span"
        className="uppercase tracking-widest text-neutral-400"
      >
        {label}
      </Typography>
    </div>
  );
}

/** Transparent overview strip: rule counts plus the combined weekly graph. */
export function FilterSummaryPanel({ summary }: { summary: FilterSummary }) {
  return (
    <TransparentPanel
      color="dark"
      className="flex flex-wrap items-center gap-x-10 gap-y-4 p-4"
      aria-label="Rule summary"
    >
      <Stat value={summary.total} label="Total rules" />
      <Stat
        value={summary.active}
        label="Active"
        className="text-success-400"
      />
      <Stat
        value={summary.disabled}
        label="Disabled"
        className="text-neutral-400"
      />
      <Stat
        value={summary.stale}
        label="Stale"
        className={summary.stale > 0 ? 'text-warning-400' : 'text-neutral-400'}
      />
      <div className="flex min-w-[260px] flex-1 items-center gap-4">
        <Sparkline
          values={summary.weekly}
          height={40}
          label="All rules: applications per week, last 12 months"
          className="h-10 min-w-[160px] flex-1"
        />
        <Stat value={summary.appliedRecently} label="Applied (4 wk)" />
      </div>
    </TransparentPanel>
  );
}
