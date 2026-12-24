import { z, type ZodType } from 'zod'
import { createGameSaveRepo } from '../../platform/storage/gameSaveRepo'
import { COLUMNS, LEVEL_IDS, recordOf, replay, ROWS, type LevelId, type Match, type MatchRecord, type Side } from './engine/match'

export const GAME_ID = 'cat-stack'
const SAVE_VERSION = 1

export interface LevelStats {
  played: number
  won: number
}

export interface CatSave {
  level: LevelId
  stats: Record<LevelId, LevelStats>
  /** The match being played. A finished one is never kept. */
  match: MatchRecord | null
}

const count = z.number().int().nonnegative()

const matchSchema: ZodType<MatchRecord> = z
  .object({
    level: z.enum(LEVEL_IDS),
    seed: count,
    first: z.enum(['me', 'them']),
    columns: z.array(count.max(COLUMNS - 1)).max(COLUMNS * ROWS),
  })
  .refine((record) => replay(record)?.status === 'playing')

const statsSchema: ZodType<LevelStats> = z.object({ played: count, won: count })

const saveSchema: ZodType<CatSave> = z.object({
  level: z.enum(LEVEL_IDS),
  stats: z.object({ easy: statsSchema, medium: statsSchema, hard: statsSchema, expert: statsSchema }),
  // A damaged match is dropped; the wins stay.
  match: matchSchema.nullable().catch(null),
})

const repo = createGameSaveRepo(GAME_ID, saveSchema, SAVE_VERSION)
const none = (): LevelStats => ({ played: 0, won: 0 })

export const emptySave = (): CatSave => ({
  level: 'easy',
  stats: { easy: none(), medium: none(), hard: none(), expert: none() },
  match: null,
})

export const loadSave = (profileId: string): CatSave => repo.load(profileId) ?? emptySave()
export const storeSave = (profileId: string, save: CatSave): boolean => repo.save(profileId, save)

/** The player begins the first match at a level, then they take turns. */
export const whoBegins = (save: CatSave): Side => (save.stats[save.level].played % 2 === 0 ? 'me' : 'them')

/** The save after a turn. A finished match is counted, and gone. The level follows it, so "Play again" keeps the opponent. */
export function withMatch(save: CatSave, match: Match): CatSave {
  if (match.status === 'playing') return { ...save, level: match.level, match: recordOf(match) }
  const old = save.stats[match.level]
  const stats = { played: old.played + 1, won: old.won + (match.status === 'won' ? 1 : 0) }
  return { ...save, level: match.level, match: null, stats: { ...save.stats, [match.level]: stats } }
}

const WIN_STARS: Readonly<Record<LevelId, number>> = { easy: 25, medium: 50, hard: 100, expert: 150 }
const FINISH_STARS = 10

/** Paid once, when a match ends. */
export const starsFor = (match: Match): number => (match.status === 'won' ? WIN_STARS[match.level] : FINISH_STARS)

export const totalWins = (save: CatSave): number => LEVEL_IDS.reduce((sum, id) => sum + save.stats[id].won, 0)
