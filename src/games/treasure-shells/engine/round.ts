import { createRng, pick as pickOne, type Rng } from '../../../platform/play/rng'
import { TREASURE_IDS, type TreasureId } from '../content/treasures'
import { LEVELS, type LevelId } from './levels'

/** All there is to know about a round: the rest follows from the seed and the squares that were picked. */
export interface RoundRecord {
  level: LevelId
  seed: number
  picks: readonly number[]
  peeked: boolean
}

/** Two shells changed places. */
export interface Swap {
  shells: readonly [number, number]
  /** Where they were before, in the same order. */
  from: readonly [number, number]
}

export interface Round extends RoundRecord {
  /** For every shell, what is in it. A shell keeps its number when the crab moves it. */
  treasure: readonly TreasureId[]
  /** For every shell, its square. */
  at: readonly number[]
  found: readonly boolean[]
  /** Opened at least once: the crab likes these. */
  seen: readonly boolean[]
  /** The first shell of a turn, while it waits for the second. */
  open: number | null
  /** The turn that just ended. */
  last: { shells: readonly [number, number]; pair: boolean } | null
  /** What the crab did after it. */
  swap: Swap | null
  turns: number
  /** Turns without a pair since the crab was here. */
  misses: number
  streak: number
  points: number
  done: boolean
}

const PAIR_POINTS = 10
const STREAK_POINTS = 5
const LONGEST_STREAK = 5
export const PEEK_COST = 20
/** The crab leaves the last few shells alone. */
const CRAB_LEAVES_AT = 4

function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const cards = [...items]
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[cards[i], cards[j]] = [cards[j], cards[i]]
  }
  return cards
}

export function newRound(level: LevelId, seed: number): Round {
  const { columns, rows } = LEVELS[level]
  const count = columns * rows
  const rng = createRng(seed)
  const kinds = shuffle(rng, TREASURE_IDS).slice(0, count / 2)
  const none = Array<boolean>(count).fill(false)
  return {
    level, seed, picks: [], peeked: false,
    treasure: shuffle(rng, [...kinds, ...kinds]), at: none.map((_, i) => i), found: none, seen: none,
    open: null, last: null, swap: null, turns: 0, misses: 0, streak: 0, points: 0, done: false,
  }
}

export const shellAt = (round: Round, square: number): number => round.at.indexOf(square)

const apart = (a: number, b: number, columns: number): number =>
  Math.max(Math.abs((a % columns) - (b % columns)), Math.abs(Math.floor(a / columns) - Math.floor(b / columns)))

/** Which two shells the crab swaps, or null when it stays away. Always the same for the same round. */
function crabSwap(round: Round): Swap | null {
  const { level, seed, turns, at, found, seen, treasure } = round
  const closed = at.map((_, shell) => shell).filter((shell) => !found[shell])
  if (closed.length <= CRAB_LEAVES_AT) return null
  const rng = createRng(seed + turns * 7919)
  const { columns, reach } = LEVELS[level]
  const pairs = closed
    .filter((a) => seen[a])
    .flatMap((a) => closed.filter((b) => treasure[a] !== treasure[b] && apart(at[a], at[b], columns) <= reach).map((b): [number, number] => [a, b]))
  if (pairs.length === 0) return null
  const shells = pickOne(rng, pairs)
  return { shells, from: [at[shells[0]], at[shells[1]]] }
}

/** The round after opening the shell on a square; null when that cannot be. */
export function openShell(round: Round, square: number): Round | null {
  const shell = shellAt(round, square)
  if (shell < 0 || round.done || round.found[shell] || round.open === shell) return null
  const picks = [...round.picks, square]
  const seen = round.seen.map((s, i) => s || i === shell)
  const first = round.open
  if (first === null) return { ...round, picks, seen, open: shell, last: null, swap: null }

  const pair = round.treasure[first] === round.treasure[shell]
  const turned = { ...round, picks, seen, open: null, turns: round.turns + 1, last: { shells: [first, shell] as const, pair }, swap: null }
  if (pair) {
    const found = round.found.map((f, i) => f || i === first || i === shell)
    const streak = round.streak + 1
    const points = round.points + PAIR_POINTS + STREAK_POINTS * (Math.min(streak, LONGEST_STREAK) - 1)
    return { ...turned, found, streak, points, done: found.every(Boolean) }
  }
  const missed = { ...turned, streak: 0, misses: round.misses + 1 }
  const swap = missed.misses >= LEVELS[round.level].patience ? crabSwap(missed) : null
  if (!swap) return missed
  const [a, b] = swap.shells
  return { ...missed, misses: 0, swap, at: missed.at.map((s, i) => (i === a ? swap.from[1] : i === b ? swap.from[0] : s)) }
}

/** Plays a record again from the start. Null when it could not have happened. */
export function replay({ level, seed, picks, peeked }: RoundRecord): Round | null {
  const end = picks.reduce<Round | null>((round, square) => round && openShell(round, square), newRound(level, seed))
  return end && { ...end, peeked }
}

export const recordOf = ({ level, seed, picks, peeked }: Round): RoundRecord => ({ level, seed, picks, peeked })

export const pointsOf = (round: Round): number => Math.max(0, round.points - (round.peeked ? PEEK_COST : 0))

/** The stars this round is still good for: 3, 2 or 1. */
export function starsOf({ level, turns, peeked }: Round): number {
  const [three, two] = LEVELS[level].turns
  if (turns > two) return 1
  return turns > three || peeked ? 2 : 3
}

/** Turns without a pair until the crab comes. */
export const crabIn = (round: Round): number => Math.max(1, LEVELS[round.level].patience - round.misses)

/** Whether the crab may still come at all. */
export const crabAbout = (round: Round): boolean => round.found.filter((f) => !f).length > CRAB_LEAVES_AT

/** Where every shell was before the crab came. */
export const beforeSwap = ({ at, swap }: Round): readonly number[] =>
  swap ? at.map((square, shell) => (shell === swap.shells[0] ? swap.from[0] : shell === swap.shells[1] ? swap.from[1] : square)) : at
