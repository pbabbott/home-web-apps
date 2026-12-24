'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Button, OutlinedButton, Typography } from '@abbottland/fui-components';
import { Icon } from '@abbottland/fui-icons';
import { LocalDate } from '../lib/LocalDate';
import { createJob, type BudgetJobRequest } from '../lib/actions';
import type { BudgetJob, RunsPage } from '../lib/budget-api';
import {
  groupJobsIntoRuns,
  syncJobType,
  type SyncRun,
} from '../lib/budget-display';

const POLL_MS = 4000;

// prettier-ignore
const FULL_SYNC_WARNING = 'A full sync re-downloads the configured plan from scratch (7 of YNAB\'s 200 requests/hour and a lot of stored data). Continue?';

const REBUILD_WARNING =
  'Rebuild deletes the typed YNAB tables and re-creates them from the stored raw responses. It makes no YNAB API calls. Continue?';

const APPLY_RULES_WARNING =
  'This applies your enabled filter rules now: matching unapproved transactions are categorized and/or approved in YNAB (a few API requests). Every change is recorded below. Continue?';

const isActive = (run: SyncRun) =>
  run.status === 'pending' || run.status === 'processing';

const glyph: Record<BudgetJob['status'], { icon: string; color: string }> = {
  completed: { icon: 'radix-check', color: 'text-emerald-400' },
  failed: { icon: 'radix-cross-2', color: 'text-red-400' },
  processing: { icon: 'radix-dot', color: 'text-primary-400 animate-pulse' },
  pending: { icon: 'radix-circle', color: 'text-amber-400' },
};

function Step({ job }: { job: BudgetJob }) {
  const { icon, color } = glyph[job.status];

  return (
    <span
      title={job.error ?? job.message ?? job.status}
      className="inline-flex w-32 items-center justify-between gap-1 border border-neutral-600 px-2 py-0.5"
    >
      {syncJobType(job).replace(/ \(.*\)/, '')}
      <Icon
        name={icon}
        size={16}
        className={`shrink-0 ${color}`}
        title={job.status}
      />
    </span>
  );
}

/** A job chain: sync -> transform -> apply. A run has one, plus one per follow-up re-sync. */
function splitCycles(jobs: BudgetJob[]): BudgetJob[][] {
  const cycles: BudgetJob[][] = [];

  for (const job of jobs) {
    if (job.operation === 'ynab_sync' || cycles.length === 0) cycles.push([]);
    cycles[cycles.length - 1].push(job);
  }

  return cycles;
}

function Pipeline({ jobs }: { jobs: BudgetJob[] }) {
  return (
    <Typography variant="body2" component="span">
      <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
        {jobs.map((job, i) => (
          <span key={job.id} className="inline-flex items-center gap-2">
            {i > 0 && (
              <Icon
                name="radix-arrow-right"
                size={14}
                className="shrink-0 text-primary-400"
                title="then"
              />
            )}
            <Step job={job} />
          </span>
        ))}
      </span>
    </Typography>
  );
}

/**
 * One block per run: a column per cycle, each with a header (the run time, or "re-sync after rule
 * changes") above its sync -> transform -> apply pipeline. Apply rules queues the re-sync (same run)
 * when it changes YNAB.
 */
function RunRow({ run }: { run: SyncRun }) {
  const failed = run.jobs.find((j) => j.status === 'failed');
  const [first, ...followUps] = splitCycles(run.jobs);

  return (
    <li className="flex flex-col gap-1 py-2">
      <div className="flex flex-wrap gap-x-10 gap-y-3">
        <div className="flex flex-col gap-1">
          <Typography variant="body2" component="span">
            <LocalDate iso={run.startedAt} />
          </Typography>
          <Pipeline jobs={first} />
        </div>
        {followUps.map((cycle) => (
          <div
            key={cycle[0].id}
            className="flex flex-col gap-1"
            title="Apply rules changed transactions in YNAB, so the run re-synced to pull those changes back in."
          >
            <Typography variant="body2" component="span">
              <span className="inline-flex items-center gap-1 text-primary-400">
                <Icon
                  name="radix-reload"
                  size={14}
                  className="shrink-0 text-primary-400"
                  title="re-sync"
                />
                re-sync after rule changes
              </span>
            </Typography>
            <Pipeline jobs={cycle} />
          </div>
        ))}
      </div>
      {failed?.error && (
        <Typography variant="body2">
          <span className="text-red-400">{failed.error}</span>
        </Typography>
      )}
    </li>
  );
}

/** Newer/Older controls; the page lives in the URL (?runsPage=N) so it survives refresh and sharing. */
function RunsPager({
  page,
  pageSize,
  total,
  onGo,
}: {
  page: number;
  pageSize: number;
  total: number;
  onGo: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <OutlinedButton
        size="small"
        color="secondary"
        disabled={page <= 1}
        onClick={() => onGo(page - 1)}
      >
        Newer
      </OutlinedButton>
      <OutlinedButton
        size="small"
        color="secondary"
        disabled={page >= pages}
        onClick={() => onGo(page + 1)}
      >
        Older
      </OutlinedButton>
      <Typography variant="body2" component="span">
        Runs {first}-{last} of {total} · page {page} of {pages}
      </Typography>
    </div>
  );
}

/**
 * Run YNAB Sync + one server-side page of recent runs, each shown as its sync -> transform -> apply
 * pipeline. Collapsed it shows only the latest run; expanded it shows the whole page and the pager.
 */
export function RunsPanel({ runsPage }: { runsPage: RunsPage | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showMore, setShowMore] = useState(false);

  const runs = groupJobsIntoRuns(runsPage?.jobs ?? null);
  const page = runsPage?.page ?? 1;
  const active = runs.some(isActive);
  // Landing on an older page (?runsPage=N) means the user wants the list, so start expanded.
  const [open, setOpen] = useState(page > 1);

  const goToPage = (next: number) =>
    router.push(next <= 1 ? pathname : `${pathname}?runsPage=${next}`, {
      scroll: false,
    });

  const toggle = () => {
    // Collapsed always shows the newest run, which lives on page 1.
    if (open && page > 1) goToPage(1);
    setOpen(!open);
  };

  // Follow a run to completion without making the user hit Refresh.
  useEffect(() => {
    if (!active) return;

    const timer = setInterval(() => router.refresh(), POLL_MS);

    return () => clearInterval(timer);
  }, [active, router]);

  async function start(request: BudgetJobRequest) {
    setSubmitting(true);
    setSubmitError(null);

    try {
      await createJob(request);
      // The new run is the newest, so it is on page 1.
      if (page > 1) goToPage(1);
      else router.refresh();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Failed to start job',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const confirmed = (warning: string, request: BudgetJobRequest) => () => {
    if (window.confirm(warning)) void start(request);
  };

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto flex items-baseline gap-3">
          <Typography variant="h6" component="h2">
            Sync runs
          </Typography>
          {runsPage && (
            <Typography variant="body2" component="span">
              {runsPage.total} total
            </Typography>
          )}
        </div>
        <Button
          size="small"
          disabled={submitting}
          onClick={() => void start({ operation: 'ynab_sync' })}
        >
          Run YNAB Sync
        </Button>
        <OutlinedButton size="small" onClick={() => setShowMore(!showMore)}>
          {showMore ? 'Fewer actions' : 'More actions'}
        </OutlinedButton>
        <OutlinedButton
          size="small"
          color="secondary"
          aria-expanded={open}
          onClick={toggle}
        >
          <span className="inline-flex items-center gap-1">
            {open ? 'Show less' : 'Show more'}
            <Icon
              name="radix-chevron-down"
              size={16}
              className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
            />
          </span>
        </OutlinedButton>
      </div>

      {showMore && (
        <div className="flex flex-wrap gap-2">
          <OutlinedButton
            size="small"
            disabled={submitting}
            onClick={confirmed(FULL_SYNC_WARNING, {
              operation: 'ynab_sync',
              full: true,
            })}
          >
            Run full sync
          </OutlinedButton>
          <OutlinedButton
            size="small"
            disabled={submitting}
            onClick={() => void start({ operation: 'ynab_transform' })}
          >
            Run transform
          </OutlinedButton>
          <OutlinedButton
            size="small"
            disabled={submitting}
            onClick={confirmed(REBUILD_WARNING, {
              operation: 'ynab_transform',
              rebuild: true,
            })}
          >
            Rebuild tables
          </OutlinedButton>
          <OutlinedButton
            size="small"
            disabled={submitting}
            onClick={confirmed(APPLY_RULES_WARNING, {
              operation: 'apply_filter_selections',
            })}
          >
            Apply filter rules
          </OutlinedButton>
        </div>
      )}

      {submitError && (
        <Typography variant="body2">
          <span className="text-red-400">{submitError}</span>
        </Typography>
      )}

      {runsPage === null ? (
        <Typography variant="body2">
          <span className="text-red-400">
            Could not load jobs from budget-api.
          </span>
        </Typography>
      ) : runsPage.total === 0 ? (
        <Typography variant="body2">No sync runs yet.</Typography>
      ) : (
        <>
          <ul className="divide-y divide-primary-700/30 border-y border-primary-700/30">
            {(open ? runs : runs.slice(0, 1)).map((run) => (
              <RunRow key={run.id} run={run} />
            ))}
          </ul>
          {open && (
            <RunsPager
              page={page}
              pageSize={runsPage.pageSize}
              total={runsPage.total}
              onGo={goToPage}
            />
          )}
        </>
      )}
    </section>
  );
}
