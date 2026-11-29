import React from 'react';
import * as Collapsible from '@radix-ui/react-collapsible';
import { ChevronDownIcon } from '@radix-ui/react-icons';
import { extendedTwMerge } from '../../utils/extendTwMerge';
import { Typography } from '../Typography/Typography';
import { timelineColorTokens, type TimelineColor } from './timelineColors';

export type { TimelineColor };

const keyframes = `
@keyframes fui-timeline-pulse {
  0%, 100% { transform: scale(1); opacity: 0.85; }
  50%      { transform: scale(1.25); opacity: 1; }
}
.fui-timeline-dot-pulse { animation: fui-timeline-pulse 2.4s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .fui-timeline-dot-pulse { animation: none; }
}
`;

export interface TimelineRootProps
  extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

/** The vertical glowing rail. Contains `Timeline.Group`s (or bare items). */
function Root({ className, children, ...props }: TimelineRootProps) {
  return (
    <div
      className={extendedTwMerge(
        'relative flex flex-col gap-6 pl-10',
        // the rail: gradient hairline with a soft glow
        'before:pointer-events-none before:absolute before:bottom-0 before:left-[11px] before:top-3 before:w-px before:bg-gradient-to-b before:from-primary-400 before:via-primary-600 before:to-primary-900/20 before:shadow-[0_0_8px_1px_rgba(34,211,238,0.45)]',
        className,
      )}
      {...props}
    >
      <style>{keyframes}</style>
      {children}
    </div>
  );
}

export interface TimelineGroupProps
  extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** The date chip text, e.g. `NOV 27, 2026`. */
  label: React.ReactNode;
  /** Text after the chip, e.g. `TODAY · 3 EVENTS`. */
  meta?: React.ReactNode;
  /** Chip color. Defaults to `primary`. */
  color?: TimelineColor;
  children: React.ReactNode;
}

/** A dated section: a chamfered glowing chip, meta text, a trailing hairline,
 * then the group's items. */
function Group({
  label,
  meta,
  color = 'primary',
  className,
  children,
  ...props
}: TimelineGroupProps) {
  const tokens = timelineColorTokens[color];
  return (
    <section
      className={extendedTwMerge('flex flex-col gap-2', className)}
      {...props}
    >
      <div className="-ml-10 flex items-center gap-3">
        <Typography
          variant="body2"
          component="span"
          className={extendedTwMerge(
            'whitespace-nowrap py-1 pl-4 pr-6 uppercase tracking-widest [clip-path:polygon(0_0,calc(100%-14px)_0,100%_100%,0_100%)]',
            tokens.chip,
          )}
          style={{ filter: `drop-shadow(0 0 8px ${tokens.accent}99)` }}
        >
          {label}
        </Typography>
        {meta !== undefined && (
          <Typography
            variant="caption"
            component="span"
            className="whitespace-nowrap uppercase tracking-widest text-primary-400"
          >
            {meta}
          </Typography>
        )}
        <span
          aria-hidden="true"
          className="h-px min-w-4 flex-1 bg-gradient-to-r from-primary-700 to-transparent"
        />
      </div>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}

export interface TimelineItemProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The always-visible row content. */
  summary: React.ReactNode;
  /** Expandable detail. When given, the row gets a chevron toggle. */
  children?: React.ReactNode;
  /** Dot and accent color. Defaults to `primary`. */
  color?: TimelineColor;
  /** Pulse the dot (newest / in-progress event). */
  pulse?: boolean;
  /** Controlled open state for the detail. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Accessible label for the chevron toggle. Defaults to `Toggle details`. */
  toggleLabel?: string;
}

/** One event: a glowing dot on the rail and a dark panel, optionally expandable. */
function Item({
  summary,
  children,
  color = 'primary',
  pulse = false,
  open,
  defaultOpen,
  onOpenChange,
  toggleLabel = 'Toggle details',
  className,
  style,
  ...props
}: TimelineItemProps) {
  const tokens = timelineColorTokens[color];
  const expandable = children !== undefined && children !== null;

  return (
    <Collapsible.Root
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      data-color={color}
      className={extendedTwMerge(
        'group/item relative bg-neutral-900/60 ring-1 ring-inset ring-neutral-300/10 backdrop-blur-sm transition-shadow',
        'before:absolute before:left-0 before:top-0 before:h-full before:w-0.5 before:bg-[var(--fui-timeline-accent)]',
        'hover:ring-[var(--fui-timeline-accent)]/40 hover:shadow-[0_0_16px_-4px_var(--fui-timeline-accent)]',
        className,
      )}
      style={
        {
          '--fui-timeline-accent': tokens.accent,
          ...style,
        } as React.CSSProperties
      }
      {...props}
    >
      <span
        aria-hidden="true"
        className={extendedTwMerge(
          'absolute -left-[34px] top-7 size-2.5 -translate-y-1/2 rounded-full',
          tokens.dot,
          pulse && 'fui-timeline-dot-pulse',
        )}
        style={{ boxShadow: tokens.glow }}
      />
      <div className="flex min-h-14 items-center gap-3 pl-4 pr-2">
        <div className="min-w-0 flex-1">{summary}</div>
        {expandable && (
          <Collapsible.Trigger
            aria-label={toggleLabel}
            className="shrink-0 cursor-pointer p-2 text-primary-400 outline-none transition-colors hover:text-primary-200 focus-visible:ring-1 focus-visible:ring-primary-400"
          >
            <ChevronDownIcon
              aria-hidden="true"
              className="size-5 transition-transform group-data-[state=open]/item:rotate-180"
            />
          </Collapsible.Trigger>
        )}
      </div>
      {expandable && (
        <Collapsible.Content className="overflow-hidden border-t border-neutral-300/10 bg-neutral-950/40 px-4 py-3">
          {children}
        </Collapsible.Content>
      )}
    </Collapsible.Root>
  );
}

/** Vertical timeline: glowing rail, dated groups, event dots. */
export const Timeline = { Root, Group, Item };
