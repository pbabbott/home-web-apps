import {
  primary,
  success,
  warning,
  error,
  neutral,
  withOpacity,
} from '../../tokens/colors';

/** Drives idle fill/border/glow when a tile represents a live health status rather than plain idle/hover/active chrome. */
export type HexStatus = 'healthy' | 'warning' | 'error' | 'unknown';

/** `pointy` has a vertex at the top; `flat` has a flat top edge. */
export type HexOrientation = 'pointy' | 'flat';

const round = (n: number) => Math.round(n * 1000) / 1000;

function hexPoints(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
): [number, number][] {
  return Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 180) * (60 * i + startAngle);
    // Rounded: Math.cos/sin differ in the last digits between Node and
    // browsers, which React reports as a hydration mismatch.
    return [round(cx + r * Math.cos(angle)), round(cy + r * Math.sin(angle))];
  });
}

function pointsToString(pts: [number, number][]): string {
  return pts.map((p) => p.join(',')).join(' ');
}

export const CX = 50;
export const CY = 50;
export const R = 45;
export const STROKE_R = 43;
export const PERIMETER_APPROX = 6 * STROKE_R;

const geometry = (startAngle: number, clipId: string) => ({
  clipId,
  outer: pointsToString(hexPoints(CX, CY, R, startAngle)),
  border: pointsToString(hexPoints(CX, CY, STROKE_R, startAngle)),
  innerGlow: pointsToString(hexPoints(CX, CY, STROKE_R - 5, startAngle)),
});

// Clip ids are document-wide, so each orientation needs its own.
export const HEX_GEOMETRY: Record<
  HexOrientation,
  ReturnType<typeof geometry>
> = {
  pointy: geometry(-30, 'hexClip'),
  flat: geometry(0, 'hexClipFlat'),
};

export const COLORS = {
  textColorIdle: neutral[400],
  textColorPrimary: primary[300],
  textColorHover: warning[300],
  travelRingStroke: primary[300],
  travelRing2Stroke: primary[300],
  hexBg: 'rgba(23, 24, 25, 0.72)', // neutral 1000 + alpha
  hexBgHover: 'rgba(0, 27, 36, 0.82)', // primary[950] + alpha
  hexBgActive: 'rgba(0, 47, 64, 0.85)', // primary[900] + alpha
  hexBgHoverWarning: 'rgba(71, 25, 2, 0.85)', // warning[900] + alpha
  borderIdle: neutral[600],
  borderHover: primary[300],
  borderActive: success[500],
  borderHoverWarning: warning[500],
  innerGlowStroke: 'rgba(58, 252, 255, 0.25)', // success[500] + alpha
  innerGlowStrokeWarning: 'rgba(249, 132, 7, 0.25)', // warning[500] + alpha
  glowTeal: 'rgba(58, 252, 255, 0.5)', // success[500] + alpha
} as const;

/** Idle fill/border/glow per status, used by useHexagonButtonStyles when a `status` is given. Hover/active chrome still layers on top unchanged. */
export const STATUS_COLORS: Record<
  HexStatus,
  { fill: string; border: string; glowStroke: string }
> = {
  healthy: {
    fill: withOpacity(success[900], 0.72),
    border: success[500],
    glowStroke: withOpacity(success[500], 0.25),
  },
  warning: {
    fill: withOpacity(warning[900], 0.75),
    border: warning[500],
    glowStroke: withOpacity(warning[500], 0.35),
  },
  error: {
    fill: withOpacity(error[900], 0.78),
    border: error[500],
    glowStroke: withOpacity(error[500], 0.4),
  },
  unknown: {
    fill: COLORS.hexBg,
    border: neutral[600],
    glowStroke: 'transparent',
  },
};

export const KEYFRAMES_STYLES = `
  @keyframes shimmerSweep {
    0%   { transform: translateX(-100px) skewX(-8deg); opacity: 0; }
    15%  { opacity: 1; }
    85%  { opacity: 1; }
    100% { transform: translateX(100px) skewX(-8deg); opacity: 0; }
  }
  @keyframes travelDash {
    to { stroke-dashoffset: -${PERIMETER_APPROX}; }
  }
`;

export const TRANSITION = '0.4s';
