import { z, type ZodType } from 'zod'
import { createGameSaveRepo } from '../../platform/storage/gameSaveRepo'
import { LEVEL_IDS, PUZZLES, type LevelId } from './content/puzzles'
import { recordOf, replay, starsOf, type Round, type RoundRecord } from './engine/round'

export const GAME_ID = 'parking-muddle'
const SAVE_VERSION = 1

export interface ParkingSave {
  level: LevelId
  /** For every puzzle the most stars so far; 0 or missing is not solved yet. */
  stars: Record<LevelId, readonly number[]>
  /** The round being played. A finished one is never kept. */
  round: RoundRecord | null
}

const count = z.number().int().nonnegative()
/** More than anybody plays; it only keeps a damaged save from being endless. */
const MOST_MOVES = 5000

const roundSchema: ZodType<RoundRecord> = z
  .object({
    level: z.enum(LEVEL_IDS),
    puzzle: count,
    moves: z.array(z.object({ car: count, by: z.number().int() })).max(MOST_MOVES),
    hinted: z.boolean(),
  })
  .refine((record) => replay(record)?.out === false)

const starsSchema = z.array(count.max(3)).max(1000)

const saveSchema: ZodType<ParkingSave> = z.object({
  level: z.enum(LEVEL_IDS),
  stars: z.object({ easy: starsSchema, medium: starsSchema, hard: starsSchema, expert: starsSchema }),
  // A damaged round is dropped; the stars stay.
  round: roundSchema.nullable().catch(null),
})

const repo = createGameSaveRepo(GAME_ID, saveSchema, SAVE_VERSION)

export const emptySave = (): ParkingSave => ({ level: 'easy', stars: { easy: [], medium: [], hard: [], expert: [] }, round: null })
export const loadSave = (profileId: string): ParkingSave => repo.load(profileId) ?? emptySave()
export const storeSave = (profileId: string, save: ParkingSave): boolean => repo.save(profileId, save)

export const starsAt = (save: ParkingSave, level: LevelId): number => save.stars[level].reduce((sum, n) => sum + n, 0)
export const solvedAt = (save: ParkingSave, level: LevelId): number => save.stars[level].filter((n) => n > 0).length

/** The first puzzle not solved yet, looking from `from` on and then from the start; `from` itself when all are. */
export function nextPuzzle(save: ParkingSave, level: LevelId, from = 0): number {
  const total = PUZZLES[level].length
  for (let i = 0; i < total; i++) if (!save.stars[level][(from + i) % total]) return (from + i) % total
  return from % total
}

/** The save after a move. The level follows the round. A solved one is counted, and gone. */
export function withRound(save: ParkingSave, round: Round): ParkingSave {
  const { level, puzzle } = round
  if (!round.out) return { ...save, level, round: recordOf(round) }
  const old = save.stars[level]
  const stars = Array.from({ length: Math.max(old.length, puzzle + 1) }, (_, i) => (i === puzzle ? Math.max(old[i] ?? 0, starsOf(round)) : (old[i] ?? 0)))
  return { ...save, level, round: null, stars: { ...save.stars, [level]: stars } }
}

const PAY: Readonly<Record<LevelId, number>> = { easy: 5, medium: 10, hard: 20, expert: 30 }

/** Hub stars for a solved round: only what is better than before. */
export const payFor = (before: ParkingSave, round: Round): number =>
  Math.max(0, starsOf(round) - (before.stars[round.level][round.puzzle] ?? 0)) * PAY[round.level]
