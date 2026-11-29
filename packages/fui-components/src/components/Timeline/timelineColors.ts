import { error, neutral, primary, success, warning } from '../../tokens/colors';

export type TimelineColor =
  | 'primary'
  | 'success'
  | 'warning'
  | 'error'
  | 'neutral';

interface TimelineColorTokens {
  /** Dot fill. */
  dot: string;
  /** Dot glow (CSS box-shadow). */
  glow: string;
  /** Item panel accent color (CSS color), used for hover glow and edge. */
  accent: string;
  /** Date chip fill / text. */
  chip: string;
}

const glow = (c: string) => `0 0 6px 1px ${c}b3, 0 0 16px 3px ${c}40`;

/** Internal only. Classes are literal so Tailwind's scanner can see them. */
export const timelineColorTokens: Record<TimelineColor, TimelineColorTokens> = {
  primary: {
    dot: 'bg-primary-400',
    glow: glow(primary[500]),
    accent: primary[500],
    chip: 'bg-primary-400 text-neutral-950',
  },
  success: {
    dot: 'bg-success-400',
    glow: glow(success[500]),
    accent: success[500],
    chip: 'bg-success-400 text-neutral-950',
  },
  warning: {
    dot: 'bg-warning-400',
    glow: glow(warning[500]),
    accent: warning[500],
    chip: 'bg-warning-400 text-neutral-950',
  },
  error: {
    dot: 'bg-error-400',
    glow: glow(error[500]),
    accent: error[500],
    chip: 'bg-error-400 text-neutral-950',
  },
  neutral: {
    dot: 'bg-neutral-400',
    glow: glow(neutral[500]),
    accent: neutral[500],
    chip: 'bg-neutral-400 text-neutral-950',
  },
};
