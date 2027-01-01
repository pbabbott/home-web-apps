import {
  HEX_GEOMETRY,
  type HexOrientation,
  PERIMETER_APPROX,
  TRANSITION,
} from './constants';
import type { HexagonButtonStyles } from './useHexagonButtonStyles';

export type HexagonButtonLayersProps = HexagonButtonStyles & {
  orientation: HexOrientation;
};

export function HexagonButtonLayers(styles: HexagonButtonLayersProps) {
  const {
    fillColor,
    borderColor,
    borderWidth,
    innerGlowOpacity,
    innerGlowStroke,
    glossOpacity,
    shimmerOpacity,
    shimmerAnimation,
    travelRingOpacity,
    travelRing2Opacity,
    travelRingStroke,
    travelRing2Stroke,
    travelRingAnimation,
    travelRing2Animation,
  } = styles;
  const { clipId, outer, border, innerGlow } = HEX_GEOMETRY[styles.orientation];
  // Flat hexagons are tiled with overlapping boxes, so only the hexagon itself
  // takes the pointer.
  const hitArea = styles.orientation === 'flat' ? 'auto' : undefined;

  return (
    <>
      <polygon
        points={outer}
        fill={fillColor}
        style={{ transition: `fill ${TRANSITION}`, pointerEvents: hitArea }}
      />

      <g clipPath={`url(#${clipId})`}>
        <polygon
          points={outer}
          fill="url(#shimmerGrad)"
          opacity={shimmerOpacity}
          style={{
            transition: 'opacity 0.3s',
            pointerEvents: 'none',
            animation: shimmerAnimation,
          }}
        />
      </g>

      <g clipPath={`url(#${clipId})`}>
        <polygon
          points={outer}
          fill="url(#glossGrad)"
          opacity={glossOpacity}
          style={{
            transition: `opacity ${TRANSITION}`,
            pointerEvents: 'none',
          }}
        />
      </g>

      <polygon
        points={innerGlow}
        fill="none"
        stroke={innerGlowStroke}
        strokeWidth={8}
        opacity={innerGlowOpacity}
        style={{
          filter: 'url(#innerGlow)',
          transition: `opacity ${TRANSITION}`,
          pointerEvents: 'none',
        }}
      />

      <polygon
        points={border}
        fill="none"
        stroke={borderColor}
        strokeWidth={borderWidth}
        style={{
          transition: `stroke ${TRANSITION}, stroke-width 0.3s`,
        }}
      />

      <polygon
        points={border}
        fill="none"
        stroke={travelRingStroke}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeDasharray={`18 ${PERIMETER_APPROX - 18}`}
        strokeDashoffset={0}
        opacity={travelRingOpacity}
        style={{
          filter: 'url(#travelGlow)',
          pointerEvents: 'none',
          transition: 'opacity 0.4s',
          animation: travelRingAnimation,
        }}
      />
      <polygon
        points={border}
        fill="none"
        stroke={travelRing2Stroke}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeDasharray={`10 ${PERIMETER_APPROX - 10}`}
        strokeDashoffset={-(PERIMETER_APPROX / 2)}
        opacity={travelRing2Opacity}
        style={{
          filter: 'url(#travelGlow)',
          pointerEvents: 'none',
          transition: 'opacity 0.4s',
          animation: travelRing2Animation,
        }}
      />
    </>
  );
}
