import type { CSSProperties, Ref } from 'react'
import type { Drawings, Treat } from './box'
import { nameOf, wordFor } from './names'
import { TreatArt } from './treats'
import type { Drag, useDrag } from './useDrag'

type Labels = Readonly<Record<string, string>>

export function OrderCard({ wants, labels }: { wants: Readonly<Record<string, number>>; labels: Labels }) {
  return (
    <ul className="bx-order" aria-label="The order">
      {Object.entries(wants).filter(([, count]) => count > 0).map(([kind, count]) => (
        <li key={kind}>
          <b>{count}</b>
          <span className="bx-mini"><TreatArt kind={kind} /></span>
          <span className="bx-word">{wordFor(labels, kind, count)}</span>
        </li>
      ))}
    </ul>
  )
}

interface Shown {
  labels: Labels
  drawings: Drawings
  boxed: readonly Treat[]
  /** The lid is on: nothing moves any more. */
  packed: boolean
}

interface BoxProps extends Shown {
  ref: Ref<HTMLDivElement>
  places: number
  onTakeOut(treat: Treat): void
}

/** The open box, one place for each treat ordered. */
export function Box({ ref, places, boxed, packed, labels, drawings, onTakeOut }: BoxProps) {
  const cols = places <= 3 ? places : places === 4 ? 2 : 3
  const size = { '--cols': cols, '--rows': Math.ceil(places / cols) } as CSSProperties
  return (
    <div ref={ref} className="bx-box" data-testid="box" data-packed={packed} style={size}>
      {Array.from({ length: places }, (_, i) => {
        const treat = boxed[i]
        return (
          <div key={i} className="bx-place">
            {treat && (
              <button type="button" className="bx-treat bx-in" disabled={packed} aria-label={`Take ${nameOf(labels, treat).toLowerCase()} out`} onClick={() => onTakeOut(treat)}>
                <TreatArt kind={treat.kind} drawing={drawings[treat.key]} />
              </button>
            )}
          </div>
        )
      })}
      {packed && (
        <div className="bx-lid" aria-hidden="true">
          <i className="bx-ribbon-down" />
          <i className="bx-ribbon-across" />
          <i className="bx-bow" />
        </div>
      )}
    </div>
  )
}

interface CounterProps extends Shown {
  ref: Ref<HTMLDivElement>
  tray: readonly Treat[]
  /** The treat that was just sent back, and how many have been. */
  hop: { key: string; turn: number } | null
  drag: Drag | null
  handlers: ReturnType<typeof useDrag>['handlers']
}

/** The tray she takes treats from. Each keeps its spot, so nothing shuffles about. */
export function Counter({ ref, tray, boxed, packed, labels, drawings, hop, drag, handlers }: CounterProps) {
  return (
    <div ref={ref} className="bx-tray bx-counter" role="group" aria-label="Your tray">
      {tray.map((t) => (
        <span key={t.key} className="bx-spot">
          {!boxed.includes(t) && (
            <button
              // A new element each time, so the hop plays again.
              key={hop?.key === t.key ? hop.turn : 0}
              type="button"
              className="bx-treat"
              data-hop={hop?.key === t.key}
              data-dragging={drag?.key === t.key}
              style={drag?.key === t.key ? { translate: `${drag.x}px ${drag.y}px` } : undefined}
              disabled={packed}
              aria-label={`${nameOf(labels, t)}, ${drawings[t.key]?.length ? 'iced' : 'plain'}. Put it in the box`}
              {...handlers(t.key)}
            >
              <TreatArt kind={t.kind} drawing={drawings[t.key]} />
            </button>
          )}
        </span>
      ))}
    </div>
  )
}
