import { useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'

export interface GridSquare {
  /** Read aloud after the square's name. */
  says: string
  /** What is on it, for the eyes. */
  shows?: ReactNode
  /** For styling: becomes data-look. */
  look?: string
  color?: string
  lit?: boolean
}

interface SquareGridProps {
  label: string
  columns: number
  squares: readonly GridSquare[]
  /** Out of sight, over a 3D picture: only for the keyboard and screen readers. */
  hidden?: boolean
  onPick(square: number): void
  onAim?(square: number | null): void
}

const STEPS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
}

/** "B3": letters across, numbers down. */
export const squareName = (square: number, columns: number): string =>
  `${String.fromCharCode(65 + (square % columns))}${Math.floor(square / columns) + 1}`

/** A board in plain HTML. It is the whole board without WebGL, and the accessible one with it. */
export function SquareGrid({ label, columns, squares, hidden = false, onPick, onAim }: SquareGridProps) {
  const [at, setAt] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const rows = Math.ceil(squares.length / columns)

  const step = (event: KeyboardEvent) => {
    const by = STEPS[event.key]
    if (!by) return
    event.preventDefault()
    const x = Math.min(columns - 1, Math.max(0, (at % columns) + by[0]))
    const y = Math.min(rows - 1, Math.max(0, Math.floor(at / columns) + by[1]))
    root.current?.querySelectorAll('button')[y * columns + x]?.focus()
  }

  return (
    <div
      ref={root}
      className={hidden ? 'visually-hidden' : 'square-grid'}
      style={{ '--columns': columns, '--rows': rows } as CSSProperties}
      role="group"
      aria-label={label}
      onKeyDown={step}
      onBlur={() => onAim?.(null)}
      onPointerLeave={() => onAim?.(null)}
    >
      {squares.map((s, i) => (
        <button
          key={i}
          type="button"
          data-square={i}
          data-look={s.look}
          data-lit={s.lit || undefined}
          style={s.color ? ({ '--paint': s.color } as CSSProperties) : undefined}
          tabIndex={i === at ? 0 : -1}
          aria-label={`${squareName(i, columns)}, ${s.says}`}
          onFocus={() => {
            setAt(i)
            onAim?.(i)
          }}
          onPointerEnter={() => onAim?.(i)}
          onClick={() => onPick(i)}
        >
          <span aria-hidden="true">{s.shows}</span>
        </button>
      ))}
    </div>
  )
}
