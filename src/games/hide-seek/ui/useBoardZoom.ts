import type { PointerEvent as ReactPointerEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { PointerHandlers } from './useBoardInput';

export interface Size {
  width: number;
  height: number;
}

export interface Zoom {
  scale: number;
  tx: number;
  ty: number;
}

export const MIN_SCALE = 1;
export const MAX_SCALE = 2.2;
const IDENTITY: Zoom = { scale: 1, tx: 0, ty: 0 };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Keep the (top-left-anchored) scaled content covering the viewport. */
export function clampZoom(scale: number, tx: number, ty: number, viewport: Size, content: Size): Zoom {
  const s = clamp(scale, MIN_SCALE, MAX_SCALE);
  const minTx = Math.min(0, viewport.width - content.width * s);
  const minTy = Math.min(0, viewport.height - content.height * s);
  return { scale: s, tx: clamp(tx, minTx, 0), ty: clamp(ty, minTy, 0) };
}

interface Point {
  x: number;
  y: number;
}

interface Pinch {
  startDistance: number;
  startZoom: Zoom;
  /** Content-space point that sat under the midpoint when the pinch began. */
  anchor: Point;
}

const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) || 1;

function localPoint(e: ReactPointerEvent<HTMLElement>): { p: Point; size: Size } {
  const r = e.currentTarget.getBoundingClientRect();
  return { p: { x: e.clientX - r.left, y: e.clientY - r.top }, size: { width: r.width, height: r.height } };
}

/** Two-finger pinch + pan. One finger is left alone so it can mark cells. */
export function useBoardZoom(enabled: boolean): Zoom & { handlers: PointerHandlers } {
  const [zoom, setZoom] = useState<Zoom>(IDENTITY);
  const zoomRef = useRef<Zoom>(IDENTITY);
  const fingers = useRef(new Map<number, Point>());
  const pinch = useRef<Pinch | null>(null);

  const apply = (z: Zoom) => {
    zoomRef.current = z;
    setZoom(z);
  };

  // Drop any zoom the moment zoom is switched off (adjust state during render).
  if (!enabled && zoom !== IDENTITY) setZoom(IDENTITY);

  useEffect(() => {
    if (enabled) return;
    fingers.current.clear();
    pinch.current = null;
    zoomRef.current = IDENTITY;
  }, [enabled]);

  const beginPinch = () => {
    const [a, b] = [...fingers.current.values()];
    if (!a || !b) return;
    const m = midpoint(a, b);
    const z = zoomRef.current;
    pinch.current = {
      startDistance: distance(a, b),
      startZoom: z,
      anchor: { x: (m.x - z.tx) / z.scale, y: (m.y - z.ty) / z.scale },
    };
  };

  const release = (e: ReactPointerEvent<HTMLElement>) => {
    if (!fingers.current.delete(e.pointerId)) return;
    pinch.current = null;
    if (fingers.current.size >= 2) beginPinch();
  };

  const handlers: PointerHandlers = {
    onPointerDown: (e) => {
      if (!enabled) return;
      fingers.current.set(e.pointerId, localPoint(e).p);
      if (fingers.current.size === 2) beginPinch();
    },
    onPointerMove: (e) => {
      if (!enabled || !fingers.current.has(e.pointerId)) return;
      const { p, size } = localPoint(e);
      fingers.current.set(e.pointerId, p);
      const pn = pinch.current;
      if (!pn || fingers.current.size !== 2) return;
      const [a, b] = [...fingers.current.values()];
      if (!a || !b) return;
      const m = midpoint(a, b);
      const scale = clamp((pn.startZoom.scale * distance(a, b)) / pn.startDistance, MIN_SCALE, MAX_SCALE);
      apply(clampZoom(scale, m.x - pn.anchor.x * scale, m.y - pn.anchor.y * scale, size, size));
    },
    onPointerUp: release,
    onPointerCancel: release,
  };

  return { ...(enabled ? zoom : IDENTITY), handlers };
}
