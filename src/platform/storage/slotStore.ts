import type { ZodType } from 'zod'
import { createGameSaveRepo } from './gameSaveRepo'
import { storageStatus } from './kv'

export interface SlotStore<T> {
  load(): T | null
  save(data: T): void
  loadBackup(): T | null
  saveBackup(data: T): void
}

/** One player's save for one game, plus a backup copy. Both go when the profile is deleted. */
export function createSlotStore<T>(gameId: string, profileId: string, schema: ZodType<T>, version: number): SlotStore<T> {
  const main = createGameSaveRepo(gameId, schema, version)
  const backup = createGameSaveRepo(`${gameId}-backup`, schema, version)
  return {
    load: () => main.load(profileId),
    save: (data) => main.save(profileId, data),
    loadBackup() {
      const data = backup.load(profileId)
      // Nothing was lost after all, so the "we started fresh" note would be wrong.
      if (data) storageStatus.acknowledgeRecoveredCorrupt()
      return data
    },
    saveBackup: (data) => backup.save(profileId, data),
  }
}
