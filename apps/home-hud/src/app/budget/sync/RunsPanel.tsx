'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, OutlinedButton, Typography } from '@abbottland/fui-components';
import { Icon } from '@abbottland/fui-icons';
import { LocalDate } from '../lib/LocalDate';
import { createJob, type BudgetJobRequest } from '../lib/actions';
import type { BudgetJob } from '../lib/budget-api';
import {
  groupJobsIntoRuns,
  syncJobType,
  type SyncRun,
} from '../lib/budget-display';

const INITIAL_RUNS = 5;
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
      className="inline-flex items-center gap-1"
    >
      {syncJobType(job).replace(/ \(.*\)/, '')}
      <Icon name={icon} size={16} className={color} title={job.status} />
    </span>
  );
}

/** One line per run: time, then its jobs as "sync ✓ › transform ✓ › apply ✓". */
function RunRow({ run }: { run: SyncRun }) {
  const failed = run.jobs.find((j) => j.status === 'failed');

  return (
    <li className="flex flex-col gap-1 py-2">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <Typography variant="body2" component="span">
          <LocalDate iso={run.startedAt} />
        </Typography>
        <Typography variant="body2" component="span">
          {run.jobs.map((job, i) => (
            <span key={job.id}>
              {i > 0 && ' › '}
              <Step job={job} />
            </span>
          ))}
        </Typography>
      </div>
      {failed?.error && (
        <Typography variant="body2">
          <span className="text-red-400">{failed.error}</span>
        </Typography>
      )}
    </li>
  );
}

/** Run YNAB Sync + recent runs, each shown as its sync -> transform -> apply pipeline. */
export function RunsPanel({ jobs }: { jobs: BudgetJob[] | null }) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [showMore, setShowMore] = useState(false);

  const runs = groupJobsIntoRuns(jobs);
  const visible = showAll ? runs : runs.slice(0, INITIAL_RUNS);
  const active = runs.some(isActive);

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
      router.refresh();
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
        <div className="mr-auto">
          <Typography variant="h6" component="h2">
            Sync runs
          </Typography>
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

      {jobs === null ? (
        <Typography variant="body2">
          <span className="text-red-400">
            Could not load jobs from budget-api.
          </span>
        </Typography>
      ) : runs.length === 0 ? (
        <Typography variant="body2">No sync runs yet.</Typography>
      ) : (
        <>
          <ul className="divide-y divide-primary-700/30 border-y border-primary-700/30">
            {visible.map((run) => (
              <RunRow key={run.id} run={run} />
            ))}
          </ul>
          {runs.length > INITIAL_RUNS && (
            <div>
              <OutlinedButton size="small" onClick={() => setShowAll(!showAll)}>
                {showAll ? 'Show fewer runs' : `Show all ${runs.length} runs`}
              </OutlinedButton>
            </div>
          )}
        </>
      )}
    </section>
  );
}
