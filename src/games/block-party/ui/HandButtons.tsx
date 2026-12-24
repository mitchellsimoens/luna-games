import type { CSSProperties } from 'react'
import { fitsSomewhere, LEVELS, type Game } from '../engine/game'
import { FAMILY_NAMES, paintOf, shapeOf } from '../engine/shapes'
import { paintColor, type Look } from '../content/looks'

interface HandButtonsProps {
  game: Game
  look: Look
  picked: number | null
  /** Out of sight, over the 3D picture. */
  hidden: boolean
  onPick(slot: number, byKeyboard: boolean): void
  onFocus(slot: number | null): void
}

/** The waiting blocks as buttons: pick one, then pick a square. */
export function HandButtons({ game, look, picked, hidden, onPick, onFocus }: HandButtonsProps) {
  const { size } = LEVELS[game.level]
  return (
    <div className={hidden ? 'visually-hidden' : 'bp-hand'} role="group" aria-label="Your blocks" onBlur={() => onFocus(null)}>
      {game.hand.map((id, slot) => {
        if (!id) return <span key={slot} className="bp-used" />
        const shape = shapeOf(id)
        const fits = fitsSomewhere(game.cells, size, shape)
        const style = { '--w': shape.w, '--h': shape.h, '--paint': paintColor(look, paintOf(shape)) } as CSSProperties
        return (
          <button
            key={slot}
            type="button"
            data-slot={slot}
            aria-pressed={picked === slot}
            data-stuck={!fits || undefined}
            aria-label={`${FAMILY_NAMES[shape.family]}, ${shape.w} wide and ${shape.h} high${fits ? '' : ', does not fit now'}`}
            onFocus={() => onFocus(slot)}
            onClick={(e) => onPick(slot, e.detail === 0)}
          >
            <span className="bp-shape" style={style} aria-hidden="true">
              {shape.cells.map(([x, y]) => (
                <i key={`${x}.${y}`} style={{ gridColumn: x + 1, gridRow: y + 1 }} />
              ))}
            </span>
          </button>
        )
      })}
    </div>
  )
}
