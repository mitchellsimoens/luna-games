import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CellIndex } from '../engine/types';
import type { CellMark, GameAction, GameState } from '../game/reducer';
import { Cell } from './Cell';
import { useBoardInput, type PointerHandlers } from './useBoardInput';
import { useBoardZoom } from './useBoardZoom';
import './board.css';
import './motion.css';

/** Structurally identical to the engine's `Unit` (state.ts). */
export interface HighlightUnit {
  kind: 'row' | 'col' | 'region';
  index: number;
}

export interface BoardProps {
  state: GameState;
  dispatch(a: GameAction): void;
  /** Emoji shown on found cells. */
  animal: string;
  highlight?: { cells: CellIndex[]; units: HighlightUnit[] };
  regionName?(id: number): string;
}

const ZOOM_MAX_VIEWPORT = 600;
const defaultRegionName = (id: number) => `Color ${id + 1}`;

function useViewportWidth(): number {
  const [width, setWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return width;
}

function highlightedSet(n: number, regions: number[], h: BoardProps['highlight']): Set<CellIndex> {
  const out = new Set<CellIndex>(h?.cells ?? []);
  for (const u of h?.units ?? []) {
    for (let i = 0; i < n * n; i++) {
      const hit =
        u.kind === 'row' ? Math.floor(i / n) === u.index : u.kind === 'col' ? i % n === u.index : regions[i] === u.index;
      if (hit) out.add(i);
    }
  }
  return out;
}

const compose =
  (a: PointerHandlers, b: PointerHandlers): PointerHandlers => ({
    onPointerDown: (e) => (a.onPointerDown(e), b.onPointerDown(e)),
    onPointerMove: (e) => (a.onPointerMove(e), b.onPointerMove(e)),
    onPointerUp: (e) => (a.onPointerUp(e), b.onPointerUp(e)),
    onPointerCancel: (e) => (a.onPointerCancel(e), b.onPointerCancel(e)),
  });

export function Board({ state, dispatch, animal, highlight, regionName = defaultRegionName }: BoardProps) {
  const { n, regions } = state.puzzle;
  const viewportWidth = useViewportWidth();
  const zoomEnabled = n === 10 && viewportWidth < ZOOM_MAX_VIEWPORT;
  const zoom = useBoardZoom(zoomEnabled);
  const gridRef = useRef<HTMLDivElement>(null);

  const getCellAt = useCallback((x: number, y: number): CellIndex | null => {
    const el = document.elementFromPoint?.(x, y)?.closest<HTMLElement>('[data-cell]');
    const idx = el && gridRef.current?.contains(el) ? Number(el.dataset.cell) : NaN;
    return Number.isInteger(idx) ? idx : null;
  }, []);

  const input = useBoardInput({
    getCellAt,
    getMark: (c) => state.marks[c] ?? 'empty',
    dispatch,
  });
  const { preview, onLostPointerCapture, ...inputHandlers } = input;
  const handlers = { ...compose(inputHandlers, zoom.handlers), onLostPointerCapture };

  const shownMark = (i: number): CellMark => {
    const m = state.marks[i] ?? 'empty';
    if (!preview?.cells.has(i) || (m !== 'empty' && m !== 'x')) return m;
    return preview.mode === 'add' ? 'x' : 'empty';
  };

  const lit = useMemo(() => highlightedSet(n, regions, highlight), [n, regions, highlight]);
  const zoomed = zoom.scale !== 1;

  return (
    <div className="board-viewport" data-zoom-enabled={zoomEnabled} {...handlers}>
      <div
        ref={gridRef}
        className="board"
        role="group"
        aria-label="Puzzle board"
        data-zoomed={zoomed || undefined}
        style={
          {
            '--n': n,
            transform: zoomed ? `translate(${zoom.tx}px, ${zoom.ty}px) scale(${zoom.scale})` : undefined,
          } as React.CSSProperties
        }
      >
        {state.marks.map((_, i) => (
          <Cell
            key={i}
            index={i}
            row={Math.floor(i / n)}
            col={i % n}
            region={regions[i] ?? 0}
            mark={shownMark(i)}
            regionName={regionName(regions[i] ?? 0)}
            animal={animal}
            highlighted={lit.has(i)}
          />
        ))}
      </div>
    </div>
  );
}
