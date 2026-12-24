import type { CSSProperties, KeyboardEvent } from 'react'
import { squareName } from '../../../platform/play/SquareGrid'
import { carColor, carName, kindOf, type Look } from '../content/looks'
import { SIZE, type Lot, type Move } from '../engine/lot'
import { freedom } from './talk'

interface LotButtonsProps {
  lot: Lot
  look: Look
  picked: number | null
  hint: Move | null
  /** Out of sight, under a 3D picture: only for the keyboard and screen readers. */
  hidden: boolean
  onPick(car: number): void
  onDrive(move: Move): void
}

const ARROWS: Readonly<Record<string, { across: boolean; by: 1 | -1 }>> = {
  ArrowLeft: { across: true, by: -1 }, ArrowRight: { across: true, by: 1 }, ArrowUp: { across: false, by: -1 }, ArrowDown: { across: false, by: 1 },
}
const FACES = { hero: '🐱', car: '', van: '📦', bus: '🚏', truck: '🍬' } as const

/** The lot in plain HTML: one button for each car, driven with the arrow keys. */
export function LotButtons({ lot, look, picked, hint, hidden, onPick, onDrive }: LotButtonsProps) {
  const onKey = (event: KeyboardEvent, car: number) => {
    const arrow = ARROWS[event.key]
    if (!arrow) return
    event.preventDefault()
    if (arrow.across === lot[car].across) onDrive({ car, by: arrow.by })
  }
  return (
    <div className={hidden ? 'visually-hidden' : 'pm-lot'} role="group" aria-label="Parking lot">
      {lot.map((car, i) => (
        <button
          key={i}
          type="button"
          data-car={i}
          data-hint={hint?.car === i || undefined}
          aria-pressed={picked === i}
          aria-label={`${carName(lot, i)} at ${squareName(car.y * SIZE + car.x, SIZE)}, ${car.length} long, ${freedom(lot, i)}`}
          style={{ '--paint': carColor(look, i), gridColumn: `${car.x + 1} / span ${car.across ? car.length : 1}`, gridRow: `${car.y + 1} / span ${car.across ? 1 : car.length}` } as CSSProperties}
          onFocus={() => onPick(i)}
          onClick={() => onPick(i)}
          onKeyDown={(e) => onKey(e, i)}
        >
          <span aria-hidden="true">{FACES[kindOf(lot, i)]}</span>
        </button>
      ))}
    </div>
  )
}
