import type { Pack } from '../content/schema'
import type { World } from '../core/types'
import { parseWorld, SaveError } from '../systems/sim'

/**
 * Where saves live. The game supplies this; the engine does not know about storage.
 * Every write returns false when it did not reach storage.
 */
export interface SaveStore {
  load(): unknown
  save(world: World): boolean
  loadBackup(): unknown
  saveBackup(world: World): boolean
  /** The save that was set aside last, if any. */
  loadAside(): unknown
  /** Keeps a save this version cannot use, so it is never simply overwritten. */
  setAside(raw: unknown): boolean
}

export interface SaveSession {
  /**
   * The save to play, or null to start fresh. A set-aside save comes back when it was played longer:
   * an older copy of the site may have been unable to read it.
   */
  open(): { world: World | null; fromBackup: boolean; unreadable: boolean }
  /** Returns false, writing nothing, when another tab has saved since our last save. */
  save(world: World): boolean
  /** Like `save`, for a game the player chose to begin or load: no set-aside save may replace it later. */
  replace(world: World): boolean
}

/** The same moment of the same game. */
function sameSave(a: unknown, b: unknown): boolean {
  const [x, y] = [a, b] as Array<Partial<World> | null | undefined>
  return !!x && !!y && x.tick === y.tick && x.seed === y.seed
}

/**
 * Makes `world`, read from the set-aside save, the main save, and sets `other` aside instead.
 * `other` goes through the backup, so both exist at every moment. If storage is too full, puts
 * everything back and returns false.
 */
function swapIn(store: SaveStore, world: World, aside: unknown, other: unknown): boolean {
  if (other === null || other === undefined) {
    store.save(world)
    return true
  }
  // It came out of this store, so the store can hold it, even if this version cannot play it.
  const previous = other as World
  if (!store.saveBackup(previous)) return false
  if (store.save(world) && store.setAside(previous)) return true
  store.save(previous)
  store.setAside(aside)
  return false
}

/** Finishes a swap that stopped before its last write: the other game is still in the backup. */
function finishSwap(store: SaveStore, main: World, aside: unknown): void {
  if (!sameSave(main, aside)) return
  const other = store.loadBackup()
  if (other && !sameSave(main, other)) store.setAside(other)
}

/** Keeps the set-aside save, but in a wrapper that `open` can never take for a game. */
function retireAside(store: SaveStore): void {
  const aside = store.loadAside()
  if (!aside || (typeof aside === 'object' && 'retired' in aside)) return
  // If the wrapper does not fit, the player's choice to start again still comes first.
  if (!store.setAside({ retired: aside })) store.setAside(null)
}

export function createSaveSession(pack: Pack, store: SaveStore): SaveSession {
  let last: World | null = null
  const usable = (raw: unknown): World | null => {
    if (raw === null || raw === undefined) return null
    try {
      return parseWorld(raw, pack)
    } catch (err) {
      if (err instanceof SaveError) return null
      throw err
    }
  }
  const overtaken = (): boolean => {
    const stored = store.load()
    return !!last && !!stored && !sameSave(stored, last)
  }
  return {
    open() {
      const raw = store.load()
      const main = usable(raw)
      const backup = main ? null : store.loadBackup()
      const current = main ?? usable(backup)
      const aside = store.loadAside()
      const longer = usable(aside)
      if (longer && (!current || longer.tick > current.tick) && swapIn(store, longer, aside, raw ?? backup)) {
        last = longer
        return { world: longer, fromBackup: false, unreadable: false }
      }
      if (main) finishSwap(store, main, aside)
      const unreadable = !main && raw !== null && raw !== undefined
      if (unreadable) store.setAside(raw)
      last = main
      return { world: current, fromBackup: !main && current !== null, unreadable }
    },
    replace(world) {
      if (overtaken()) return false
      retireAside(store)
      return this.save(world)
    },
    save(world) {
      if (overtaken()) return false
      if (last && last !== world) store.saveBackup(last)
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
