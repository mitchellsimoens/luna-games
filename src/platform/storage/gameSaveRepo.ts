import type { ZodType } from 'zod'
import { InvalidDataError } from './schemas'
import { gameSaveKey, readVersioned, removeKey, writeVersioned, type Migrations } from './kv'

export interface GameSaveRepo<T> {
  load(profileId: string): T | null
  /** False when the save did not reach storage and only lives in memory for now. */
  save(profileId: string, data: T): boolean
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
      const result = schema.safeParse(data)
      if (!result.success) throw new InvalidDataError('game save')
      // Failure is also reported through storageStatus; the save stays in memory.
      return writeVersioned(gameSaveKey(gameId, profileId), version, result.data).ok
    },
    clear: (profileId) => removeKey(gameSaveKey(gameId, profileId)),
  }
}
