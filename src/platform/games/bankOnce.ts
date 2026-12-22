import { z } from 'zod'
import { createGameSaveRepo } from '../storage/gameSaveRepo'

const receiptsSchema = z.array(z.string().max(120)).max(1000)

/**
 * True the first time this player earns `receipt` in this game, false ever after.
 * The receipt is stored before the caller adds any score, so a crash in between can
 * lose a bonus but never pay it twice. Kept apart from the game's own save, so
 * restoring or importing an old save cannot earn the same bonus again.
 */
export function bankOnce(gameId: string, profileId: string, receipt: string): boolean {
  const repo = createGameSaveRepo(`${gameId}-receipts`, receiptsSchema, 1)
  const receipts = repo.load(profileId) ?? []
  if (receipts.includes(receipt)) return false
  repo.save(profileId, [...receipts, receipt])
  return true
}
