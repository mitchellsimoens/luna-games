import { useRef, useState, type MouseEvent, type PointerEvent } from 'react'

/** A finger may wobble this far and still mean a tap. */
const SLOP = 8

export interface Drag {
  key: string
  x: number
  y: number
}

/** Drag a button onto a target, or just press it. One finger at a time. */
export function useDrag(isOverTarget: (x: number, y: number) => boolean, send: (key: string) => void) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const finger = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null)
  const dragged = useRef(false)

  const end = (e: PointerEvent, key: string, dropped: boolean) => {
    const held = finger.current
    if (!held || held.id !== e.pointerId) return
    finger.current = null
    setDrag(null)
    if (dropped && held.moved && isOverTarget(e.clientX, e.clientY)) send(key)
  }

  return {
    drag,
    handlers: (key: string) => ({
      onPointerDown(e: PointerEvent<HTMLElement>) {
        if (finger.current || e.button > 0) return
        dragged.current = false
        finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }
        e.currentTarget.setPointerCapture?.(e.pointerId)
      },
      onPointerMove(e: PointerEvent) {
        const held = finger.current
        if (!held || held.id !== e.pointerId) return
        const x = e.clientX - held.x
        const y = e.clientY - held.y
        if (!held.moved && Math.hypot(x, y) < SLOP) return
        held.moved = dragged.current = true
        setDrag({ key, x, y })
      },
      onPointerUp: (e: PointerEvent) => end(e, key, true),
      onPointerCancel: (e: PointerEvent) => end(e, key, false),
      onLostPointerCapture: (e: PointerEvent) => end(e, key, false),
      // The click that ends a drag is not a tap. Keyboards click with no count.
      onClick(e: MouseEvent) {
        if (e.detail === 0 || !dragged.current) send(key)
      },
    }),
  }
}
