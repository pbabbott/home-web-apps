'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import {
  OutlinedButton,
  Timeline,
  Typography,
} from '@abbottland/fui-components';
import { useRouter } from 'next/navigation';
import type { BudgetJob, FilterAuditEntry } from '../lib/budget-api';
import {
  DEFAULT_FILTERS,
  countByDay,
  dayKeyOf,
  filterAuditGroups,
  formatDayLabel,
  formatDayMeta,
  groupByDay,
  paginate,
  type AuditFilters,
} from './audit-timeline';
import { AuditEntry } from './AuditEntry';
import { AuditFilterBar } from './AuditFilterBar';
import { groupAuditEntries } from './group-audit-entries';
import { RunsPanel } from './RunsPanel';

const PAGE_SIZE = 25;

const subscribe = () => () => {};

export function AuditClient({
  entries,
  truncated = false,
  ruleIds,
  jobs,
}: {
  entries: FilterAuditEntry[] | null;
  /** The log has older rows than were loaded. */
  truncated?: boolean;
  /** Ids of rules that still exist; null if they could not be loaded. */
  ruleIds: string[] | null;
  /** Recent jobs, grouped into sync runs; null if they could not be loaded. */
  jobs: BudgetJob[] | null;
}) {
  const existingRules = new Set(ruleIds ?? []);
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<AuditFilters>(DEFAULT_FILTERS);
  // Server render and hydration bucket days in UTC; the browser's timezone
  // applies afterwards (same approach as LocalDate).
  const local = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  const groups = useMemo(
    () => (entries ? groupAuditEntries(entries) : null),
    [entries],
  );
  const filtered = useMemo(
    () => (groups ? filterAuditGroups(groups, filters, new Date()) : null),
    [groups, filters],
  );
  const paged = useMemo(
    () => paginate(filtered ?? [], page, PAGE_SIZE),
    [filtered, page],
  );
  const { total, totalPages, page: currentPage } = paged;
  const pageRows = filtered ? paged.items : undefined;
  const days = useMemo(
    () => (pageRows ? groupByDay(pageRows, local) : []),
    [pageRows, local],
  );
  // A day can continue onto the next page, so its count is over the whole list.
  const dayCounts = useMemo(
    () => (filtered ? countByDay(filtered, local) : new Map<string, number>()),
    [filtered, local],
  );

  const now = new Date();
  const todayKey = dayKeyOf(now.toISOString(), local);
  const yesterdayKey = dayKeyOf(
    new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString(),
    local,
  );

  const changeFilters = (next: AuditFilters) => {
    setFilters(next);
    setPage(1);
  };

  return (
    <main className="flex min-h-screen flex-col items-center bg-neutral-800 p-8">
      <div className="flex w-full max-w-5xl flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2">
            <Typography variant="h1" component="h1">
              Audit Log
            </Typography>
            <Typography
              variant="body2"
              className="uppercase tracking-widest text-primary-400"
            >
              Automation events and transaction history
            </Typography>
          </div>
          <OutlinedButton size="small" onClick={() => router.refresh()}>
            Refresh
          </OutlinedButton>
        </div>

        <Typography variant="body2" className="max-w-3xl text-neutral-400">
          Every automatic action taken by a filter rule, newest first. The rule
          text is frozen as it was when the action happened, so editing or
          deleting a rule later never changes this history.
        </Typography>

        <RunsPanel jobs={jobs} />

        {filtered === null || entries === null ? (
          <Typography variant="body2" className="text-red-400">
            Could not load the audit log from budget-api.
          </Typography>
        ) : entries.length === 0 ? (
          <Typography variant="body2" className="text-neutral-400">
            Nothing has been applied yet.
          </Typography>
        ) : (
          <>
            <AuditFilterBar filters={filters} onChange={changeFilters} />

            {total === 0 ? (
              <Typography variant="body2" className="text-neutral-400">
                No events match these filters.
              </Typography>
            ) : (
              <Timeline.Root>
                {days.map((day) => (
                  <Timeline.Group
                    key={day.dayKey}
                    label={formatDayLabel(day.dayKey)}
                    meta={formatDayMeta(
                      day.dayKey,
                      dayCounts.get(day.dayKey) ?? day.groups.length,
                      todayKey,
                      yesterdayKey,
                    )}
                  >
                    {day.groups.map((g) => (
                      <AuditEntry
                        key={g.key}
                        group={g}
                        pulse={
                          g.key === pageRows?.[0]?.key && currentPage === 1
                        }
                        ruleExists={
                          !!g.base.filterSelectionId &&
                          existingRules.has(g.base.filterSelectionId)
                        }
                        rulesLoaded={ruleIds !== null}
                      />
                    ))}
                  </Timeline.Group>
                ))}
              </Timeline.Root>
            )}

            <div className="flex items-center justify-between gap-3 border border-primary-700/40 bg-neutral-900/40 px-4 py-2">
              <Typography variant="body2" className="text-neutral-400">
                {total === 0
                  ? 'No events'
                  : `Showing ${paged.from}–${paged.to} of ${total} events`}
                {total !== (groups?.length ?? 0) &&
                  ` (${groups?.length ?? 0} loaded)`}
                {truncated && ' · older history not loaded'}
              </Typography>
              {totalPages > 1 && (
                <div className="flex items-center gap-3">
                  <OutlinedButton
                    size="small"
                    disabled={currentPage <= 1}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    Previous
                  </OutlinedButton>
                  <Typography variant="body2">
                    Page {currentPage} of {totalPages}
                  </Typography>
                  <OutlinedButton
                    size="small"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    Next
                  </OutlinedButton>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
