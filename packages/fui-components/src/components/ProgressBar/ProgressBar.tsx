'use client';

import {
  error,
  neutral,
  primary,
  secondary,
  success,
  warning,
} from '../../tokens/colors';

export type ProgressBarColor =
  | 'primary'
  | 'secondary'
  | 'success'
  | 'warning'
  | 'error'
  | 'neutral';

export type ProgressBarProps = {
  /** Current value; clamped to 0..max. */
  value: number;
  /** Value that fills the bar. Defaults to 100. */
  max?: number;
  color?: ProgressBarColor;
  /** Soft glow around the fill, like the lit SegmentedProgressBar segments. */
  glow?: boolean;
  /** Fill grows in from the left on mount. Off under reduced motion. */
  animated?: boolean;
  /** Delay before the grow-in starts (ms); stagger a stack of bars. */
  delay?: number;
  /** Bar thickness in px. */
  height?: number;
  /** Accessible name. */
  'aria-label'?: string;
  className?: string;
};

const colorValues: Record<ProgressBarColor, string> = {
  primary: primary[500],
  secondary: secondary[500],
  success: success[500],
  warning: warning[500],
  error: error[500],
  neutral: neutral[500],
};

const keyframes = `
@keyframes fui-progress-fill {
  from { transform: scaleX(0); }
  to   { transform: scaleX(1); }
}
@keyframes fui-progress-glow {
  0%, 100% { opacity: 0.85; }
  50%      { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .fui-progress-anim { animation: none !important; }
}
`;

/**
 * Square, glowing progress bar: a dark track with a colored fill that grows in
 * on mount. Use for scores, quotas and breakdown lines.
 */
export function ProgressBar({
  value,
  max = 100,
  color = 'primary',
  glow = true,
  animated = true,
  delay = 0,
  height = 6,
  'aria-label': ariaLabel,
  className,
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.min(safeMax, Math.max(0, value));
  const percent = (clamped / safeMax) * 100;
  const tone = colorValues[color];
  const animation = animated
    ? `fui-progress-fill 0.7s ease-out ${delay}ms both${glow ? ', fui-progress-glow 3.2s ease-in-out 1s infinite' : ''}`
    : undefined;

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={clamped}
      className={`w-full bg-neutral-700 ${className ?? ''}`}
      style={{ height }}
    >
      <style>{keyframes}</style>
      <div
        className="fui-progress-anim h-full"
        style={{
          width: `${percent}%`,
          backgroundColor: tone,
          transformOrigin: 'left',
          boxShadow: glow ? `0 0 6px 1px ${tone}80` : undefined,
          animation,
        }}
      />
    </div>
  );
}
