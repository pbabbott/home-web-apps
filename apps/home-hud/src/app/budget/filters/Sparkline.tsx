export type SparklineTone = 'primary' | 'neutral';

const TONE_FILL: Record<SparklineTone, string> = {
  primary: 'fill-primary-500',
  neutral: 'fill-neutral-500',
};

const BAR = 3;
const GAP = 1;
const BASE = 1;

/**
 * Compact bar strip: one bar per week, oldest left. Empty weeks get a thin
 * baseline tick so gaps are visible. `flagQuietWeeks` paints that many
 * trailing empty weeks in the warning colour (the "this rule stopped
 * matching" signal).
 */
export function Sparkline({
  values,
  tone = 'primary',
  flagQuietWeeks = 0,
  height = 28,
  label,
  className = '',
}: {
  values: number[];
  tone?: SparklineTone;
  flagQuietWeeks?: number;
  height?: number;
  /** Accessible description, e.g. "Applications per week, last 12 months". */
  label: string;
  className?: string;
}) {
  const width = values.length * (BAR + GAP) - GAP;
  const max = Math.max(1, ...values);
  const flagFrom = values.length - flagQuietWeeks;

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${Math.max(width, 1)} ${height}`}
      preserveAspectRatio="none"
      className={className}
    >
      <title>{label}</title>
      {values.map((v, i) => {
        const h = v === 0 ? BASE : Math.max(2, (v / max) * (height - 2));
        const flagged = v === 0 && i >= flagFrom;

        return (
          <rect
            key={i}
            x={i * (BAR + GAP)}
            y={height - h}
            width={BAR}
            height={h}
            className={
              flagged
                ? 'fill-warning-500'
                : v === 0
                  ? 'fill-neutral-700'
                  : TONE_FILL[tone]
            }
          >
            <title>{`${v} applied`}</title>
          </rect>
        );
      })}
    </svg>
  );
}
