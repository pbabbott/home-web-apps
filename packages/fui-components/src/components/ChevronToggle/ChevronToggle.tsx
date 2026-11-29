import * as React from 'react';
import { ChevronDownIcon } from '@radix-ui/react-icons';
import { extendedTwMerge } from '../../utils/extendTwMerge';

export interface ChevronToggleProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Whether the thing it controls is expanded; flips the chevron upward. */
  open?: boolean;
  /** Accessible label. Defaults to `Toggle details`. */
  'aria-label'?: string;
}

/**
 * Expand/collapse chevron button. Pass `open` when you control it yourself, or
 * wrap it in a Radix `Collapsible.Trigger asChild`, which supplies
 * `data-state` and `aria-expanded` and takes over from `open`.
 */
export const ChevronToggle = React.forwardRef<
  HTMLButtonElement,
  ChevronToggleProps
>(function ChevronToggle(
  {
    open = false,
    className,
    'aria-label': ariaLabel = 'Toggle details',
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={ariaLabel}
      aria-expanded={open}
      data-state={open ? 'open' : 'closed'}
      className={extendedTwMerge(
        'group/chevron shrink-0 cursor-pointer p-2 text-primary-400 outline-none transition-colors hover:text-primary-200 focus-visible:ring-1 focus-visible:ring-primary-400 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <ChevronDownIcon
        aria-hidden="true"
        className="size-5 transition-transform group-data-[state=open]/chevron:rotate-180"
      />
    </button>
  );
});
