import { memo } from 'react';
import type { CellMark } from '../game/reducer';

export const MARK_LABEL: Record<CellMark, string> = {
  empty: 'empty',
  x: 'marked no',
  red: 'wrong guess',
  found: 'animal found',
  revealed: 'animal found by a wrong X',
};

const SPARKLE_COUNT = 10;
const SPARKLE_COLORS = ['#fff', '#ffd23f', '#ff8fc7', '#7fe0ff'];

/** Deterministic burst so render stays pure: 10 rays, slightly varied length. */
const SPARKLES = Array.from({ length: SPARKLE_COUNT }, (_, i) => {
  const angle = (Math.PI * 2 * i) / SPARKLE_COUNT;
  const dist = 26 + ((i * 7) % 12);
  return {
    dx: `${(Math.cos(angle) * dist).toFixed(1)}px`,
    dy: `${(Math.sin(angle) * dist).toFixed(1)}px`,
    color: SPARKLE_COLORS[i % SPARKLE_COLORS.length],
  };
});

export interface CellProps {
  index: number;
  row: number;
  col: number;
  region: number;
  mark: CellMark;
  regionName: string;
  animal: string;
  highlighted: boolean;
  /** When this tile joins the opening ripple (ms after the board appears). */
  enterDelay?: number;
}

function XGlyph() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <line x1="3" y1="3" x2="17" y2="17" />
      <line x1="17" y1="3" x2="3" y2="17" />
    </svg>
  );
}

function CellView({ index, row, col, region, mark, regionName, animal, highlighted, enterDelay = 0 }: CellProps) {
  return (
    <div
      className="cell"
      role="img"
      data-cell={index}
      data-region={region}
      data-mark={mark}
      data-highlight={highlighted || undefined}
      style={{ '--enter-delay': `${enterDelay}ms` } as React.CSSProperties}
      aria-label={`Row ${row + 1}, column ${col + 1}, ${regionName}, ${MARK_LABEL[mark]}`}
    >
      {(mark === 'x' || mark === 'red') && <XGlyph />}
      {mark === 'found' && (
        <>
          <span className="pet" aria-hidden="true">
            {animal}
          </span>
          {SPARKLES.map((s, i) => (
            <span
              key={i}
              className="spark"
              aria-hidden="true"
              style={{ '--dx': s.dx, '--dy': s.dy, background: s.color } as React.CSSProperties}
            />
          ))}
        </>
      )}
      {mark === 'revealed' && (
        <>
          <span className="pet" aria-hidden="true">
            {animal}
          </span>
          {/* The mistake stays on show: a see-through red X over the animal. */}
          <XGlyph />
        </>
      )}
    </div>
  );
}

export const Cell = memo(CellView);
