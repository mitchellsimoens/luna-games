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
  /** A drag that starts on an X erases; otherwise it marks. */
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
  /** When the finger went down; a double-tap window is measured from here. */
  at: number;
}

/** A finished single tap whose X waits until we know it isn't half of a double-tap. */
interface PendingTap {
  cell: CellIndex;
  at: number;
  timer: ReturnType<typeof setTimeout> | null;
}

const DEFAULT_DOUBLE_TAP_MS = 320;

/**
 * Pointer input for the board.
 *
 * - Tap: toggles a black X once the double-tap window has passed, so a double-tap never flashes an X first.
 * - Double-tap (on an empty tile or a black X): a guess.
 * - Drag across cells: one paint stroke (one undo step), previewed live; starting on an X erases instead.
 * - Two fingers: zoom, so no marks at all.
 */
export function useBoardInput(opts: BoardInputOptions): BoardInput {
  const optsRef = useRef(opts);
  useLayoutEffect(() => {
    optsRef.current = opts;
  });

  const pointers = useRef(new Set<number>());
  const stroke = useRef<Stroke | null>(null);
  const pending = useRef<PendingTap | null>(null);
  const [preview, setPreview] = useState<StrokePreview | null>(null);

  const dropPending = () => {
    const p = pending.current;
    if (p?.timer) clearTimeout(p.timer);
    pending.current = null;
    return p;
  };

  /** Commit a waiting tap's X right now (another cell was touched, or the window ran out). */
  const flushPending = () => {
    const p = dropPending();
    if (p) optsRef.current.dispatch({ type: 'toggleX', cell: p.cell });
  };

  useEffect(() => {
    const active = pointers.current;
    return () => {
      active.clear();
      dropPending();
    };
  }, []);

  const onPointerDown: PointerHandlers['onPointerDown'] = (e) => {
    const { getCellAt, getMark, dispatch, doubleTapMs = DEFAULT_DOUBLE_TAP_MS } = optsRef.current;
    if (e.pointerType === 'mouse' && e.button !== 0) return; // right/middle click never marks
    pointers.current.add(e.pointerId);

    if (pointers.current.size > 1) {
      // Two fingers = zoom gesture: nothing from either finger counts.
      dropPending();
      stroke.current = null;
      setPreview(null);
      return;
    }

    const cell = getCellAt(e.clientX, e.clientY);
    if (cell === null) return;

    const now = performance.now();
    const prev = pending.current;
    if (prev && prev.cell === cell && now - prev.at <= doubleTapMs) {
      dropPending();
      dispatch({ type: 'guess', cell });
      stroke.current = null;
      return;
    }
    flushPending();

    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Capture only keeps a drag alive off-board; it can fail for synthetic pointers.
    }
    stroke.current = { pointerId: e.pointerId, cells: [cell], mode: getMark(cell) === 'x' ? 'remove' : 'add', at: now };
  };

  const onPointerMove: PointerHandlers['onPointerMove'] = (e) => {
    const s = stroke.current;
    if (!s || s.pointerId !== e.pointerId || pointers.current.size > 1) return;
    const cell = optsRef.current.getCellAt(e.clientX, e.clientY);
    if (cell === null || s.cells.includes(cell)) return;
    const next = { ...s, cells: [...s.cells, cell] };
    stroke.current = next;
    setPreview({ cells: new Set(next.cells), mode: next.mode });
  };

  const finish = (e: ReactPointerEvent<HTMLElement>, commit: boolean) => {
    pointers.current.delete(e.pointerId);
    const s = stroke.current;
    if (!s || s.pointerId !== e.pointerId) return;
    stroke.current = null;
    setPreview(null);
    if (!commit) return;
    const { dispatch, doubleTapMs = DEFAULT_DOUBLE_TAP_MS } = optsRef.current;
    if (s.cells.length > 1) {
      dispatch({ type: 'paintX', cells: s.cells, mode: s.mode });
      return;
    }
    // A single tap: wait out the rest of the double-tap window before the X appears.
    const wait = s.at + doubleTapMs - performance.now();
    if (wait <= 0) {
      dispatch({ type: 'toggleX', cell: s.cells[0] });
      return;
    }
    const tap: PendingTap = { cell: s.cells[0], at: s.at, timer: null };
    tap.timer = setTimeout(() => {
      if (pending.current === tap) flushPending();
    }, wait);
    pending.current = tap;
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
