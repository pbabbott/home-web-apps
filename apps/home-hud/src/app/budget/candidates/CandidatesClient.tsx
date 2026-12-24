'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@abbottland/fui-icons';
import {
  OutlinedButton,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  Switch,
  TransparentPanel,
  Typography,
} from '@abbottland/fui-components';
import type { Candidate, CandidateConfidence } from '../lib/budget-api';
import {
  ALL_CONFIDENCE,
  RANGE_OPTIONS,
  categoryOptions,
  confidenceTone,
  filterCandidates,
  summarize,
  type CandidateFilters,
} from './candidate-helpers';
import { CandidateRow } from './CandidateRow';
import { HudBackdrop, HudStyles } from './HudStyles';

const PAGE_SIZE = 25;
const ALL = '__all__';

const CONFIDENCE_LEVELS: {
  value: CandidateConfidence;
  label: string;
  /** Threshold text; the icon says at-least, between or below. */
  hint: string;
  icon: string;
}[] = [
  { value: 'high', label: 'High', hint: '75', icon: 'radix-double-arrow-up' },
  { value: 'medium', label: 'Medium', hint: '50-74', icon: 'radix-dash' },
  { value: 'low', label: 'Low', hint: '50', icon: 'radix-double-arrow-down' },
];

function Stat({
  value,
  label,
  tone = 'text-primary-400',
}: {
  value: number;
  label: string;
  tone?: string;
}) {
  return (
    <div className="flex flex-col">
      <Typography variant="h3" component="span" className={tone}>
        {value.toLocaleString('en-US')}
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

/** Stacked bar: how the visible candidates split across confidence bands. */
function ConfidenceSpread({
  high,
  medium,
  low,
}: {
  high: number;
  medium: number;
  low: number;
}) {
  const total = high + medium + low;
  const bands = [
    { key: 'high' as const, label: 'High', n: high },
    { key: 'medium' as const, label: 'Medium', n: medium },
    { key: 'low' as const, label: 'Low', n: low },
  ];

  return (
    <div
      className="flex min-w-[220px] flex-1 flex-col gap-2"
      role="img"
      aria-label={`Confidence split: ${high} high, ${medium} medium, ${low} low`}
    >
      <RailLabel>Confidence split</RailLabel>
      <div className="flex h-3 w-full gap-[2px] bg-neutral-700">
        {bands
          .filter((b) => b.n > 0)
          .map((b) => (
            <div
              key={b.key}
              className={`${confidenceTone[b.key].bar} h-full shadow-[0_0_8px_-1px_currentColor] ${confidenceTone[b.key].text}`}
              style={{ width: `${(b.n / total) * 100}%` }}
              title={`${b.label}: ${b.n}`}
            />
          ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {bands.map((b) => (
          <span key={b.key} className="inline-flex items-center gap-1.5">
            <span className={`${confidenceTone[b.key].bar} h-2 w-2`} />
            <Typography
              variant="caption"
              component="span"
              className="text-neutral-400"
            >
              {b.label} {b.n}
            </Typography>
          </span>
        ))}
      </div>
    </div>
  );
}

function RailLabel({ children }: { children: React.ReactNode }) {
  return (
    <Typography
      variant="caption"
      component="span"
      className="uppercase tracking-widest text-neutral-400"
    >
      {children}
    </Typography>
  );
}

export function CandidatesClient({
  candidates,
  unapprovedOnly,
  includeCovered,
  months,
}: {
  candidates: Candidate[] | null;
  unapprovedOnly: boolean;
  includeCovered: boolean;
  months: number;
}) {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<CandidateFilters>({
    confidence: ALL_CONFIDENCE,
    category: null,
  });
  const all = useMemo(() => candidates ?? [], [candidates]);
  const categories = useMemo(() => categoryOptions(all), [all]);
  const visible = useMemo(() => filterCandidates(all, filters), [all, filters]);
  const stats = useMemo(() => summarize(visible), [visible]);
  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PAGE_SIZE;
  const rows = visible.slice(start, start + PAGE_SIZE);
  const filtered =
    filters.category !== null ||
    CONFIDENCE_LEVELS.some((l) => !filters.confidence[l.value]);

  function navigate(next: {
    unapprovedOnly: boolean;
    includeCovered: boolean;
    months: number;
  }) {
    const params = new URLSearchParams();

    if (!next.unapprovedOnly) params.set('unapproved', '0');
    if (next.includeCovered) params.set('covered', '1');
    if (next.months !== 12) params.set('months', String(next.months));

    const qs = params.toString();

    setPage(1);
    router.replace(`/budget/candidates${qs ? `?${qs}` : ''}`);
  }

  function change(next: CandidateFilters) {
    setPage(1);
    setFilters(next);
  }

  return (
    <main className="relative min-h-screen bg-neutral-800">
      <HudStyles />
      <HudBackdrop />
      <div className="relative mx-auto flex w-full max-w-7xl flex-col gap-6 p-4 md:p-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <Typography variant="h1" component="h1">
              Rule Candidates
            </Typography>
            <Typography variant="body2" component="p">
              Patterns detected from your transaction history
            </Typography>
          </div>
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="cand-blink h-2 w-2 bg-success-500 shadow-[0_0_8px_var(--color-success-500)]"
            />
            <Select
              value={String(months)}
              onValueChange={(v) =>
                navigate({ unapprovedOnly, includeCovered, months: Number(v) })
              }
            >
              <SelectTrigger aria-label="Time range" className="w-56" />
              <SelectContent label="Time range">
                {RANGE_OPTIONS.map((o) => (
                  <SelectItem key={o.months} value={String(o.months)}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </header>

        <TransparentPanel
          color="dark"
          className="flex flex-wrap items-center gap-x-10 gap-y-4 p-4"
          aria-label="Candidate summary"
        >
          <Stat value={stats.total} label="Candidates" />
          <Stat
            value={stats.high}
            label="High confidence"
            tone="text-success-400"
          />
          <Stat
            value={stats.wouldFix}
            label="Would fix"
            tone="text-warning-400"
          />
          <Stat
            value={stats.reviewed}
            label="Transactions matched"
            tone="text-secondary-400"
          />
          <ConfidenceSpread
            high={stats.high}
            medium={stats.medium}
            low={stats.low}
          />
        </TransparentPanel>

        <div className="grid items-start gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <TransparentPanel
            color="dark"
            className="flex flex-col gap-5 p-4 lg:sticky lg:top-4"
            aria-label="Filters"
          >
            <Typography variant="body1" component="h2">
              Filters
            </Typography>

            <div className="flex flex-col gap-2">
              <RailLabel>Confidence</RailLabel>
              {CONFIDENCE_LEVELS.map((l) => (
                <label key={l.value} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-primary-500"
                    checked={filters.confidence[l.value]}
                    onChange={(e) =>
                      change({
                        ...filters,
                        confidence: {
                          ...filters.confidence,
                          [l.value]: e.target.checked,
                        },
                      })
                    }
                  />
                  <Typography variant="body2" component="span">
                    {l.label}
                  </Typography>
                  <span className="ml-auto inline-flex items-center gap-1 text-neutral-400">
                    <Icon
                      name={l.icon}
                      size={14}
                      className={confidenceTone[l.value].text}
                      title={l.label}
                    />
                    <Typography variant="caption" component="span">
                      {l.hint}
                    </Typography>
                  </span>
                </label>
              ))}
            </div>

            <div className="flex flex-col gap-2">
              <RailLabel>Category</RailLabel>
              <Select
                value={filters.category ?? ALL}
                onValueChange={(v) =>
                  change({ ...filters, category: v === ALL ? null : v })
                }
              >
                <SelectTrigger aria-label="Category" className="w-full" />
                <SelectContent label="Category">
                  <SelectItem value={ALL}>All categories</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-3">
              <RailLabel>Show</RailLabel>
              <label className="flex items-center justify-between gap-2">
                <Typography variant="body2" component="span">
                  Un-approved only
                </Typography>
                <Switch
                  checked={unapprovedOnly}
                  onCheckedChange={(v) =>
                    navigate({ unapprovedOnly: v, includeCovered, months })
                  }
                  aria-label="Un-approved only"
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <Typography variant="body2" component="span">
                  Covered by a rule
                </Typography>
                <Switch
                  checked={includeCovered}
                  onCheckedChange={(v) =>
                    navigate({ unapprovedOnly, includeCovered: v, months })
                  }
                  aria-label="Include payees already covered by a rule"
                />
              </label>
            </div>

            <div className="flex flex-col gap-2">
              <OutlinedButton
                size="small"
                disabled={!filtered}
                onClick={() =>
                  change({ confidence: ALL_CONFIDENCE, category: null })
                }
              >
                Reset filters
              </OutlinedButton>
              <OutlinedButton
                size="small"
                color="secondary"
                onClick={() => router.refresh()}
              >
                Refresh
              </OutlinedButton>
            </div>
          </TransparentPanel>

          <div className="flex min-w-0 flex-col gap-4">
            {candidates === null ? (
              <Typography variant="body2">
                Could not load candidates from budget-api.
              </Typography>
            ) : visible.length === 0 ? (
              <Typography variant="body2">
                {all.length === 0
                  ? 'No candidates found.'
                  : 'No candidates match these filters.'}
              </Typography>
            ) : (
              <>
                {rows.map((c, i) => (
                  <CandidateRow
                    key={c.key}
                    candidate={c}
                    rank={start + i + 1}
                    index={i}
                  />
                ))}
                {totalPages > 1 && (
                  <div className="flex items-center gap-3">
                    <OutlinedButton
                      size="small"
                      disabled={safePage <= 1}
                      onClick={() => setPage(safePage - 1)}
                    >
                      Previous
                    </OutlinedButton>
                    <Typography variant="body2">
                      Page {safePage} of {totalPages}
                    </Typography>
                    <OutlinedButton
                      size="small"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage(safePage + 1)}
                    >
                      Next
                    </OutlinedButton>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        <TransparentPanel color="dark" className="p-3">
          <Typography
            variant="caption"
            component="p"
            className="text-neutral-400"
          >
            Candidates come from your own categorization history: one proposal
            per payee and category, scored on how consistently you file it, how
            often it happens and how steady the amount is. Create a rule to
            categorize and approve these automatically.
          </Typography>
        </TransparentPanel>
      </div>
    </main>
  );
}
