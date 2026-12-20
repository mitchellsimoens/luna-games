import { act, renderHook } from '@testing-library/react';
import type { PointerEvent as RPointerEvent } from 'react';
import { describe, expect, it } from 'vitest';
import { clampZoom, useBoardZoom } from './useBoardZoom';

const viewport = { width: 300, height: 300 };
const content = { width: 300, height: 300 };

describe('clampZoom', () => {
  it('clamps scale to [1, 2.2]', () => {
    expect(clampZoom(0.5, 0, 0, viewport, content).scale).toBe(1);
    expect(clampZoom(5, 0, 0, viewport, content).scale).toBe(2.2);
  });

  it('keeps content edges covering the viewport', () => {
    const r = clampZoom(2, 50, 50, viewport, content);
    expect(r).toEqual({ scale: 2, tx: 0, ty: 0 });
    const l = clampZoom(2, -999, -999, viewport, content);
    expect(l).toEqual({ scale: 2, tx: -300, ty: -300 });
  });

  it('resets translation at scale 1', () => {
    expect(clampZoom(1, -40, 20, viewport, content)).toEqual({ scale: 1, tx: 0, ty: 0 });
  });
});

function ev(pointerId: number, clientX: number, clientY: number) {
  return {
    pointerId,
    clientX,
    clientY,
    currentTarget: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 300 }) },
  } as unknown as RPointerEvent<HTMLElement>;
}

describe('useBoardZoom', () => {
  it('ignores everything when disabled', () => {
    const { result } = renderHook(() => useBoardZoom(false));
    act(() => {
      result.current.handlers.onPointerDown(ev(1, 100, 100));
      result.current.handlers.onPointerDown(ev(2, 200, 100));
      result.current.handlers.onPointerMove(ev(2, 280, 100));
    });
    expect(result.current.scale).toBe(1);
  });

  it('does not zoom with one finger', () => {
    const { result } = renderHook(() => useBoardZoom(true));
    act(() => {
      result.current.handlers.onPointerDown(ev(1, 100, 100));
      result.current.handlers.onPointerMove(ev(1, 200, 200));
    });
    expect(result.current.scale).toBe(1);
  });

  it('pinching out zooms in around the midpoint', () => {
    const { result } = renderHook(() => useBoardZoom(true));
    act(() => {
      result.current.handlers.onPointerDown(ev(1, 100, 150));
      result.current.handlers.onPointerDown(ev(2, 200, 150));
      result.current.handlers.onPointerMove(ev(2, 300, 150)); // distance 100 → 200
    });
    expect(result.current.scale).toBeCloseTo(2);
    expect(result.current.tx).toBeLessThanOrEqual(0);
  });

  it('releasing a finger ends the pinch', () => {
    const { result } = renderHook(() => useBoardZoom(true));
    act(() => {
      result.current.handlers.onPointerDown(ev(1, 100, 150));
      result.current.handlers.onPointerDown(ev(2, 200, 150));
      result.current.handlers.onPointerMove(ev(2, 300, 150));
      result.current.handlers.onPointerUp(ev(2, 300, 150));
      result.current.handlers.onPointerMove(ev(1, 0, 0));
    });
    expect(result.current.scale).toBeCloseTo(2);
  });

  it('resets when disabled', () => {
    const { result, rerender } = renderHook(({ on }) => useBoardZoom(on), { initialProps: { on: true } });
    act(() => {
      result.current.handlers.onPointerDown(ev(1, 100, 150));
      result.current.handlers.onPointerDown(ev(2, 200, 150));
      result.current.handlers.onPointerMove(ev(2, 300, 150));
    });
    rerender({ on: false });
    expect(result.current.scale).toBe(1);
  });
});
