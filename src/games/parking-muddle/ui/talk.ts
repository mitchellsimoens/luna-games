import { carName } from '../content/looks'
import { reach, type Lot, type Move } from '../engine/lot'
import type { Round } from '../engine/round'

const squares = (n: number) => `${n} ${n === 1 ? 'square' : 'squares'}`

export function wayOf(lot: Lot, { car, by }: Move): string {
  return lot[car].across ? (by > 0 ? 'right' : 'left') : by > 0 ? 'down' : 'up'
}

/** "can go 2 squares left", for screen readers. */
export function freedom(lot: Lot, car: number): string {
  const { back, forward } = reach(lot, car)
  const ways = [
    back > 0 && `${squares(back)} ${wayOf(lot, { car, by: -1 })}`,
    forward > 0 && `${squares(forward)} ${wayOf(lot, { car, by: 1 })}`,
  ].filter(Boolean)
  return ways.length > 0 ? `can go ${ways.join(' or ')}` : 'is stuck'
}

export type Note = 'bump' | 'undone' | 'restarted' | null

export function news(round: Round, hint: Move | null, picked: number | null, note: Note): string {
  const { lot, out, moves } = round
  if (out) return 'Beep beep! The cat is out!'
  if (hint) return `Try the ${carName(lot, hint.car)}: ${squares(Math.abs(hint.by))} ${wayOf(lot, hint)}.`
  if (note === 'bump') return 'Bump! Something is in the way.'
  if (note === 'undone') return 'One move back.'
  if (note === 'restarted') return 'Everybody is back in place.'
  if (picked !== null) return `The ${carName(lot, picked)} ${freedom(lot, picked)}.`
  return moves.length === 0 ? 'Help the cat drive out!' : `${moves.length} ${moves.length === 1 ? 'move' : 'moves'}.`
}
