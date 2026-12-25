import { z, type ZodType } from 'zod'
import { createGameSaveRepo } from '../../platform/storage/gameSaveRepo'
import { DECK_IDS, type DeckId } from './content/decks'
import { LEVEL_IDS, type LevelId } from './engine/levels'
import { isDone, pointsOf, recordOf, replay, starsOf, type Round, type RoundRecord } from './engine/round'

export const GAME_ID = 'paw-solitaire'
const SAVE_VERSION = 1

export interface LevelStats {
  won: number
  /** The most points in one won round. */
  best: number
}

export interface SolitaireSave {
  level: LevelId
  deck: DeckId
  stats: Record<LevelId, LevelStats>
  /** The round being played. A won one is never kept. */
  round: RoundRecord | null
}

const count = z.number().int().nonnegative()
/** More than anybody plays; it only keeps a damaged save from being endless. */
const MOST_MOVES = 5000

const roundSchema: ZodType<RoundRecord> = z
  .object({ level: z.enum(LEVEL_IDS), deal: count, moves: z.array(z.tuple([count, count, count])).max(MOST_MOVES), undone: count, hints: count })
  .refine((record) => {
    const round = replay(record)
    return round !== null && !isDone(round)
  })

const statsSchema: ZodType<LevelStats> = z.object({ won: count, best: count })

const saveSchema: ZodType<SolitaireSave> = z.object({
  level: z.enum(LEVEL_IDS),
  deck: z.enum(DECK_IDS).catch('paws'),
  stats: z.object({ easy: statsSchema, medium: statsSchema, hard: statsSchema, expert: statsSchema }),
  // A damaged round is dropped; the points stay.
  round: roundSchema.nullable().catch(null),
})

const repo = createGameSaveRepo(GAME_ID, saveSchema, SAVE_VERSION)
const none = (): LevelStats => ({ won: 0, best: 0 })

export const emptySave = (): SolitaireSave => ({
  level: 'easy', deck: 'paws', stats: { easy: none(), medium: none(), hard: none(), expert: none() }, round: null,
})
export const loadSave = (profileId: string): SolitaireSave => repo.load(profileId) ?? emptySave()
export const storeSave = (profileId: string, save: SolitaireSave): boolean => repo.save(profileId, save)

/** The save after a move. The level follows the round. A won one is counted, and gone. */
export function withRound(save: SolitaireSave, round: Round): SolitaireSave {
  const { level } = round
  if (!isDone(round)) return { ...save, level, round: recordOf(round) }
  const old = save.stats[level]
  const stats = { won: old.won + 1, best: Math.max(old.best, pointsOf(round)) }
  return { ...save, level, round: null, stats: { ...save.stats, [level]: stats } }
}

const PAY: Readonly<Record<LevelId, number>> = { easy: 10, medium: 15, hard: 25, expert: 40 }
/** Hub stars, paid once when a round is won. */
export const payFor = (round: Round): number => starsOf(round) * PAY[round.level]

export const totalWon = (save: SolitaireSave): number => LEVEL_IDS.reduce((sum, id) => sum + save.stats[id].won, 0)
