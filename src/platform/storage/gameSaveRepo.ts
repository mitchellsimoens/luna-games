import type { ZodType } from 'zod'
import { gameSaveKey, readVersioned, removeKey, writeVersioned, type Migrations } from './kv'

export interface GameSaveRepo<T> {
  load(profileId: string): T | null
  save(profileId: string, data: T): void
  clear(profileId: string): void
}

export function createGameSaveRepo<T>(
  gameId: string,
  schema: ZodType<T>,
  version: number,
  migrations?: Migrations,
): GameSaveRepo<T> {
  return {
    load: (profileId) =>
      readVersioned(gameSaveKey(gameId, profileId), schema, version, migrations),
    save(profileId, data) {
      // Failure is reported through storageStatus; the save stays in memory.
      writeVersioned(gameSaveKey(gameId, profileId), version, data)
    },
    clear: (profileId) => removeKey(gameSaveKey(gameId, profileId)),
  }
}
