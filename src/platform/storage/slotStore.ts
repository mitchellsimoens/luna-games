import { z, type ZodType } from 'zod'
import { createGameSaveRepo } from './gameSaveRepo'
import { storageStatus } from './kv'

/** Every write returns false when it did not reach storage and only lives in memory for now. */
export interface SlotStore<T> {
  load(): T | null
  save(data: T): boolean
  loadBackup(): T | null
  saveBackup(data: T): boolean
  loadAside(): unknown
  /** Keeps a save the game could not use. Only the newest one is kept. */
  setAside(data: unknown): boolean
}

/** One player's save for one game, plus a backup copy. Both go when the profile is deleted. */
export function createSlotStore<T>(gameId: string, profileId: string, schema: ZodType<T>, version: number): SlotStore<T> {
  const main = createGameSaveRepo(gameId, schema, version)
  const backup = createGameSaveRepo(`${gameId}-backup`, schema, version)
  const aside = createGameSaveRepo(`${gameId}-unreadable`, z.unknown(), version)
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
    loadAside: () => aside.load(profileId),
    setAside: (data) => aside.save(profileId, data),
  }
}
