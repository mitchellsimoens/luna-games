import type { Pack } from '../content/schema'
import type { World } from '../core/types'
import { parseWorld, SaveError } from '../systems/sim'
import { retired, sameSave, SetAside } from './setAside'

/**
 * Where saves live. The game supplies this; the engine does not know about storage.
 * Every write returns false when it did not reach storage.
 */
export interface SaveStore {
  load(): unknown
  save(world: World): boolean
  clear(): void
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
  /** Tells the player that the game is not being saved. The next write that works takes it back. */
  reportNotSaved(): void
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
   * Returns false, writing nothing, when another tab has saved since our last save. A brand-new game
   * that would replace the only copy of an unusable save is not written either, but returns true.
   */
  save(world: World): boolean
  /** Like `save`, for a game the player chose to begin or load: no set-aside save may replace it later. */
  replace(world: World): boolean
}

export const createSaveSession = (pack: Pack, store: SaveStore): SaveSession => new StoredSession(pack, store)

function readable(raw: unknown, pack: Pack): World | null {
  if (raw === null || raw === undefined) return null
  try {
    return parseWorld(raw, pack)
  } catch (err) {
    if (err instanceof SaveError) return null
    throw err
  }
}

class StoredSession implements SaveSession {
  private readonly pack: Pack
  private readonly store: SaveStore
  private readonly others: SetAside
  private last: World | null = null
  /** A main save this version cannot use, until it has a place of its own. */
  private unusable: unknown = null
  /** That save has to make way without a copy elsewhere. It goes when its space is needed. */
  private givenUp = false
  /** How the game being played began. Only a brand-new game has to give way to `unusable`. */
  private began: 'fresh' | 'continued' | 'chosen' = 'fresh'
  private from: 'main' | 'backup' | 'aside' | null = null
  /** The stored main save is a moment of the game being played, or of one the player left for it. */
  private mainIsOurs = false
  private backupChecked = false

  constructor(pack: Pack, store: SaveStore) {
    this.pack = pack
    this.store = store
    this.others = new SetAside(store, pack.id, (raw) => readable(raw, pack))
  }

  open() {
    const { store, others } = this
    const raw = store.load()
    const main = readable(raw, this.pack)
    const saved = main ?? readable(store.loadBackup(), this.pack)
    this.last = main
    this.unusable = main ? null : (raw ?? null)
    this.givenUp = false
    this.mainIsOurs = main !== null
    this.backupChecked = false
    const unreadable = this.unusable !== null
    const kept = unreadable && others.keepUnusable(this.unusable, false)

    const best = others.longest()
    const longer = best && (!saved || best.tick > saved.tick) && (!main || others.swap(best, main)) ? best : null
    const world = longer ?? saved
    this.began = world ? 'continued' : 'fresh'
    this.from = longer ? 'aside' : main ? 'main' : world ? 'backup' : null
    if (longer) {
      if (!main && this.mainIsFree()) this.mainIsOurs = store.save(longer)
      this.last = longer
    }
    if (this.last) this.backupIsFree(this.last)
    return { world, fromBackup: this.from === 'backup', unreadable: unreadable && !longer, kept }
  }

  replace(world: World): boolean {
    if (this.overtaken()) return false
    if (this.from === 'aside' && this.last) this.others.putBack(this.last)
    this.others.retireAll()
    this.unusable = retired(this.unusable)
    this.began = 'chosen'
    this.from = null
    return this.save(world)
  }

  save(world: World): boolean {
    if (this.overtaken()) return false
    if (!this.mainIsFree()) {
      // Played in memory for now. There may have been no failed write to tell the player so.
      this.store.reportNotSaved()
      return true
    }
    const { last } = this
    if (this.mainIsOurs && last && last !== world && this.backupIsFree(last)) this.store.saveBackup(last)
    this.write(world)
    this.last = world
    return true
  }

  private overtaken(): boolean {
    const stored = this.store.load()
    return !!this.last && !!stored && !sameSave(stored, this.last)
  }

  /**
   * Whether the main save may be overwritten. A game that began by itself, because nothing could be
   * opened, never replaces the only copy of an unusable save: that may be the player's real game,
   * from a newer version. A game the player continued or chose does.
   */
  private mainIsFree(): boolean {
    if (this.unusable === null) return true
    const kept = this.others.keepUnusable(this.unusable, this.began === 'chosen')
    if (!kept && this.began === 'fresh') return false
    this.givenUp = !kept
    this.unusable = null
    return true
  }

  private backupIsFree(current: World): boolean {
    this.backupChecked ||= this.others.emptyBackup(current)
    return this.backupChecked
  }

  /** Saves the game being played, making space when it does not fit. */
  private write(world: World): void {
    const { store, last } = this
    if (store.save(world)) this.mainIsOurs = true
    else if (!this.mainIsOurs) this.writeWithoutMain(world)
    else {
      // The backup may go, once an earlier moment of this game is surely in storage.
      if (last && store.save(last) && this.backupIsFree(last)) store.clearBackup()
      store.save(world)
    }
  }

  /** Not in the main save yet, so the only stored copy is where the game came from. Carries on there. */
  private writeWithoutMain(world: World): void {
    const { store } = this
    const home = this.others.homeOf(world) ?? (this.from === 'backup' ? store.saveBackup : null)
    let done = home?.(world) ?? false
    if (home && !done && this.givenUp) {
      store.clear()
      this.givenUp = false
      done = home(world)
    }
    if (done) return store.clear()
    if (this.began === 'chosen') store.clearBackup()
    store.save(world)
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
