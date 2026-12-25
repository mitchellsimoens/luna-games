import { z, type ZodType } from 'zod'
import { createGameSaveRepo } from '../../platform/storage/gameSaveRepo'
import { SET_IDS, type SetId } from './content/tiles'
import { LEVEL_IDS, type LevelId } from './engine/levels'
import { isDone, pointsOf, recordOf, replay, starsOf, type Round, type RoundRecord } from './engine/round'

export const GAME_ID = 'mahjong-garden'
const SAVE_VERSION = 1

export interface LevelStats {
  cleared: number
  /** The most points in one cleared garden. */
  best: number
}

export interface MahjongSave {
  level: LevelId
  set: SetId
  stats: Record<LevelId, LevelStats>
  /** The round being played. A cleared one is never kept. */
  round: RoundRecord | null
}

const count = z.number().int().nonnegative()
/** More than there are pairs and shuffles; it only keeps a damaged save from being endless. */
const MOST_MOVES = 500

const roundSchema: ZodType<RoundRecord> = z
  .object({ level: z.enum(LEVEL_IDS), seed: count, moves: z.array(z.tuple([count, count])).max(MOST_MOVES), undone: count, hints: count, paid: count.nullable() })
  .refine((record) => {
    const round = replay(record)
    return round !== null && !isDone(round)
  })

const statsSchema: ZodType<LevelStats> = z.object({ cleared: count, best: count })

const saveSchema: ZodType<MahjongSave> = z.object({
  level: z.enum(LEVEL_IDS),
  set: z.enum(SET_IDS).catch('critters'),
  stats: z.object({ easy: statsSchema, medium: statsSchema, hard: statsSchema, expert: statsSchema }),
  // A damaged round is dropped; the points stay.
  round: roundSchema.nullable().catch(null),
})

const repo = createGameSaveRepo(GAME_ID, saveSchema, SAVE_VERSION)
const none = (): LevelStats => ({ cleared: 0, best: 0 })

export const emptySave = (): MahjongSave => ({
  level: 'easy', set: 'critters', stats: { easy: none(), medium: none(), hard: none(), expert: none() }, round: null,
})
export const loadSave = (profileId: string): MahjongSave => repo.load(profileId) ?? emptySave()
export const storeSave = (profileId: string, save: MahjongSave): boolean => repo.save(profileId, save)

/** The save after a move. The level follows the round. A cleared one is counted, and gone. */
export function withRound(save: MahjongSave, round: Round): MahjongSave {
  const { level } = round
  if (!isDone(round)) return { ...save, level, round: recordOf(round) }
  const old = save.stats[level]
  const stats = { cleared: old.cleared + 1, best: Math.max(old.best, pointsOf(round)) }
  return { ...save, level, round: null, stats: { ...save.stats, [level]: stats } }
}

const PAY: Readonly<Record<LevelId, number>> = { easy: 5, medium: 10, hard: 20, expert: 30 }
/** Hub stars, paid once when a garden is cleared. */
export const payFor = (round: Round): number => starsOf(round) * PAY[round.level]

export const totalCleared = (save: MahjongSave): number => LEVEL_IDS.reduce((sum, id) => sum + save.stats[id].cleared, 0)
