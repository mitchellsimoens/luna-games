import { z, type ZodType } from 'zod'
import { createGameSaveRepo } from '../../platform/storage/gameSaveRepo'
import { canGoOn, fullLines, HAND, LEVEL_IDS, LEVELS, type Game, type LevelId } from './engine/game'
import { FAMILIES, isShapeId } from './engine/shapes'

export const GAME_ID = 'block-party'
const SAVE_VERSION = 1

export interface LevelStats {
  played: number
  best: number
}

export interface BlockSave {
  level: LevelId
  stats: Record<LevelId, LevelStats>
  /** The best score when the round began: the one to beat. */
  record: number
  /** The round being played. A finished one is never kept. */
  game: Game | null
}

const count = z.number().int().nonnegative()

/** A round that could really have happened, with something left to do. */
function isPlayable(g: Game): boolean {
  const { size } = LEVELS[g.level]
  // Every check runs, also after an earlier one failed, so do not trust the names yet.
  if (g.cells.length !== size * size || !g.hand.every((id) => id === null || isShapeId(id))) return false
  const { rows, columns } = fullLines(g.cells, size)
  return rows.length + columns.length === 0 && canGoOn(g.cells, size, g.hand)
}

const gameSchema: ZodType<Game> = z
  .object({
    level: z.enum(LEVEL_IDS),
    seed: count,
    cells: z.array(count.max(FAMILIES.length)).max(100),
    hand: z.array(z.string().refine(isShapeId).nullable()).length(HAND),
    deals: count,
    score: count,
    lines: count,
    moves: count,
    streak: count,
    status: z.literal('playing'),
  })
  .refine(isPlayable)

const statsSchema: ZodType<LevelStats> = z.object({ played: count, best: count })

const saveSchema: ZodType<BlockSave> = z.object({
  level: z.enum(LEVEL_IDS),
  stats: z.object({ easy: statsSchema, medium: statsSchema, hard: statsSchema, expert: statsSchema }),
  record: count,
  // A damaged round is dropped; the best scores stay.
  game: gameSchema.nullable().catch(null),
})

const repo = createGameSaveRepo(GAME_ID, saveSchema, SAVE_VERSION)
const none = (): LevelStats => ({ played: 0, best: 0 })

export const emptySave = (): BlockSave => ({
  level: 'easy',
  stats: { easy: none(), medium: none(), hard: none(), expert: none() },
  record: 0,
  game: null,
})

export const loadSave = (profileId: string): BlockSave => repo.load(profileId) ?? emptySave()
export const storeSave = (profileId: string, save: BlockSave): boolean => repo.save(profileId, save)

/** The save with a new round begun. */
export const withNewGame = (save: BlockSave, game: Game): BlockSave => ({ ...save, game, record: save.stats[game.level].best })

/** The save after a move. The level follows the round, so "Play again" stays there. The best score counts at once, so leaving never loses it. */
export function withGame(save: BlockSave, game: Game): BlockSave {
  const old = save.stats[game.level]
  const over = game.status === 'over'
  return {
    ...save,
    level: game.level,
    game: over ? null : game,
    stats: { ...save.stats, [game.level]: { played: old.played + (over ? 1 : 0), best: Math.max(old.best, game.score) } },
  }
}

const POINTS_PER_STAR = 10
const MOST_STARS = 150

/** Paid once, when a round ends. */
export const starsFor = (game: Game): number => Math.min(MOST_STARS, Math.floor(game.score / POINTS_PER_STAR))

export const bestOf = (save: BlockSave): number => Math.max(...LEVEL_IDS.map((id) => save.stats[id].best))
