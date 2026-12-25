import { createRng, pick } from '../../../platform/play/rng'
import { boardFor, freeTiles, isFree, without, type Board, type There } from './board'
import { deal } from './deal'
import type { LevelId } from './levels'

/** Two tiles that go together, or `SHUFFLE`. */
export type Move = readonly [number, number]
export const SHUFFLE: Move = [0, 0]
export const isShuffle = ([a, b]: Move): boolean => a === b

/** A round as it is saved: the seed, and what was done with it. */
export interface RoundRecord {
  level: LevelId
  seed: number
  moves: readonly Move[]
  undone: number
  hints: number
  /** How many moves were made when the last hint was paid. The same hint again is free. */
  paid: number | null
}

export interface Round extends RoundRecord {
  board: Board
  /** The picture on every tile. */
  kinds: readonly number[]
  there: There
  /** The tile the butterfly sits on. Its picture brings extra points now. */
  wish: number | null
  /** Pairs in a row that the butterfly wished for. */
  chain: number
  /** Made with pairs, before anything is taken off. */
  earned: number
  shuffles: number
}

const POINTS = { pair: 10, wish: 10, most: 40, undo: 5, hint: 20, shuffle: 30 }
export const COST = POINTS
/** Every picture is there four times, so there is something to choose. */
const SAME = 4

const rngAt = (seed: number, moves: number) => createRng(Math.imul(seed + 1, 0x9e3779b1) ^ Math.imul(moves + 1, 0x85ebca6b))

/** All pairs that can be taken now. */
export function pairsOf({ board, there, kinds }: Pick<Round, 'board' | 'there' | 'kinds'>): Move[] {
  const free = freeTiles(board, there)
  return free.flatMap((a, i) => free.slice(i + 1).flatMap((b): Move[] => (kinds[a] === kinds[b] ? [[a, b]] : [])))
}

/** The butterfly flies to a tile that has a partner now. */
function withWish(round: Round): Round {
  const pairs = pairsOf(round)
  if (pairs.length === 0) return { ...round, wish: null }
  const rng = rngAt(round.seed, round.moves.length)
  return { ...round, wish: pick(rng, pick(rng, pairs)) }
}

export function newRound(level: LevelId, seed: number): Round {
  const board = boardFor(level, seed)
  const there = board.places.map(() => true)
  const pairs = Array.from({ length: there.length / 2 }, (_, i) => Math.floor(i / (SAME / 2)))
  const kinds = deal(board, there, pairs, createRng(seed))
  if (!kinds) throw new Error(`${board.name} cannot be cleared`)
  return withWish({ level, seed, moves: [], undone: 0, hints: 0, paid: null, board, kinds, there, wish: null, chain: 0, earned: 0, shuffles: 0 })
}

export const isDone = (round: Round): boolean => !round.there.includes(true)
export const matches = ({ board, there, kinds }: Round, a: number, b: number): boolean =>
  a !== b && kinds[a] === kinds[b] && isFree(board, there, a) && isFree(board, there, b)

/** New pictures for the tiles that are left, so that they can be cleared. Null when no pictures would help. */
function shuffle(round: Round): Round | null {
  const { board, there, seed, moves } = round
  const pairs: number[] = []
  const odd = new Set<number>()
  round.kinds.forEach((kind, i) => {
    if (!there[i]) return
    if (odd.delete(kind)) pairs.push(kind)
    else odd.add(kind)
  })
  const kinds = pairs.length > 0 && deal(board, there, pairs, rngAt(seed, moves.length + 100_000))
  return kinds ? { ...round, kinds: round.kinds.map((old, i) => (there[i] ? kinds[i] : old)), chain: 0, shuffles: round.shuffles + 1 } : null
}

export function play(round: Round, move: Move): Round | null {
  const moves = [...round.moves, move]
  if (isShuffle(move)) {
    const next = shuffle(round)
    return next && withWish({ ...next, moves })
  }
  const [a, b] = move
  if (!matches(round, a, b)) return null
  const wished = round.wish !== null && round.kinds[a] === round.kinds[round.wish]
  const chain = wished ? round.chain + 1 : 0
  const extra = Math.min(POINTS.most, chain * POINTS.wish)
  return withWish({ ...round, moves, there: without(round.there, a, b), chain, earned: round.earned + POINTS.pair + extra })
}

export function replay({ level, seed, moves, undone, hints, paid }: RoundRecord): Round | null {
  let round: Round | null = { ...newRound(level, seed), undone, hints, paid }
  for (const move of moves) round = round && play(round, move)
  return round
}
export const recordOf = ({ level, seed, moves, undone, hints, paid }: Round): RoundRecord => ({ level, seed, moves, undone, hints, paid })

export function undo(round: Round): Round | null {
  if (round.moves.length === 0 || isDone(round)) return null
  const moves = round.moves.slice(0, -1)
  // Further back than the hint the tiles may go another way, so it is not the same hint any more.
  const paid = round.paid !== null && round.paid > moves.length ? null : round.paid
  return replay({ ...recordOf(round), moves, undone: round.undone + 1, paid })
}

/** Pays for a hint, unless it was paid for already. */
export const payHint = (round: Round): Round =>
  round.paid === round.moves.length ? round : { ...round, hints: round.hints + 1, paid: round.moves.length }

export const pointsOf = ({ earned, undone, hints, shuffles }: Round): number =>
  Math.max(0, earned - undone * POINTS.undo - hints * POINTS.hint - shuffles * POINTS.shuffle)

/** Three without help, two with a little. */
export function starsOf({ hints, shuffles }: Round): number {
  const help = hints + shuffles
  return help === 0 ? 3 : help <= 3 ? 2 : 1
}
