import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { squareName, type Square } from './squares'

interface FlatBoardProps {
  label: string
  size: number
  squares: readonly Square[]
  /** Out of sight, over the 3D picture: only for the keyboard and screen readers. */
  hidden?: boolean
  /** Squares to light up, e.g. the friend being moved. */
  picked?: readonly number[]
  /** Without it the board is a picture, not something to play on. */
  onPick?(cell: number): void
  onAim?(cell: number | null): void
}

const STEPS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/** A board in plain HTML. It is the whole board without WebGL, and the accessible one with it. */
export function FlatBoard({ label, size, squares, hidden = false, picked = [], onPick, onAim }: FlatBoardProps) {
  const [at, setAt] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const className = hidden ? 'visually-hidden' : 'sf-flat'
  const style = { '--n': size } as CSSProperties

  if (!onPick)
    return (
      <div className={className} style={style} role="img" aria-label={label}>
        {squares.map((s, i) => (
          <span key={i} className="sf-square" data-look={s.look}>
            {s.emoji}
          </span>
        ))}
      </div>
    )

  const step = (event: KeyboardEvent) => {
    const by = STEPS[event.key]
    if (!by) return
    event.preventDefault()
    const x = Math.min(size - 1, Math.max(0, (at % size) + by[0]))
    const y = Math.min(size - 1, Math.max(0, Math.floor(at / size) + by[1]))
    root.current?.querySelectorAll('button')[y * size + x]?.focus()
  }

  return (
    <div ref={root} className={className} style={style} role="group" aria-label={label} onKeyDown={step} onBlur={() => onAim?.(null)}>
      {squares.map((s, i) => (
        <button
          key={i}
          type="button"
          className="sf-square"
          data-look={s.look}
          data-picked={picked.includes(i) || undefined}
          aria-pressed={picked.length > 0 ? picked.includes(i) : undefined}
          data-square={i}
          tabIndex={i === at ? 0 : -1}
          aria-label={`${squareName(i, size)}, ${s.says}`}
          onFocus={() => {
            setAt(i)
            onAim?.(i)
          }}
          onClick={() => onPick(i)}
        >
          <span aria-hidden="true">{s.emoji}</span>
        </button>
      ))}
    </div>
  )
}
