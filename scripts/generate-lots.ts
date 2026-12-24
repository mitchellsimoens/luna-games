/** Makes the puzzles of Parking Muddle: `npm run gen:lots`. The same seed always gives the same set. */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { drive, EXIT_ROW, readLot, SIZE, squaresOf, writeLot, type Car, type Lot } from '../src/games/parking-muddle/engine/lot'
import { distances } from '../src/games/parking-muddle/engine/solve'
import { createRng, type Rng } from '../src/platform/play/rng'

const PER_LEVEL = 30
/** Fewest and most moves, and how many cars. */
const LEVELS = {
  easy: { from: 3, to: 7, cars: [5, 8] },
  medium: { from: 8, to: 13, cars: [7, 11] },
  hard: { from: 14, to: 21, cars: [9, 12] },
  expert: { from: 22, to: 30, cars: [10, 13] },
} as const
const MOST_STATES = 25_000
const TRIES = 400_000
const CLIMB_FROM = 22

function randomLot(rng: Rng, cars: number, begin: Lot = [{ x: Math.floor(rng() * 3), y: EXIT_ROW, length: 2, across: true }]): Lot | null {
  const lot: Car[] = [...begin]
  const taken = new Set(lot.flatMap(squaresOf))
  for (let tries = 0; lot.length < cars && tries < 120; tries++) {
    const length = rng() < 0.7 ? 2 : 3
    const across = rng() < 0.45
    const along = Math.floor(rng() * (SIZE - length + 1))
    const beside = Math.floor(rng() * SIZE)
    // A second car across in the exit row could never get out of the way.
    if (across && beside === EXIT_ROW) continue
    const car: Car = across ? { x: along, y: beside, length, across } : { x: beside, y: along, length, across }
    const squares = squaresOf(car)
    if (squares.some((s) => taken.has(s))) continue
    squares.forEach((s) => taken.add(s))
    lot.push(car)
  }
  return lot.length === cars ? lot : null
}

/** Cars in reading order, so the same lot is always written the same way. */
const tidy = (lot: Lot): Lot => [lot[0], ...lot.slice(1).sort((a, b) => a.y * SIZE + a.x - (b.y * SIZE + b.x))]
/** Every car can be needed: one that can never move is only a wall. A few walls are fine. */
const canMove = (lot: Lot, car: number) => drive(lot, { car, by: 1 }) !== null || drive(lot, { car, by: -1 }) !== null

const mostOf = (states: { moves: number }[] | null): number => states?.at(-1)?.moves ?? 0

/** Hard lots are rare: swap one or two cars again and again, and keep what makes the way out longer. */
function climb(rng: Rng, start: Lot, goal: number): Lot {
  let best = start
  let most = mostOf(distances(start, MOST_STATES))
  for (let step = 0; step < 250 && most < goal; step++) {
    const drop = new Set([1 + Math.floor(rng() * (best.length - 1)), ...(rng() < 0.4 ? [1 + Math.floor(rng() * (best.length - 1))] : [])])
    const kept = best.filter((_, i) => !drop.has(i))
    const next = randomLot(rng, Math.min(13, kept.length + 1 + Math.floor(rng() * 2)), kept)
    const length = next ? mostOf(distances(next, MOST_STATES)) : 0
    if (next && length >= most) [best, most] = [next, length]
  }
  return best
}

function make(level: keyof typeof LEVELS): { lot: string; moves: number }[] {
  const { from, to, cars } = LEVELS[level]
  const rng = createRng(from * 7919)
  // Evenly spread over the level, easiest first.
  const wanted = Array.from({ length: PER_LEVEL }, (_, i) => from + Math.floor((i * (to - from + 1)) / PER_LEVEL))
  const found = new Map<number, string[]>()
  const need = (moves: number) => wanted.filter((w) => w === moves).length - (found.get(moves)?.length ?? 0)
  for (let i = 0; i < TRIES && wanted.some((w) => need(w) > 0); i++) {
    const random = randomLot(rng, cars[0] + Math.floor(rng() * (cars[1] - cars[0] + 1)))
    const hardest = Math.max(...wanted.filter((w) => need(w) > 0))
    const start = random && from >= CLIMB_FROM ? climb(rng, random, hardest) : random
    const states = start && distances(start, MOST_STATES)
    if (!start || !states || states.length === 0) continue
    const most = states[states.length - 1].moves
    if (most < from) continue
    // The most needed length these cars can give; one puzzle for every set of cars, so no two look alike.
    const moves = [...new Set(wanted)].filter((w) => w <= most && need(w) > 0).at(-1)
    if (moves === undefined) continue
    const fitting = states.filter((s) => s.moves === moves)
    const { places } = fitting[Math.floor(rng() * fitting.length)]
    const lot = tidy(start.map((c, k) => (c.across ? { ...c, x: places[k] } : { ...c, y: places[k] })))
    if (lot.filter((_, k) => canMove(lot, k)).length < 3) continue
    found.set(moves, [...(found.get(moves) ?? []), writeLot(lot)])
  }
  const missing = [...new Set(wanted)].filter((w) => need(w) > 0)
  if (missing.length > 0) throw new Error(`${level}: not enough puzzles of ${missing.join(', ')} moves`)
  return wanted.map((moves, i) => ({ lot: found.get(moves)![wanted.slice(0, i).filter((w) => w === moves).length], moves }))
}

const only = process.argv[2] as keyof typeof LEVELS | undefined
for (const level of only ? [only] : (Object.keys(LEVELS) as (keyof typeof LEVELS)[])) {
  const began = Date.now()
  const puzzles = make(level)
  if (puzzles.some((p) => !readLot(p.lot))) throw new Error('unreadable lot')
  writeFileSync(
    join(import.meta.dirname, `../src/games/parking-muddle/content/${level}.json`),
    `[\n${puzzles.map((p) => `  ${JSON.stringify([p.lot, p.moves])}`).join(',\n')}\n]\n`,
  )
  process.stdout.write(`${level}: ${puzzles.map((p) => p.moves).join(' ')} (${Math.round((Date.now() - began) / 1000)} s)\n`)
}
