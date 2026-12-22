import type { Pack } from '../content/schema'
import type { World } from '../core/types'
import { parseWorld, SaveError } from '../systems/sim'
import { createSetAside, retired, sameSave } from './setAside'

/**
 * Where saves live. The game supplies this; the engine does not know about storage.
 * Every write returns false when it did not reach storage.
 */
export interface SaveStore {
  load(): unknown
  save(world: World): boolean
  loadBackup(): unknown
  saveBackup(world: World): boolean
  clearBackup(): void
  /** The save that was set aside last, if any. */
  loadAside(): unknown
  /** Keeps a save this version cannot use, so it is never simply overwritten. A failed write changes nothing. */
  setAside(raw: unknown): boolean
  /** A second place like it, for when the first holds a game worth keeping. */
  loadSpare(): unknown
  setSpare(raw: unknown): boolean
}

export interface SaveSession {
  /**
   * The save to play, or null to start fresh. A set-aside save comes back when it was played longer:
   * an older copy of the site may have been unable to read it.
   */
  open(): {
    world: World | null
    fromBackup: boolean
    /** The main save could not be used, and no set-aside save came back instead. */
    unreadable: boolean
    /** That unusable save now has a place of its own. */
    kept: boolean
  }
  /**
   * Returns false, writing nothing, when another tab has saved since our last save. While storage is
   * too full to save safely it writes nothing over the old save, and returns true.
   */
  save(world: World): boolean
  /** Like `save`, for a game the player chose to begin or load: no set-aside save may replace it later. */
  replace(world: World): boolean
}

export function createSaveSession(pack: Pack, store: SaveStore): SaveSession {
  let last: World | null = null
  /** A main save this version cannot use. Until it has another place, nothing is written over it. */
  let unusable: unknown = null
  let backupChecked = false
  const usable = (raw: unknown): World | null => {
    if (raw === null || raw === undefined) return null
    try {
      return parseWorld(raw, pack)
    } catch (err) {
      if (err instanceof SaveError) return null
      throw err
    }
  }
  const others = createSetAside(store, usable)
  /** Whether the main save may be overwritten. Tries again each time until it may. */
  const mainIsFree = (): boolean => {
    if (unusable && (others.keepUnusable(unusable) || others.isFull())) unusable = null
    return !unusable
  }
  const backupIsFree = (current: World): boolean => (backupChecked ||= others.emptyBackup(current))
  const overtaken = (): boolean => {
    const stored = store.load()
    return !!last && !!stored && !sameSave(stored, last)
  }
  return {
    open() {
      const raw = store.load()
      const main = usable(raw)
      const saved = main ?? usable(store.loadBackup())
      const best = others.longest()
      const longer = best && (!saved || best.tick > saved.tick) ? best : null
      last = main
      unusable = main ? null : (raw ?? null)
      backupChecked = false
      const unreadable = unusable !== null
      const kept = unreadable && others.keepUnusable(unusable)
      const free = mainIsFree()
      let world = saved
      if (longer && (!main || others.swap(longer, main))) {
        world = longer
        if (!main && free) store.save(longer)
        if (free) last = longer
      }
      if (last) backupIsFree(last)
      const restored = world !== null && world === longer
      return { world, fromBackup: !main && !restored && world !== null, unreadable: unreadable && !restored, kept }
    },
    replace(world) {
      if (overtaken()) return false
      others.retireAll()
      unusable = retired(unusable)
      return this.save(world)
    },
    save(world) {
      if (overtaken()) return false
      // Played in memory for now. The failed write has already told the player that saving is not working.
      if (!mainIsFree()) return true
      if (last && last !== world && backupIsFree(last)) store.saveBackup(last)
      store.save(world)
      last = world
      return true
    },
  }
}

const MAX_FILE_BYTES = 1_000_000
const FILE_KIND = 'luna-business-save'

export function exportText(world: World): string {
  return JSON.stringify({ kind: FILE_KIND, version: 1, world })
}

/** Reads a save file someone picked. Throws SaveError with a plain reason. */
export function importText(text: string, pack: Pack): World {
  if (text.length > MAX_FILE_BYTES) throw new SaveError(['the file is too big'])
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new SaveError(['the file is not a save'])
  }
  const file = raw as { kind?: unknown; version?: unknown; world?: unknown } | null
  if (file?.kind !== FILE_KIND || file.version !== 1) throw new SaveError(['the file is not a save'])
  return parseWorld(file.world, pack)
}
