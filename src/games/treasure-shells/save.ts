import { z, type ZodType } from 'zod'
import { createGameSaveRepo } from '../../platform/storage/gameSaveRepo'
import { LEVEL_IDS, type LevelId } from './engine/levels'
import { pointsOf, recordOf, replay, starsOf, type Round, type RoundRecord } from './engine/round'

export const GAME_ID = 'treasure-shells'
const SAVE_VERSION = 1

export interface LevelStats {
  finished: number
  /** The most points in one round. */
  best: number
}

export interface TreasureSave {
  level: LevelId
  stats: Record<LevelId, LevelStats>
  /** The round being played. A finished one is never kept. */
  round: RoundRecord | null
}

const count = z.number().int().nonnegative()
/** More than anybody plays; it only keeps a damaged save from being endless. */
const MOST_PICKS = 5000

const roundSchema: ZodType<RoundRecord> = z
  .object({ level: z.enum(LEVEL_IDS), seed: count, picks: z.array(count).max(MOST_PICKS), peeked: z.boolean() })
  .refine((record) => replay(record)?.done === false)

const statsSchema: ZodType<LevelStats> = z.object({ finished: count, best: count })

const saveSchema: ZodType<TreasureSave> = z.object({
  level: z.enum(LEVEL_IDS),
  stats: z.object({ easy: statsSchema, medium: statsSchema, hard: statsSchema, expert: statsSchema }),
  // A damaged round is dropped; the points stay.
  round: roundSchema.nullable().catch(null),
})

const repo = createGameSaveRepo(GAME_ID, saveSchema, SAVE_VERSION)
const none = (): LevelStats => ({ finished: 0, best: 0 })

export const emptySave = (): TreasureSave => ({ level: 'easy', stats: { easy: none(), medium: none(), hard: none(), expert: none() }, round: null })
export const loadSave = (profileId: string): TreasureSave => repo.load(profileId) ?? emptySave()
export const storeSave = (profileId: string, save: TreasureSave): boolean => repo.save(profileId, save)

/** The save after a turn. The level follows the round. A finished one is counted, and gone. */
export function withRound(save: TreasureSave, round: Round): TreasureSave {
  const { level } = round
  if (!round.done) return { ...save, level, round: recordOf(round) }
  const old = save.stats[level]
  const stats = { finished: old.finished + 1, best: Math.max(old.best, pointsOf(round)) }
  return { ...save, level, round: null, stats: { ...save.stats, [level]: stats } }
}

const PAY: Readonly<Record<LevelId, number>> = { easy: 5, medium: 10, hard: 20, expert: 30 }
/** Hub stars, paid once when a round ends. */
export const payFor = (round: Round): number => starsOf(round) * PAY[round.level]

export const totalFinished = (save: TreasureSave): number => LEVEL_IDS.reduce((sum, id) => sum + save.stats[id].finished, 0)
