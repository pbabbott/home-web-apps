'use client';

import { useSyncExternalStore } from 'react';
import { formatDate, formatTime } from './budget-display';

const subscribe = () => () => {};

/**
 * Renders a timestamp in the viewer's local timezone. Server render and
 * hydration use UTC (so they match); the browser's timezone applies after.
 */
export function LocalDate({
  iso,
  format = 'datetime',
}: {
  iso: string;
  format?: 'datetime' | 'time';
}) {
  const isClient = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  return (
    <time dateTime={iso} suppressHydrationWarning>
      {format === 'time'
        ? formatTime(iso, isClient)
        : formatDate(iso, isClient)}
    </time>
  );
}
