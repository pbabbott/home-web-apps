import { useEffect, useRef, useState } from 'react';
import { HexagonButton } from '../HexagonButton/HexagonButton';
import type { TiledHexagonTile } from '../TiledHexagons/TiledHexagons';

const TILE_SIZE = 100;
/** Flat-top hexagon from HexagonButton (R=45): wider than it is tall. */
const HEX_WIDTH = 90;
const HEX_HEIGHT = 78;

export type HexagonClusterTile = Omit<TiledHexagonTile, 'text'> & {
  /** Columns overlap by a quarter of a hexagon. */
  column: number;
  /** In half hexagon heights; neighboring columns differ by 1. */
  row: number;
  /** Fades the tile, e.g. for an empty position. */
  dimmed?: boolean;
  ariaLabel?: string;
};

export type HexagonClusterProps = {
  tiles: HexagonClusterTile[];
  tileGap?: number;
  animated?: boolean;
};

export function HexagonCluster({
  tiles,
  tileGap = 2,
  animated = true,
}: HexagonClusterProps) {
  const columnStep = 0.75 * HEX_WIDTH + tileGap;
  const rowStep = (HEX_HEIGHT + tileGap) / 2;
  const columns = tiles.map((tile) => tile.column);
  const rows = tiles.map((tile) => tile.row);
  const minColumn = tiles.length ? Math.min(...columns) : 0;
  const minRow = tiles.length ? Math.min(...rows) : 0;
  const width = tiles.length
    ? (Math.max(...columns) - minColumn) * columnStep + TILE_SIZE
    : 0;
  const height = tiles.length
    ? (Math.max(...rows) - minRow) * rowStep + TILE_SIZE
    : 0;

  // Shrinks to the width available; never grows past natural size.
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || width === 0) return;
    const observer = new ResizeObserver(() => {
      setScale(Math.min(1, el.clientWidth / width));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [width]);

  return (
    <div
      ref={containerRef}
      style={{ width: '100%', maxWidth: width, height: height * scale }}
    >
      <div
        style={{
          position: 'relative',
          width,
          height,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      >
        {tiles.map((tile) => (
          <div
            key={`${tile.column},${tile.row}`}
            style={{
              position: 'absolute',
              left: (tile.column - minColumn) * columnStep,
              top: (tile.row - minRow) * rowStep,
              width: TILE_SIZE,
              height: TILE_SIZE,
              opacity: tile.dimmed && !tile.active ? 0.5 : 1,
              pointerEvents: 'none',
            }}
          >
            <HexagonButton
              orientation="flat"
              label={tile.label}
              lowerLabel={tile.lowerLabel}
              active={tile.active}
              status={tile.status}
              animated={animated}
              onClick={tile.onClick}
              ariaLabel={tile.ariaLabel}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
