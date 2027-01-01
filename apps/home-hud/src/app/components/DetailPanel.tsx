'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Button,
  Panel,
  Scrollbar,
  Typography,
} from '@abbottland/fui-components';

export function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <Typography variant="small" className="text-neutral-400">
        {label}
      </Typography>
      <Typography variant="body2" component="div">
        {value}
      </Typography>
    </div>
  );
}

/** Side panel with a title, a Close button and a scrolling body. */
export function DetailPanel({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  // Drives the fui-components `<Scrollbar>` below off this real scrollable
  // div's native scroll state — same wiring as the ScrollbarShowcase story.
  // The div itself keeps native scrolling/keyboard behavior; its own OS
  // scrollbar is just hidden (`scrollbarWidth: none` + the webkit
  // pseudo-element) in favor of the fui-components one rendered beside it.
  // `contentRef` is the fixed-size scroll viewport (its own box never
  // resizes from content growth); `innerRef` wraps the actual content, so a
  // ResizeObserver on it — unlike one on `contentRef` — fires when content
  // (e.g. fetched metrics) arrives after the panel has already rendered.
  const contentRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [thumbPosition, setThumbPosition] = useState(0);
  const [thumbSize, setThumbSize] = useState(1);
  const [trackHeight, setTrackHeight] = useState(0);

  const syncThumb = useCallback(() => {
    const el = contentRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const size =
      scrollHeight > 0 ? Math.min(clientHeight / scrollHeight, 1) : 1;
    const scrollable = scrollHeight - clientHeight;
    const position = scrollable > 0 ? scrollTop / scrollable : 0;
    setThumbSize(size);
    setThumbPosition(position * (1 - size));
    setTrackHeight(clientHeight);
  }, []);

  useEffect(() => {
    const content = contentRef.current;
    const inner = innerRef.current;
    if (!content || !inner) return;
    // No manual initial call: ResizeObserver fires its callback once,
    // asynchronously, right after `observe()` — covering the initial
    // measurement without a synchronous setState in the effect body.
    const resizeObserver = new ResizeObserver(syncThumb);
    resizeObserver.observe(content);
    resizeObserver.observe(inner);
    return () => resizeObserver.disconnect();
  }, [syncThumb]);

  return (
    <Panel color="primary" className="flex h-full min-h-0 flex-col gap-2 p-0">
      <div className="flex items-center justify-between gap-2 px-4 pt-2">
        <Typography variant="h5" component="h2" className="break-all">
          {title}
        </Typography>
        <Button size="small" color="neutral" onClick={onClose}>
          Close
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 flex-row gap-2">
        <div
          ref={contentRef}
          onScroll={syncThumb}
          className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden px-4 pb-2 [&::-webkit-scrollbar]:hidden"
          style={{ scrollbarWidth: 'none' }}
        >
          <div ref={innerRef} className="flex flex-col gap-4">
            {children}
          </div>
        </div>

        {trackHeight > 0 && (
          <Scrollbar
            height={trackHeight}
            thumbPosition={thumbPosition}
            thumbSize={thumbSize}
            className="shrink-0"
          />
        )}
      </div>
    </Panel>
  );
}
