import type { PointerEvent as ReactPointerEvent } from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CellIndex } from '../engine/types';
import type { CellMark, GameAction } from '../game/reducer';

export interface PointerHandlers {
  onPointerDown(e: ReactPointerEvent<HTMLElement>): void;
  onPointerMove(e: ReactPointerEvent<HTMLElement>): void;
  onPointerUp(e: ReactPointerEvent<HTMLElement>): void;
  onPointerCancel(e: ReactPointerEvent<HTMLElement>): void;
}

/** In-progress drag stroke, shown live before the single paintX is dispatched. */
export interface StrokePreview {
  cells: ReadonlySet<CellIndex>;
  mode: 'add' | 'remove';
}

export type BoardInput = PointerHandlers & {
  onLostPointerCapture(e: ReactPointerEvent<HTMLElement>): void;
  preview: StrokePreview | null;
};

export interface BoardInputOptions {
  getCellAt(x: number, y: number): CellIndex | null;
  getMark(c: CellIndex): CellMark;
  dispatch(a: GameAction): void;
  /** Max gap between taps on the same cell to count as a double-tap. */
  doubleTapMs?: number;
}

interface Stroke {
  pointerId: number;
  cells: CellIndex[];
  mode: 'add' | 'remove';
  /** The first touch's toggleX changed the board (so it pushed an undo step). */
  toggled: boolean;
}

interface LastTap {
  cell: CellIndex;
  at: number;
  toggled: boolean;
}

const DEFAULT_DOUBLE_TAP_MS = 320;

const isToggleable = (m: CellMark) => m === 'empty' || m === 'x';

export function useBoardInput(opts: BoardInputOptions): BoardInput {
  const optsRef = useRef(opts);
  useLayoutEffect(() => {
    optsRef.current = opts;
  });

  const pointers = useRef(new Set<number>());
  const stroke = useRef<Stroke | null>(null);
  const lastTap = useRef<LastTap | null>(null);
  const [preview, setPreview] = useState<StrokePreview | null>(null);

  useEffect(() => {
    const active = pointers.current;
    return () => active.clear();
  }, []);

  const revertFirstTouch = () => {
    if (stroke.current?.toggled) optsRef.current.dispatch({ type: 'undo' });
  };

  const onPointerDown: PointerHandlers['onPointerDown'] = (e) => {
    const { getCellAt, getMark, dispatch, doubleTapMs = DEFAULT_DOUBLE_TAP_MS } = optsRef.current;
    if (e.pointerType === 'mouse' && e.button !== 0) return; // right/middle click never marks
    pointers.current.add(e.pointerId);

    if (pointers.current.size > 1) {
      // Two fingers = zoom gesture. Undo the first finger's toggle and stay quiet.
      revertFirstTouch();
      stroke.current = null;
      lastTap.current = null;
      setPreview(null);
      return;
    }

    const cell = getCellAt(e.clientX, e.clientY);
    if (cell === null) return;

    const now = performance.now();
    const prev = lastTap.current;
    lastTap.current = null;

    if (prev && prev.cell === cell && now - prev.at <= doubleTapMs) {
      if (prev.toggled) dispatch({ type: 'undo' });
      dispatch({ type: 'guess', cell });
      stroke.current = null;
      return;
    }

    const before = getMark(cell);
    const toggled = isToggleable(before);
    dispatch({ type: 'toggleX', cell });
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Capture only keeps a drag alive off-board; it can fail for synthetic pointers.
    }
    stroke.current = { pointerId: e.pointerId, cells: [cell], mode: before === 'x' ? 'remove' : 'add', toggled };
    lastTap.current = { cell, at: now, toggled };
  };

  const onPointerMove: PointerHandlers['onPointerMove'] = (e) => {
    const s = stroke.current;
    if (!s || s.pointerId !== e.pointerId || pointers.current.size > 1) return;
    const cell = optsRef.current.getCellAt(e.clientX, e.clientY);
    if (cell === null || s.cells.includes(cell)) return;
    const next = { ...s, cells: [...s.cells, cell] };
    stroke.current = next;
    setPreview({ cells: new Set(next.cells), mode: next.mode });
    lastTap.current = null; // a drag is never half of a double-tap
  };

  const finish = (e: ReactPointerEvent<HTMLElement>, commit: boolean) => {
    pointers.current.delete(e.pointerId);
    const s = stroke.current;
    if (!s || s.pointerId !== e.pointerId) return;
    stroke.current = null;
    setPreview(null);
    if (s.cells.length < 2) return;
    // Replace the first-touch toggle with a single paint so the drag is one undo step.
    if (s.toggled) optsRef.current.dispatch({ type: 'undo' });
    if (commit) optsRef.current.dispatch({ type: 'paintX', cells: s.cells, mode: s.mode });
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: (e) => finish(e, true),
    onPointerCancel: (e) => finish(e, false),
    onLostPointerCapture: (e) => finish(e, false),
    preview,
  };
}
