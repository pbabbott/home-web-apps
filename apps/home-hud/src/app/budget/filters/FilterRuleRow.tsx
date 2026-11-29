import { useState } from 'react';
import Link from 'next/link';
import {
  Badge,
  ChevronToggle,
  OutlinedButton,
  Switch,
  Typography,
} from '@abbottland/fui-components';
import { LocalDate } from '../lib/LocalDate';
import type { FilterSelectionListItem } from '../lib/budget-api';
import { Sparkline } from './Sparkline';
import { sumWeekly, trailingQuietWeeks, type RuleSummary } from './filter-list';

function Lines({
  title,
  lines,
}: {
  title: string;
  lines: RuleSummary['actions'];
}) {
  return (
    <div className="flex flex-col gap-1">
      <Typography
        variant="caption"
        component="h4"
        className="uppercase tracking-widest text-primary-400"
      >
        {title}
      </Typography>
      {lines.length === 0 ? (
        <Typography variant="caption" className="text-neutral-400">
          None
        </Typography>
      ) : (
        lines.map((line, i) => (
          <Typography key={i} variant="caption">
            <span className="text-neutral-400">{line.label}: </span>
            {line.value}
          </Typography>
        ))
      )}
    </div>
  );
}

/** One rule as a collapsible row: header stats + graph, details on expand. */
export function FilterRuleRow({
  rule,
  summary,
  stale,
  busy,
  onToggle,
}: {
  rule: FilterSelectionListItem;
  summary: RuleSummary;
  stale: boolean;
  busy: boolean;
  onToggle: (enabled: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const detailsId = `rule-${rule.id}-details`;
  const applied = sumWeekly(rule.weeklyApplied);

  return (
    <li
      className={`border bg-neutral-900/30 ${open ? 'border-primary-500/60' : 'border-neutral-700'} ${rule.enabled ? '' : 'opacity-70'}`}
    >
      <div className="flex items-center gap-3 px-3 py-1.5">
        <Switch
          checked={rule.enabled}
          disabled={busy}
          onCheckedChange={onToggle}
          aria-label={`Enable ${rule.name}`}
        />
        <button
          type="button"
          // Mouse shortcut only: the ChevronToggle is the accessible control.
          tabIndex={-1}
          onClick={() => setOpen(!open)}
          className="flex min-w-0 flex-1 flex-wrap items-center gap-x-5 gap-y-1 text-left"
        >
          <span className="flex min-w-[200px] flex-1 flex-col">
            <span className="flex items-center gap-2">
              <Typography variant="h5" component="span" className="truncate">
                {rule.name}
              </Typography>
              {stale && <Badge color="warning">Stale</Badge>}
              {!rule.enabled && <Badge color="dark">Disabled</Badge>}
            </span>
            <Typography
              variant="caption"
              component="span"
              className="truncate text-neutral-400"
            >
              {summary.when || 'All transactions'}
              {summary.then && ` → ${summary.then}`}
            </Typography>
          </span>
          <span className="flex flex-col">
            <Typography variant="body2" component="span">
              {applied} applied
            </Typography>
            <Typography
              variant="caption"
              component="span"
              className="text-neutral-400"
            >
              last 12 months
            </Typography>
          </span>
          <Sparkline
            values={rule.weeklyApplied}
            tone={rule.enabled ? 'primary' : 'neutral'}
            flagQuietWeeks={stale ? trailingQuietWeeks(rule.weeklyApplied) : 0}
            label={`${rule.name}: applications per week, last 12 months`}
            className="h-7 w-44"
          />
          <span className="flex min-w-[170px] flex-col">
            <Typography variant="caption" component="span">
              <span className="text-neutral-400">Applied </span>
              {rule.lastAppliedAt ? (
                <LocalDate iso={rule.lastAppliedAt} />
              ) : (
                'never'
              )}
            </Typography>
            <Typography
              variant="caption"
              component="span"
              className="text-neutral-400"
            >
              Updated <LocalDate iso={rule.updatedAt} />
            </Typography>
          </span>
        </button>
        <ChevronToggle
          open={open}
          className="p-1"
          aria-controls={detailsId}
          aria-label={`${open ? 'Collapse' : 'Expand'} ${rule.name}`}
          onClick={() => setOpen(!open)}
        />
      </div>

      {open && (
        <div
          id={detailsId}
          className="flex flex-wrap items-start gap-x-10 gap-y-4 border-t border-neutral-700 p-4"
        >
          <Lines title="Conditions" lines={summary.conditions} />
          <Typography variant="body2" component="span" aria-hidden>
            →
          </Typography>
          <Lines title="Actions" lines={summary.actions} />
          {rule.auditEntryCount > rule.auditAppliedCount && (
            <Typography variant="caption" className="text-neutral-400">
              {rule.auditEntryCount - rule.auditAppliedCount} skipped/failed
              (see Audit)
            </Typography>
          )}
          <Link href={`/budget/filters/${rule.id}`} className="ml-auto">
            <OutlinedButton size="small">Edit rule</OutlinedButton>
          </Link>
        </div>
      )}
    </li>
  );
}
