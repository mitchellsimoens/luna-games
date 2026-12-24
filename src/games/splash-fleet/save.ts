import { z, type ZodType } from 'zod'
import { createGameSaveRepo } from '../../platform/storage/gameSaveRepo'
import { WORLD_IDS, type WorldId } from './content/worlds'
import { allFound, isFound, MARKS, type Board } from './engine/board'
import { isLegalFleet, LEVEL_IDS, LEVELS, type LevelId, type Match, type Side } from './engine/match'
import { cellsOf, PIECE_IDS, type Placement } from './engine/shapes'

export const GAME_ID = 'splash-fleet'
const SAVE_VERSION = 1

export interface LevelStats {
  played: number
  won: number
  /** Fewest throws in a win; 0 before the first one. */
  bestThrows: number
}

export interface SplashSave {
  world: WorldId
  level: LevelId
  stats: Record<LevelId, LevelStats>
  match: Match | null
}

const count = z.number().int().nonnegative()
const sides = <T>(schema: ZodType<T>): ZodType<Record<Side, T>> => z.object({ me: schema, them: schema })

const placementSchema: ZodType<Placement> = z.object({
  id: z.enum(PIECE_IDS),
  x: count,
  y: count,
  turn: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
})

const boardSchema: ZodType<Board> = z.object({
  size: count,
  pieces: z.array(placementSchema),
  marks: z.array(z.enum(MARKS)),
})

/** Marks that agree with who hides where, and somebody left to find. */
function marksMakeSense(board: Board): boolean {
  const taken = new Set<number>()
  for (const p of board.pieces) {
    const cells = cellsOf(p, board.size) ?? []
    const known = cells.map((c) => board.marks[c])
    if (known.every((m) => m === 'hit') || (known.includes('found') && !isFound(board, p))) return false
    if (known.some((m) => m === 'splash' || m === 'clear')) return false
    cells.forEach((c) => taken.add(c))
  }
  return board.marks.every((m, c) => taken.has(c) || (m !== 'hit' && m !== 'found')) && !allFound(board)
}

const isPlayable = (m: Match): boolean =>
  [m.boards.me, m.boards.them].every(
    (b) => b.size === LEVELS[m.level].size && b.marks.length === b.size * b.size && isLegalFleet(m.level, b.pieces) && marksMakeSense(b),
  )

const matchSchema: ZodType<Match> = z
  .object({
    level: z.enum(LEVEL_IDS),
    seed: count,
    // A finished match is never stored.
    status: z.enum(['placing', 'playing']),
    turn: z.enum(['me', 'them']),
    boards: sides(boardSchema),
    gifts: sides(count),
    throws: sides(count),
  })
  .refine(isPlayable)

const statsSchema = z.object({ played: count, won: count, bestThrows: count })

export const splashSaveSchema: ZodType<SplashSave> = z.object({
  world: z.enum(WORLD_IDS),
  level: z.enum(LEVEL_IDS),
  stats: z.object({ easy: statsSchema, medium: statsSchema, hard: statsSchema, expert: statsSchema }),
  // A match that makes no sense is dropped; the wins are worth more than it.
  match: matchSchema.nullable().catch(null),
})

const repo = createGameSaveRepo(GAME_ID, splashSaveSchema, SAVE_VERSION)
const noStats = (): LevelStats => ({ played: 0, won: 0, bestThrows: 0 })

export const emptySave = (): SplashSave => ({
  world: 'lagoon',
  level: 'easy',
  stats: { easy: noStats(), medium: noStats(), hard: noStats(), expert: noStats() },
  match: null,
})

export const loadSave = (profileId: string): SplashSave => repo.load(profileId) ?? emptySave()
export const storeSave = (profileId: string, save: SplashSave): boolean => repo.save(profileId, save)

export const totalWins = (save: SplashSave): number => LEVEL_IDS.reduce((sum, id) => sum + save.stats[id].won, 0)

/** The save after a finished match: counted, and the match itself gone. "Play again" keeps the opponent. */
export function withResult(save: SplashSave, match: Match): SplashSave {
  const old = save.stats[match.level]
  const won = match.status === 'won'
  const best = old.bestThrows === 0 ? match.throws.me : Math.min(old.bestThrows, match.throws.me)
  return {
    ...save,
    level: match.level,
    match: null,
    stats: {
      ...save.stats,
      [match.level]: { played: old.played + 1, won: old.won + (won ? 1 : 0), bestThrows: won ? best : old.bestThrows },
    },
  }
}

const STARS_PER_FRIEND = 10
const WIN_STARS: Readonly<Record<LevelId, number>> = { easy: 25, medium: 50, hard: 100, expert: 150 }

/** Stars for a finished match. Finding friends counts even when you lose. */
export function starsFor(match: Match): number {
  const theirs = match.boards.them
  const found = theirs.pieces.filter((p) => isFound(theirs, p)).length
  return found * STARS_PER_FRIEND + (match.status === 'won' ? WIN_STARS[match.level] : 0)
}
