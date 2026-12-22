import { z } from 'zod'
import { createGameSaveRepo } from '../../platform/storage/gameSaveRepo'

export const GAME_ID = 'harbor-house'
export const SAVE_VERSION = 1

/** The little the hub card needs, so the hub does not have to load the whole game. */
const summarySchema = z.looseObject({
  goalsDone: z.array(z.string()),
  counters: z.record(z.string(), z.number()),
})

const saves = createGameSaveRepo(GAME_ID, summarySchema, SAVE_VERSION)

export function loadProgress(profileId: string): { goals: number; happy: number } | null {
  const save = saves.load(profileId)
  return save && { goals: save.goalsDone.length, happy: save.counters['visits.happy'] ?? 0 }
}
