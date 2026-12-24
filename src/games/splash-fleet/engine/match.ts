import { chooseThrow, type Throw } from './ai'
import { allFound, bigSplashCells, canPlace, emptyBoard, randomFleet, shoot, viewOf, type Board, type Hit } from './board'
import { createRng } from '../../../platform/play/rng'
import type { PieceId, Placement } from './shapes'

export const LEVEL_IDS = ['easy', 'medium', 'hard', 'expert'] as const
export type LevelId = (typeof LEVEL_IDS)[number]
export type Side = 'me' | 'them'

export const LEVELS: Readonly<Record<LevelId, { size: number; fleet: readonly PieceId[] }>> = {
  easy: { size: 6, fleet: ['two', 'three', 'bend'] },
  medium: { size: 8, fleet: ['two', 'three', 'bend', 'four'] },
  hard: { size: 9, fleet: ['two', 'three', 'bend', 'four', 'block'] },
  expert: { size: 10, fleet: ['two', 'three', 'bend', 'four', 'block', 'five'] },
}

type PerSide<T> = Readonly<Record<Side, T>>

export interface Match {
  level: LevelId
  seed: number
  status: 'placing' | 'playing' | 'won' | 'lost'
  /** Who throws next. */
  turn: Side
  /** Each side's own hidden fleet, with what the other side has found out about it. */
  boards: PerSide<Board>
  /** Big Splashes each side can use. */
  gifts: PerSide<number>
  throws: PerSide<number>
}

export const other = (side: Side): Side => (side === 'me' ? 'them' : 'me')

export function newMatch(level: LevelId, seed: number): Match {
  const { size, fleet } = LEVELS[level]
  const rng = createRng(seed)
  return {
    level,
    seed,
    status: 'placing',
    turn: 'me',
    boards: { me: emptyBoard(size, randomFleet(size, fleet, rng)), them: emptyBoard(size, randomFleet(size, fleet, rng)) },
    gifts: { me: 0, them: 0 },
    throws: { me: 0, them: 0 },
  }
}

/** The match with your friends somewhere else. Only before the first throw. */
export function withFleet(match: Match, pieces: readonly Placement[]): Match {
  if (match.status !== 'placing') return match
  return { ...match, boards: { ...match.boards, me: { ...match.boards.me, pieces } } }
}

export const begin = (match: Match): Match => (match.status === 'placing' ? { ...match, status: 'playing' } : match)

/** The unknown squares a throw would land on. */
export function targetsOf(board: Pick<Board, 'size' | 'marks'>, { cell, big }: Throw): number[] {
  if (!Number.isInteger(cell) || cell < 0 || cell >= board.marks.length) return []
  return (big ? bigSplashCells(cell, board.size) : [cell]).filter((c) => board.marks[c] === 'unknown')
}

/** The side whose turn it is throws. Null when the rules do not allow it. */
export function takeThrow(match: Match, shot: Throw): { match: Match; hits: Hit[] } | null {
  const side = match.turn
  const target = other(side)
  if (match.status !== 'playing' || (shot.big && match.gifts[side] < 1)) return null
  let board = match.boards[target]
  const hits: Hit[] = []
  for (const cell of targetsOf(board, shot)) {
    // A piece found by the same splash may have cleared this square already.
    const result = shoot(board, cell)
    if (!result) continue
    const { board: next, ...hit } = result
    board = next
    hits.push(hit)
  }
  if (hits.length === 0) return null
  const found = hits.filter((h) => h.kind === 'found').length
  const over = allFound(board)
  return {
    hits,
    match: {
      ...match,
      status: over ? (side === 'me' ? 'won' : 'lost') : 'playing',
      turn: target,
      boards: { ...match.boards, [target]: board },
      gifts: { ...match.gifts, [side]: match.gifts[side] - (shot.big ? 1 : 0), [target]: match.gifts[target] + found },
      throws: { ...match.throws, [side]: match.throws[side] + 1 },
    },
  }
}

/** What the opponent throws now. The same match always gives the same answer, so a reload changes nothing. */
export function opponentThrow(match: Match): Throw {
  const rng = createRng((match.seed ^ Math.imul(match.throws.them + 1, 0x9e3779b1)) >>> 0)
  return chooseThrow(viewOf(match.boards.me), match.level, match.gifts.them, rng)
}

/** True when a fleet has exactly the level's pieces, all in legal places. */
export function isLegalFleet(level: LevelId, pieces: readonly Placement[]): boolean {
  const { size, fleet } = LEVELS[level]
  return (
    pieces.length === fleet.length &&
    fleet.every((id) => pieces.some((p) => p.id === id)) &&
    pieces.every((p) => canPlace(size, pieces.filter((o) => o !== p), p))
  )
}
