import type { AnimalId } from '../../games/hide-seek/game/animals'
import {
  PROFILES_KEY,
  gameSaveKeyPrefix,
  listKeys,
  readVersioned,
  removeKey,
  writeVersioned,
} from './kv'
import { PROFILES_VERSION, profileListSchema, type ThemeId } from './schemas'

export type { ThemeId }

export interface Profile {
  id: string
  name: string
  avatar: AnimalId
  theme: ThemeId
  createdAt: number
  totalScore: number
}

export interface ProfileRepo {
  list(): Profile[]
  get(id: string): Profile | null
  create(input: { name: string; avatar: AnimalId; theme: ThemeId }): Profile
  /** Throws if no profile has this id (a programming error, not a storage error). */
  update(id: string, patch: Partial<Omit<Profile, 'id' | 'createdAt'>>): Profile
  remove(id: string): void
}

export function createProfileRepo(): ProfileRepo {
  const list = (): Profile[] =>
    readVersioned(PROFILES_KEY, profileListSchema, PROFILES_VERSION) ?? []

  // Write failures are surfaced via storageStatus; data stays in memory.
  const persist = (profiles: Profile[]): void => {
    writeVersioned(PROFILES_KEY, PROFILES_VERSION, profiles)
  }

  return {
    list,
    get: (id) => list().find((p) => p.id === id) ?? null,
    create(input) {
      const profile: Profile = {
        id: crypto.randomUUID(),
        name: input.name,
        avatar: input.avatar,
        theme: input.theme,
        createdAt: Date.now(),
        totalScore: 0,
      }
      persist([...list(), profile])
      return profile
    },
    update(id, patch) {
      const current = list()
      const existing = current.find((p) => p.id === id)
      if (!existing) throw new Error(`Profile not found: ${id}`)
      const updated: Profile = { ...existing, ...patch }
      persist(current.map((p) => (p.id === id ? updated : p)))
      return updated
    },
    remove(id) {
      persist(list().filter((p) => p.id !== id))
      const suffix = `.${id}`
      listKeys()
        .filter((k) => k.startsWith(gameSaveKeyPrefix) && k.endsWith(suffix))
        .forEach(removeKey)
    },
  }
}
