import type { Rng } from '../../../platform/play/rng'
import type { Level } from './levels'
import { keyOf, options } from './solve'
import { isWon, type Table } from './table'

/** Plays like a person: mostly the obvious move, sometimes another, never back to where it was. */
export function playThrough(start: Table, level: Level, rng: Rng, slips: number): { won: boolean; moves: number } {
  const seen = new Set<string>()
  let table = start
  let moves = 0
  while (!isWon(table)) {
    seen.add(keyOf(table))
    const fresh = options(table, level).filter((o) => !seen.has(keyOf(o.table)))
    if (fresh.length === 0) return { won: false, moves }
    const next = fresh[rng() < slips ? Math.floor(rng() * fresh.length) : 0]
    moves += next.moves.length
    table = next.table
  }
  return { won: true, moves }
}
