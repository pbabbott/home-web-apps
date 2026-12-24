import { ProgressBar, Typography } from '@abbottland/fui-components';
import type { Candidate } from '../lib/budget-api';
import { formatUnits } from '../lib/budget-display';
import { InspectModal } from './InspectModal';
import { confidenceTone, formatPoints } from './candidate-helpers';

const barColor = {
  high: 'success',
  medium: 'warning',
  low: 'secondary',
} as const;

/** The itemised score: every line, its bar against its max, and the total. */
export function ScoreBreakdown({ candidate: c }: { candidate: Candidate }) {
  const tone = confidenceTone[c.confidence];
  const excluded = c.categoryMix.filter((m) => m.excluded);
  const included = c.categoryMix.filter((m) => !m.excluded);

  return (
    <div className="grid gap-6 border-t border-neutral-700 bg-neutral-950/60 p-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex flex-col gap-3">
        <Typography
          variant="caption"
          component="span"
          className="uppercase tracking-widest text-neutral-400"
        >
          Score breakdown
        </Typography>
        <ul className="flex flex-col gap-3">
          {c.breakdown.map((line, i) => {
            const negative = line.points < 0;
            return (
              <li
                key={line.id}
                className="grid grid-cols-[minmax(0,1fr)_8rem] gap-x-3 gap-y-1"
              >
                <Typography
                  variant="body2"
                  component="span"
                  className="text-neutral-100"
                >
                  {line.label}
                </Typography>
                <Typography
                  variant="body2"
                  component="span"
                  className={`whitespace-nowrap text-right ${negative ? 'text-error-400' : tone.text}`}
                >
                  {formatPoints(line.points)}
                  {line.max > 0 && !negative && (
                    <span className="text-neutral-500"> / {line.max}</span>
                  )}
                </Typography>
                <ProgressBar
                  className="col-span-2"
                  value={Math.abs(line.points)}
                  max={line.max > 0 ? line.max : 1}
                  color={negative ? 'error' : barColor[c.confidence]}
                  delay={i * 80}
                  aria-label={line.label}
                />
                <Typography
                  variant="caption"
                  component="span"
                  className="col-span-2 text-neutral-400"
                >
                  {line.detail}
                </Typography>
              </li>
            );
          })}
        </ul>
        <div className="flex items-baseline justify-between border-t border-neutral-600 pt-2">
          <Typography
            variant="body2"
            component="span"
            className="uppercase tracking-widest text-neutral-300"
          >
            Total
          </Typography>
          <Typography variant="h5" component="span" className={tone.text}>
            {c.score.toFixed(1)}
          </Typography>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Typography
            variant="caption"
            component="span"
            className="uppercase tracking-widest text-neutral-400"
          >
            Category history
          </Typography>
          {c.categoryMix.length === 0 ? (
            <Typography variant="caption" className="text-neutral-400">
              No approved, categorized transactions yet. Scored on recurrence
              only, so the best possible score is 67.5.
            </Typography>
          ) : (
            <ul className="flex flex-col gap-1">
              {included.map((m) => (
                <li key={m.categoryName} className="flex justify-between gap-2">
                  <Typography variant="body2" component="span">
                    {m.categoryName}
                  </Typography>
                  <Typography
                    variant="body2"
                    component="span"
                    className={tone.text}
                  >
                    {m.count}
                  </Typography>
                </li>
              ))}
              {excluded.map((m) => (
                <li
                  key={`${m.categoryName}-x`}
                  className="flex justify-between gap-2 text-neutral-500"
                >
                  <Typography variant="body2" component="span">
                    {m.categoryName}{' '}
                    <span className="uppercase tracking-widest">
                      (outside range)
                    </span>
                  </Typography>
                  <Typography variant="body2" component="span">
                    {m.count}
                  </Typography>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <Typography
            variant="caption"
            component="span"
            className="uppercase tracking-widest text-neutral-400"
          >
            Rule would match
          </Typography>
          <Typography variant="body2" component="span">
            {c.suggestedAmountMin !== null && c.suggestedAmountMax !== null
              ? `${formatUnits(c.suggestedAmountMin)} to ${formatUnits(c.suggestedAmountMax)}`
              : 'Any amount'}
          </Typography>
          {c.outlierCount > 0 && (
            <Typography variant="caption" className="text-warning-400">
              {c.outlierCount} outlier
              {c.outlierCount === 1 ? '' : 's'} left out of this category
            </Typography>
          )}
          <div className="pt-1">
            <InspectModal candidate={c} />
          </div>
          {excluded.length > 0 && (
            <Typography variant="caption" className="text-neutral-400">
              Filed elsewhere and outside this range, so they don&apos;t count
              against the rule.
            </Typography>
          )}
        </div>
      </div>
    </div>
  );
}
