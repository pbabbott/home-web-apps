import { useState } from 'react';
import {
  KEYFRAMES_STYLES,
  type HexOrientation,
  type HexStatus,
} from './constants';
import { useHexagonButtonStyles } from './useHexagonButtonStyles';
import { HexagonButtonDefs } from './HexagonButtonDefs';
import { HexagonButtonLayers } from './HexagonButtonLayers';
import { HexagonButtonLabels } from './HexagonButtonLabels';

export type { HexOrientation, HexStatus };

export interface HexagonButtonProps {
  label?: string;
  lowerLabel?: string;
  active?: boolean;
  /** false = suppress shimmer sweep and travel-ring spark effects (e.g. reduced-motion mode). Selected styling (color/border/glow) is unaffected. */
  animated?: boolean;
  /** Drives idle fill/border/glow (e.g. a live health check). Hover/active chrome is unaffected, so "selected" stays visually distinct from "unhealthy". */
  status?: HexStatus;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  /** `flat` rotates the hexagon to have a flat top edge. */
  orientation?: HexOrientation;
  /** Accessible name, for when the visible label does not describe the action. */
  ariaLabel?: string;
}

export function HexagonButton({
  label = '',
  lowerLabel = '',
  active = false,
  animated = true,
  status,
  onClick,
  orientation = 'pointy',
  ariaLabel,
}: HexagonButtonProps) {
  const [hovered, setHovered] = useState(false);
  const styles = useHexagonButtonStyles(active, hovered, animated, status);

  return (
    <>
      <style>{KEYFRAMES_STYLES}</style>
      <button
        style={{
          position: 'relative',
          width: 100,
          height: 100,
          cursor: 'pointer',
          outline: 'none',
          background: 'transparent',
          border: 'none',
          padding: 0,
          WebkitTapHighlightColor: 'transparent',
          pointerEvents: orientation === 'flat' ? 'none' : undefined,
        }}
        onClick={onClick}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        aria-pressed={active}
        aria-label={ariaLabel}
      >
        <svg
          width="100"
          height="100"
          viewBox="0 0 100 100"
          style={{
            overflow: 'visible',
            transition: 'filter 0.4s ease',
            filter: styles.svgFilter,
          }}
        >
          <HexagonButtonDefs orientation={orientation} />
          <HexagonButtonLayers {...styles} orientation={orientation} />
          <HexagonButtonLabels
            label={label}
            lowerLabel={lowerLabel}
            active={active}
            hovered={hovered}
          />
        </svg>
      </button>
    </>
  );
}
