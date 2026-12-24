'use client';

import {
  error,
  neutral,
  primary,
  secondary,
  success,
  warning,
} from '../../tokens/colors';

export type RadialGaugeColor =
  | 'primary'
  | 'secondary'
  | 'success'
  | 'warning'
  | 'error'
  | 'neutral';

export type RadialGaugeProps = {
  /** 0-100; clamped. */
  value: number;
  color?: RadialGaugeColor;
  /** Outer width/height in px. */
  size?: number;
  /** Small caption under the value. */
  label?: string;
  /** Sweep-in, rotating rings and glow pulse. Always off under reduced motion. */
  animated?: boolean;
  className?: string;
};

const colorValues: Record<RadialGaugeColor, string> = {
  primary: primary[500],
  secondary: secondary[500],
  success: success[500],
  warning: warning[500],
  error: error[500],
  neutral: neutral[500],
};

const CENTER = 100;
const ARC_RADIUS = 70;
const OUTER_TICKS = 120;
const INNER_SEGMENTS = 48;

const keyframes = `
@keyframes fui-gauge-spin { to { transform: rotate(360deg); } }
@keyframes fui-gauge-spin-reverse { to { transform: rotate(-360deg); } }
@keyframes fui-gauge-sweep { from { stroke-dasharray: 0 100; } }
@keyframes fui-gauge-glow {
  0%, 100% { opacity: 0.75; }
  50% { opacity: 1; }
}
@keyframes fui-gauge-segments {
  0%, 100% { opacity: 0.55; }
  50% { opacity: 0.95; }
}
@media (prefers-reduced-motion: reduce) {
  .fui-gauge-anim { animation: none !important; }
}
`;

const polar = (radius: number, angleDeg: number) => {
  const a = ((angleDeg - 90) * Math.PI) / 180;

  // Rounded so server and browser Math.cos/sin render identical attributes.
  return {
    x: Number((CENTER + radius * Math.cos(a)).toFixed(2)),
    y: Number((CENTER + radius * Math.sin(a)).toFixed(2)),
  };
};

const tickPath = (r1: number, r2: number, count: number, every: number) => {
  let d = '';

  for (let i = 0; i < count; i++) {
    const deg = (360 / count) * i;
    const long = i % every === 0;
    const a = polar(long ? r1 - 3 : r1, deg);
    const b = polar(r2, deg);

    d += `M${a.x.toFixed(2)} ${a.y.toFixed(2)}L${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
  }

  return d;
};

const OUTER_TICK_PATH = tickPath(92, 98, OUTER_TICKS, 5);
const MID_TICK_PATH = tickPath(84, 86, 72, 6);

/**
 * Futuristic radial score gauge: fine tick rings, a glowing progress arc and
 * a large centre value. Square line caps, no rounded shapes.
 */
export function RadialGauge({
  value,
  color = 'primary',
  size = 120,
  label = 'CONFIDENCE',
  animated = true,
  className,
}: RadialGaugeProps) {
  const clamped = Math.min(100, Math.max(0, value));
  const tone = colorValues[color];
  const anim = (css: string): React.CSSProperties =>
    animated ? { animation: css } : {};
  const spinStyle = (css: string): React.CSSProperties => ({
    ...anim(css),
    transformOrigin: `${CENTER}px ${CENTER}px`,
  });
  const litSegments = Math.round((clamped / 100) * INNER_SEGMENTS);

  return (
    <svg
      role="img"
      aria-label={`${label} ${Math.round(clamped)} out of 100`}
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={className}
    >
      <style>{keyframes}</style>

      {/* Outer tick ring */}
      <g
        className="fui-gauge-anim"
        style={spinStyle('fui-gauge-spin 90s linear infinite')}
      >
        <path
          d={OUTER_TICK_PATH}
          stroke={tone}
          strokeOpacity={0.7}
          strokeWidth={1}
          fill="none"
        />
      </g>

      {/* Counter-rotating dashed ring */}
      <g
        className="fui-gauge-anim"
        style={spinStyle('fui-gauge-spin-reverse 40s linear infinite')}
      >
        <circle
          cx={CENTER}
          cy={CENTER}
          r={88}
          fill="none"
          stroke={tone}
          strokeOpacity={0.35}
          strokeWidth={1}
          strokeDasharray="2 5"
        />
        <path
          d={MID_TICK_PATH}
          stroke={neutral[500]}
          strokeOpacity={0.5}
          strokeWidth={1}
          fill="none"
        />
      </g>

      {/* Scanner: a short bright arc circling the inner ring */}
      <g
        className="fui-gauge-anim"
        style={spinStyle('fui-gauge-spin 6s linear infinite')}
      >
        <circle
          cx={CENTER}
          cy={CENTER}
          r={80}
          fill="none"
          stroke={tone}
          strokeOpacity={0.9}
          strokeWidth={1.5}
          strokeLinecap="butt"
          pathLength={100}
          strokeDasharray="7 93"
        />
      </g>
      <circle
        cx={CENTER}
        cy={CENTER}
        r={80}
        fill="none"
        stroke={tone}
        strokeOpacity={0.18}
        strokeWidth={1}
      />

      {/* Progress track and arc */}
      <circle
        cx={CENTER}
        cy={CENTER}
        r={ARC_RADIUS}
        fill="none"
        stroke={neutral[700]}
        strokeWidth={7}
      />
      <g transform={`rotate(-90 ${CENTER} ${CENTER})`}>
        <circle
          className="fui-gauge-anim"
          cx={CENTER}
          cy={CENTER}
          r={ARC_RADIUS}
          fill="none"
          stroke={tone}
          strokeWidth={7}
          strokeLinecap="butt"
          pathLength={100}
          strokeDasharray={`${clamped} 100`}
          style={{
            filter: `drop-shadow(0 0 4px ${tone})`,
            ...(animated
              ? {
                  animation:
                    'fui-gauge-sweep 1.2s cubic-bezier(0.2, 0.8, 0.2, 1) both, fui-gauge-glow 3.2s ease-in-out 1.2s infinite',
                }
              : {}),
          }}
        />
      </g>

      {/* Inner segmented ring, lit up to the value */}
      <g
        className="fui-gauge-anim"
        style={anim('fui-gauge-segments 4s ease-in-out infinite')}
      >
        {Array.from({ length: INNER_SEGMENTS }, (_, i) => {
          const deg = (360 / INNER_SEGMENTS) * i;
          const a = polar(58, deg);
          const b = polar(63, deg);

          return (
            <line
              key={i}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={i < litSegments ? tone : neutral[700]}
              strokeOpacity={i < litSegments ? 0.85 : 0.6}
              strokeWidth={1.5}
            />
          );
        })}
      </g>

      {/* Centre readout */}
      <text
        x={CENTER}
        y={CENTER + 14}
        textAnchor="middle"
        fill={tone}
        fontSize={112}
        style={{ filter: `drop-shadow(0 0 3px ${tone}80)` }}
      >
        {Math.round(clamped)}
      </text>
      <text
        x={CENTER}
        y={CENTER + 42}
        textAnchor="middle"
        fill={neutral[400]}
        fontSize={24}
        letterSpacing={2}
      >
        {label}
      </text>
    </svg>
  );
}
