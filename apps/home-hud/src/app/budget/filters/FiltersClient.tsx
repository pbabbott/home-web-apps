'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, OutlinedButton, Typography } from '@abbottland/fui-components';
import { saveFilterSelection } from '../lib/actions';
import type {
  FilterSelection,
  FilterSelectionInput,
  FilterSelectionListItem,
  YnabReference,
} from '../lib/budget-api';
import { FilterPagination } from './FilterPagination';
import { FilterRuleRow } from './FilterRuleRow';
import { FilterSummaryPanel } from './FilterSummaryPanel';
import { FilterToolbar } from './FilterToolbar';
import {
  DEFAULT_RULE_FILTERS,
  categoryOptions,
  computeSummary,
  filterRules,
  isStale,
  paginate,
  sortRules,
  summarize,
  type RuleFilters,
  type SortKey,
  type StatusFilter,
} from './filter-list';

export function FiltersClient({
  rules,
  reference,
}: {
  rules: FilterSelectionListItem[] | null;
  reference: YnabReference | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<RuleFilters>(DEFAULT_RULE_FILTERS);
  const [sort, setSort] = useState<SortKey>('updated');
  const [pageNumber, setPageNumber] = useState(1);
  // Stale-ness depends on "now"; computed once per data load, not per render.
  const [now] = useState(() => new Date());
  const all = useMemo(() => rules ?? [], [rules]);
  const summary = useMemo(() => computeSummary(all, now), [all, now]);
  const counts: Record<StatusFilter, number> = {
    all: summary.total,
    active: summary.active,
    disabled: summary.disabled,
    stale: summary.stale,
  };
  const page = useMemo(
    () =>
      paginate(
        sortRules(filterRules(all, filters, now, reference), sort),
        pageNumber,
      ),
    [all, filters, sort, now, pageNumber, reference],
  );
  const categories = useMemo(
    () => categoryOptions(all, reference),
    [all, reference],
  );

  async function toggle(rule: FilterSelection, enabled: boolean) {
    setBusy(rule.id);
    setError(null);

    try {
      const input: FilterSelectionInput = {
        name: rule.name,
        enabled,
        planId: rule.planId,
        accountId: rule.accountId,
        payeeId: rule.payeeId,
        payeeMatchType: rule.payeeMatchType,
        payeePattern: rule.payeePattern,
        amountMinMilliunits: rule.amountMinMilliunits,
        amountMaxMilliunits: rule.amountMaxMilliunits,
        categoryId: rule.categoryId,
        autoApprove: rule.autoApprove,
      };

      await saveFilterSelection(rule.id, input);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update rule');
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="flex min-h-screen flex-col gap-8 bg-neutral-800 p-8">
      <Typography variant="h1" component="h1">
        Filter Rules
      </Typography>

      <div className="flex items-center gap-3">
        <Link href="/budget/filters/new">
          <Button size="small">New rule</Button>
        </Link>
        <OutlinedButton size="small" onClick={() => router.refresh()}>
          Refresh
        </OutlinedButton>
      </div>

      {error && (
        <Typography variant="body2" className="text-red-400">
          {error}
        </Typography>
      )}

      {rules === null ? (
        <Typography variant="body2" className="text-red-400">
          Could not load rules from budget-api.
        </Typography>
      ) : rules.length === 0 ? (
        <Typography variant="body2" className="text-neutral-400">
          No rules yet.
        </Typography>
      ) : (
        <>
          <FilterSummaryPanel summary={summary} />
          <FilterToolbar
            filters={filters}
            sort={sort}
            counts={counts}
            categories={categories}
            onFilters={(next) => {
              setFilters(next);
              setPageNumber(1);
            }}
            onSort={(next) => {
              setSort(next);
              setPageNumber(1);
            }}
          />
          {page.rows.length === 0 ? (
            <Typography variant="body2" className="text-neutral-400">
              No rules match these filters.
            </Typography>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {page.rows.map((rule) => (
                <FilterRuleRow
                  key={rule.id}
                  rule={rule}
                  summary={summarize(rule, reference)}
                  stale={isStale(rule, now)}
                  busy={busy === rule.id}
                  onToggle={(enabled) => void toggle(rule, enabled)}
                />
              ))}
            </ul>
          )}
          <FilterPagination page={page} onPage={setPageNumber} />
        </>
      )}
    </main>
  );
}
