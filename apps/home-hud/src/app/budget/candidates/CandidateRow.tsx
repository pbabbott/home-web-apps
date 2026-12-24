'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Badge,
  Button,
  OutlinedButton,
  RadialGauge,
  Typography,
} from '@abbottland/fui-components';
import type { Candidate } from '../lib/budget-api';
import { formatUnits } from '../lib/budget-display';
import { Icon } from '@abbottland/fui-icons';
import { LocalDate } from '../lib/LocalDate';
import {
  amountLabel,
  avgPerMonth,
  confidenceColor,
  confidenceFill,
  confidenceTone,
  createRuleHref,
} from './candidate-helpers';
import { MonthlyBars } from './MonthlyBars';
import { ScoreBreakdown } from './ScoreBreakdown';

function Caption({ children }: { children: React.ReactNode }) {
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

export function CandidateRow({
  candidate: c,
  rank,
  index,
}: {
  candidate: Candidate;
  rank: number;
  index: number;
}) {
  const [open, setOpen] = useState(false);
  const tone = confidenceTone[c.confidence];
  const color = confidenceColor[c.confidence];
  const range =
    c.suggestedAmountMin !== null && c.suggestedAmountMax !== null
      ? `${formatUnits(c.suggestedAmountMin)} to ${formatUnits(c.suggestedAmountMax)}`
      : amountLabel(c);

  return (
    <article
      className={`cand-rise relative border border-l-4 border-neutral-700 bg-neutral-900/70 ${tone.edge} ${tone.glow}`}
      style={{ animationDelay: `${Math.min(index, 12) * 45}ms` }}
    >
      <div className="grid items-center gap-x-5 gap-y-4 p-4 md:grid-cols-[2.5rem_auto_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Typography
          variant="h3"
          component="span"
          className="hidden text-neutral-500 md:block"
        >
          {rank}
        </Typography>

        <div className="flex justify-center">
          <RadialGauge
            value={c.score}
            color={color}
            size={120}
            label="CONFIDENCE"
          />
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          <div>
            <Typography variant="h5" component="h2">
              {c.payeeName}
            </Typography>
            {c.payeeNames.length > 1 && (
              <Typography
                variant="caption"
                title={c.payeeNames.join('\n')}
                className="text-neutral-400"
              >
                +{c.payeeNames.length - 1} similar spellings
              </Typography>
            )}
          </div>
          <Typography variant="body2" component="div">
            Payee matches &quot;{c.commonPrefix || c.payeeName}&quot;
          </Typography>
          <Typography variant="body2" component="div">
            Amount: {range}
          </Typography>
          <div className="flex flex-wrap items-center gap-2">
            <Badge color={c.categoryName ? color : 'dark'}>
              {c.categoryName ?? 'No category yet'}
            </Badge>
            <span className="border border-neutral-600 px-2 py-0.5 text-neutral-300">
              <Typography variant="caption" component="span">
                {c.monthly.length} months
              </Typography>
            </span>
            {c.coveredByRule && (
              <Badge color="success">covered by a rule</Badge>
            )}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-2 border-neutral-700 md:border-l md:pl-5">
          <Caption>Pattern summary</Caption>
          <MonthlyBars
            months={c.monthly}
            fillClass={confidenceFill[c.confidence]}
            label={`${c.payeeName}: matches per month`}
          />
          <Typography variant="caption" className="text-neutral-300">
            {c.transactionCount} matches, ~{formatUnits(avgPerMonth(c))}/mo,{' '}
            <span className={tone.text}>would fix {c.wouldFixCount}</span>
          </Typography>
        </div>

        <div className="flex min-w-0 flex-col gap-3 border-neutral-700 md:border-l md:pl-5">
          <Typography
            variant="body2"
            component="p"
            className="text-neutral-200"
          >
            {c.reasons[0] ?? 'Recurring pattern.'}
          </Typography>
          <Typography variant="caption" className="text-neutral-500">
            Last: <LocalDate iso={c.lastDate} />
          </Typography>
          <div className="flex flex-wrap gap-2">
            {!c.coveredByRule && (
              <Link href={createRuleHref(c)}>
                <Button size="small">Create rule</Button>
              </Link>
            )}
            <OutlinedButton
              size="small"
              color="secondary"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              <span className="inline-flex items-center gap-1">
                {open ? 'Hide score' : 'Why this score'}
                <Icon
                  name="radix-chevron-down"
                  size={16}
                  className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
                />
              </span>
            </OutlinedButton>
          </div>
        </div>
      </div>
      {open && <ScoreBreakdown candidate={c} />}
    </article>
  );
}
