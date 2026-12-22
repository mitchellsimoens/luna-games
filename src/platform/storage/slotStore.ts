import { z, type ZodType } from 'zod'
import { createGameSaveRepo } from './gameSaveRepo'
import { gameSaveKey, removeKey, storageStatus, writeVersioned } from './kv'

/** Every write returns false when it did not reach storage. */
export interface SlotStore<T> {
  load(): T | null
  save(data: T): boolean
  clear(): void
  loadBackup(): T | null
  saveBackup(data: T): boolean
  clearBackup(): void
  loadAside(): unknown
  /** Keeps a save the game is not using now; null clears it. A write that fails leaves what was there. */
  setAside(data: unknown): boolean
  /** A second place, just like the first. */
  loadSpare(): unknown
  setSpare(data: unknown): boolean
  /** Shows the "can't save" note until a write works again. */
  reportNotSaved(): void
}

function createPlace(gameId: string, profileId: string, version: number) {
  const repo = createGameSaveRepo(gameId, z.unknown(), version)
  const key = gameSaveKey(gameId, profileId)
  return {
    load: () => repo.load(profileId),
    set(data: unknown): boolean {
      if (data !== null) return writeVersioned(key, version, data, { keepInMemory: false }).ok
      removeKey(key)
      return true
    },
  }
}

/** One player's save for one game, a backup copy, and two places for set-aside saves. All go when the profile is deleted. */
export function createSlotStore<T>(gameId: string, profileId: string, schema: ZodType<T>, version: number): SlotStore<T> {
  const main = createGameSaveRepo(gameId, schema, version)
  const backup = createGameSaveRepo(`${gameId}-backup`, schema, version)
  const aside = createPlace(`${gameId}-unreadable`, profileId, version)
  const spare = createPlace(`${gameId}-spare`, profileId, version)
  return {
    load: () => main.load(profileId),
    save: (data) => main.save(profileId, data),
    clear: () => main.clear(profileId),
    loadBackup() {
      const data = backup.load(profileId)
      // Nothing was lost after all, so the "we started fresh" note would be wrong.
      if (data) storageStatus.acknowledgeRecoveredCorrupt()
      return data
    },
    saveBackup: (data) => backup.save(profileId, data),
    clearBackup: () => backup.clear(profileId),
    loadAside: aside.load,
    setAside: aside.set,
    loadSpare: spare.load,
    setSpare: spare.set,
    reportNotSaved: storageStatus.reportNotSaved,
  }
}
