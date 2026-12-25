import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { SHOWS_FREE } from '../content/levels'
import { TILE_SETS, type SetId } from '../content/tiles'
import { freeTiles } from '../engine/board'
import type { Round } from '../engine/round'

interface TileBoardProps {
  round: Round
  set: SetId
  /** Standing up: chosen, or shown by a hint. */
  raised: readonly number[]
  /** Out of sight, over the 3D picture: only for the keyboard and screen readers. */
  hidden: boolean
  onTap(tile: number): void
  onFocus(tile: number | null): void
}

/** Left and right read the free tiles like a book, so every one can be reached. Up and down jump to the next row. */
const READS: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1 }
const JUMPS: Readonly<Record<string, number>> = { ArrowUp: -1, ArrowDown: 1 }

/** The tiles in plain HTML: the whole board without WebGL, and the accessible one with it. The keyboard visits the free ones. */
export function TileBoard({ round, set, raised, hidden, onTap, onFocus }: TileBoardProps) {
  const { board, there, kinds, wish, level } = round
  const { places } = board
  const root = useRef<HTMLDivElement>(null)
  /** The tile that the Tab key reaches, or the free one nearest to where it was. */
  const [at, setAt] = useState(0)
  const inside = useRef(false)
  const free = freeTiles(board, there)
  const gap = (a: number, b: number) => Math.abs(places[a].x - places[b].x) + Math.abs(places[a].z - places[b].z)
  const here = free.includes(at) ? at : free.reduce<number | null>((best, tile) => (best === null || gap(tile, at) < gap(best, at) ? tile : best), null)
  const focus = (tile: number | null) => root.current?.querySelector<HTMLElement>(`[data-tile="${tile}"]`)?.focus()

  // The tile under the keyboard may have gone: carry on from the nearest one.
  useEffect(() => {
    if (inside.current && document.activeElement === document.body) focus(here)
  })

  const step = (event: KeyboardEvent) => {
    const [read, jump] = [READS[event.key], JUMPS[event.key]]
    if ((!read && !jump) || here === null) return
    event.preventDefault()
    if (read) {
      const book = [...free].sort((a, b) => places[a].z - places[b].z || places[a].x - places[b].x)
      const next = book.at(Math.max(0, book.indexOf(here) + read))
      if (next !== undefined) focus(next)
      return
    }
    let best: { tile: number; far: number } | null = null
    for (const tile of free) {
      const along = (places[tile].z - places[here].z) * jump
      const far = along + Math.abs(places[tile].x - places[here].x) * 2.5
      if (along > 0 && (!best || far < best.far)) best = { tile, far }
    }
    if (best) focus(best.tile)
  }

  const [wide, deep] = [Math.max(...places.map((p) => Math.abs(p.x))) + 1, Math.max(...places.map((p) => Math.abs(p.z))) + 1]
  const { back, pictures } = TILE_SETS[set]
  const nameAt = (tile: number) => {
    const { x, z } = places[tile]
    return `row ${Math.floor((z + deep) / 2) + 1}, ${x === 0 ? 'middle' : `${Math.ceil(Math.abs(x) / 2)} ${x < 0 ? 'left' : 'right'}`}`
  }
  return (
    <div
      ref={root} className={hidden ? 'visually-hidden' : 'mg-flat'} role="group" aria-label="Tiles you can take" onKeyDown={step}
      style={{ '--wide': wide, '--deep': deep, '--back': back } as CSSProperties}
      onBlur={(e) => {
        // A tile that is taken takes the keyboard's place with it; that is not leaving.
        if (!e.target.isConnected || root.current?.contains(e.relatedTarget)) return
        inside.current = false
        onFocus(null)
      }}
    >
      {places.map(({ x, z, layer }, tile) => {
        const isFree = free.includes(tile)
        if (!there[tile] || (hidden && !isFree)) return null
        const { emoji, name } = pictures[kinds[tile]]
        return (
          <button
            key={tile} type="button" data-tile={tile} tabIndex={tile === here ? 0 : -1} aria-hidden={!isFree || undefined} aria-pressed={raised.includes(tile)}
            aria-label={`${name}, ${nameAt(tile)}${tile === wish ? ', with the butterfly' : ''}`} data-dim={(!isFree && SHOWS_FREE[level]) || undefined}
            style={{ '--x': x, '--z': z, '--layer': layer } as CSSProperties}
            onFocus={() => {
              inside.current = true
              setAt(tile)
              onFocus(tile)
            }}
            onClick={() => onTap(tile)}
          >
            <span aria-hidden="true">{emoji}</span>
            {tile === wish && <i aria-hidden="true">🦋</i>}
          </button>
        )
      })}
    </div>
  )
}
