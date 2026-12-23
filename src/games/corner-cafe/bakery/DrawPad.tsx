import { useRef, type PointerEvent } from 'react'
import type { Drawing, Point } from './box'
import { TreatArt } from './treats'

/** Points closer than this add nothing to see. */
const MIN_STEP = 1.2

interface DrawPadProps {
  kind: string
  label: string
  drawing: Drawing
  colour: string
  onChange(update: (drawing: Drawing) => Drawing): void
}

/** Where a finger is, in the treat's own square, which sits centred in the pad. */
function toTreat(e: PointerEvent<HTMLElement>): Point | null {
  const box = e.currentTarget.getBoundingClientRect()
  const side = Math.min(box.width, box.height)
  if (!side) return null
  const at = (pos: number, start: number, length: number) => ((pos - start - (length - side) / 2) / side) * 100
  return { x: at(e.clientX, box.left, box.width), y: at(e.clientY, box.top, box.height) }
}

/** The big treat. One finger draws; any others are ignored until it lifts. */
export function DrawPad({ kind, label, drawing, colour, onChange }: DrawPadProps) {
  const finger = useRef<{ id: number; last: Point } | null>(null)

  const down = (e: PointerEvent<HTMLDivElement>) => {
    const point = toTreat(e)
    if (finger.current || !point || e.button > 0) return
    finger.current = { id: e.pointerId, last: point }
    e.currentTarget.setPointerCapture?.(e.pointerId)
    onChange((d) => [...d, { colour, points: [point] }])
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const held = finger.current
    const point = toTreat(e)
    if (!held || held.id !== e.pointerId || !point) return
    if (Math.hypot(point.x - held.last.x, point.y - held.last.y) < MIN_STEP) return
    held.last = point
    onChange((d) => {
      const line = d[d.length - 1]
      return line ? [...d.slice(0, -1), { ...line, points: [...line.points, point] }] : d
    })
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    if (finger.current?.id === e.pointerId) finger.current = null
  }

  return (
    <div
      className="bx-pad"
      data-testid="pad"
      role="img"
      aria-label={`${label}, ${drawing.length ? 'iced' : 'plain'}. Draw with your finger, or use Smile for me.`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
    >
      <TreatArt kind={kind} drawing={drawing} hint />
    </div>
  )
}
