import type { MonthBucket } from '../lib/budget-api';
import { monthShort } from './candidate-helpers';

const BAR = 8;
const GAP = 3;

/** Matches per month; bars grow in on mount. Square, no rounding. */
export function MonthlyBars({
  months,
  fillClass,
  height = 44,
  label,
}: {
  months: MonthBucket[];
  fillClass: string;
  height?: number;
  label: string;
}) {
  const max = Math.max(1, ...months.map((m) => m.count));
  const width = Math.max(1, months.length * (BAR + GAP) - GAP);

  return (
    <div className="flex flex-col gap-1">
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="w-full"
        style={{ height }}
      >
        <title>{label}</title>
        <line
          x1={0}
          x2={width}
          y1={height - 0.5}
          y2={height - 0.5}
          className="stroke-neutral-600"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
        {months.map((m, i) => {
          const h =
            m.count === 0 ? 1 : Math.max(3, (m.count / max) * (height - 3));

          return (
            <rect
              key={m.month}
              x={i * (BAR + GAP)}
              y={height - h - 1}
              width={BAR}
              height={h}
              className={`cand-grow ${m.count === 0 ? 'fill-neutral-700' : fillClass}`}
              style={{ animationDelay: `${i * 35}ms` }}
            >
              <title>{`${monthShort(m.month)} ${m.month.slice(0, 4)}: ${m.count}`}</title>
            </rect>
          );
        })}
      </svg>
      {months.length > 1 && (
        <div className="flex justify-between text-neutral-500">
          <span className="text-[0.9rem] uppercase tracking-widest">
            {monthShort(months[0].month)}
          </span>
          <span className="text-[0.9rem] uppercase tracking-widest">
            {monthShort(months[months.length - 1].month)}
          </span>
        </div>
      )}
    </div>
  );
}
