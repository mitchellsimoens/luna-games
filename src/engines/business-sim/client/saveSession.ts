import type { Pack } from '../content/schema'
import type { World } from '../core/types'
import { parseWorld, SaveError } from '../systems/sim'

/** Where saves live. The game supplies this; the engine does not know about storage. */
export interface SaveStore {
  load(): unknown
  save(world: World): void
  loadBackup(): unknown
  saveBackup(world: World): void
  /** Keeps a save this version cannot use, so it is never simply overwritten. */
  setAside(raw: unknown): void
}

export interface SaveSession {
  /** The newest usable save, or null to start fresh. */
  open(): { world: World | null; fromBackup: boolean; unreadable: boolean }
  /** Returns false, writing nothing, when another tab has saved since our last save. */
  save(world: World): boolean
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
  return {
    open() {
      const raw = store.load()
      const main = usable(raw)
      const unreadable = !main && raw !== null && raw !== undefined
      if (unreadable) store.setAside(raw)
      const world = main ?? usable(store.loadBackup())
      last = main
      return { world, fromBackup: !main && world !== null, unreadable }
    },
    save(world) {
      const stored = store.load() as Partial<World> | null
      if (last && stored && (stored.tick !== last.tick || stored.seed !== last.seed)) return false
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
