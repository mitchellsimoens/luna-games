import type { World } from '../core/types'
import type { SaveStore } from './saveSession'

/** The same moment of the same game. */
export function sameSave(a: unknown, b: unknown): boolean {
  const [x, y] = [a, b] as Array<Partial<World> | null | undefined>
  return !!x && !!y && x.tick === y.tick && x.seed === y.seed
}

const sameText = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)
const withPackId = (raw: unknown, packId: string): unknown => (raw && typeof raw === 'object' ? { ...raw, packId } : raw)

/** No pack has an empty id, so this save never loads by itself. Shorter than before, so it always fits. */
const RETIRED = ''
export const retired = (raw: unknown): unknown => withPackId(raw, RETIRED)
const isRetired = (raw: unknown): boolean => (raw as Partial<World> | null)?.packId === RETIRED

interface Place {
  load(): unknown
  /** False when the write did not fit. Then the place still holds what it held. */
  set(raw: unknown): boolean
}

const emptyFirst = (places: Place[]): Place[] => [...places].sort((p, q) => Number(!!p.load()) - Number(!!q.load()))

/**
 * Looks after every save except the one being played. When storage cannot hold everything, this is
 * what matters most: the playable game with the most play, then the game being played now, then other
 * playable games, then saves this version cannot use. Nothing is ever dropped to keep something lower.
 */
export class SetAside {
  private readonly store: SaveStore
  private readonly packId: string
  private readonly usable: (raw: unknown) => World | null
  private readonly places: Place[]

  constructor(store: SaveStore, packId: string, usable: (raw: unknown) => World | null) {
    this.store = store
    this.packId = packId
    this.usable = usable
    this.places = [
      { load: () => store.loadAside(), set: (raw) => store.setAside(raw) },
      { load: () => store.loadSpare(), set: (raw) => store.setSpare(raw) },
    ]
  }

  /** The most-played set-aside save that this version can use. */
  longest(): World | null {
    const worlds = this.places.flatMap((p) => this.usable(p.load()) ?? [])
    return worlds.reduce<World | null>((best, w) => (best && best.tick >= w.tick ? best : w), null)
  }

  /**
   * Finds a place for a save this version cannot use. False when nowhere could take it.
   * `backupGivenUp` means the player started again, so the backup may go to make space.
   */
  keepUnusable(raw: unknown, backupGivenUp: boolean): boolean {
    if (this.places.some((p) => sameText(p.load(), raw))) return true
    // With no empty place, the newest unusable save replaces an older one, but never a game.
    const free = emptyFirst(this.places.filter((p) => !this.holdsGame(p.load())))
    const put = () => free.some((p) => p.set(raw))
    return backupGivenUp || !this.usable(this.store.loadBackup()) ? this.makingSpace(put) : put()
  }

  /** Swaps `main` with the set-aside `longer`. False when storage is too full; then nothing is lost. */
  swap(longer: World, main: World): boolean {
    // The other game goes through the backup, so both are stored at every moment.
    if (!this.emptyBackup(main) || !this.store.saveBackup(main)) return false
    if (this.store.save(longer)) return true
    this.store.save(main)
    return false
  }

  /** Moves another game out of the backup, before it is overwritten. False when that did not work. */
  emptyBackup(current: World): boolean {
    // An earlier moment of the game being played is no loss, so its place can take the other game.
    const place = this.placeOf(current)
    const other = place && this.store.loadBackup()
    if (!place || !other || sameSave(other, current)) return true
    const world = this.usable(other)
    // Played longer than this one: the player left it behind by starting over.
    if (world && world.tick > current.tick) return true
    if ((other as World).seed === current.seed && !sameSave(place.load(), current)) return true
    // Make sure the current game really is in storage, and not only in memory, before its copy goes.
    return this.store.save(current) && place.set(other)
  }

  /** Writes over the earlier moment of this game that is kept here, or null when there is none. */
  homeOf(game: World): Place['set'] | null {
    return this.placeOf(game)?.set ?? null
  }

  /** Before the player starts again: puts back a game that came from here, unless a copy is still here. */
  putBack(game: World): void {
    if (this.placeOf(game)) return
    const shorter = (raw: unknown) => (this.usable(raw)?.tick ?? Infinity) < game.tick
    const [place] = emptyFirst(this.places.filter((p) => !p.load() || shorter(p.load())))
    if (place) this.makingSpace(() => place.set(game))
  }

  /** Marks every set-aside save as given up by the player, so none comes back by itself. */
  retireAll(): void {
    for (const p of this.places) {
      const raw = p.load()
      if (!raw || isRetired(raw)) continue
      // The player chose to start again, so if every way of making space fails, that choice wins.
      // Dropping the backup first costs nothing: the save that follows replaces it anyway.
      if (!this.makingSpace(() => p.set(retired(raw)))) p.set(null)
    }
  }

  /** A game the player gave up still counts: a grown-up can bring it back by hand. */
  private holdsGame(raw: unknown): boolean {
    return this.usable(isRetired(raw) ? withPackId(raw, this.packId) : raw) !== null
  }

  /** The place with an earlier moment of this game, or the same one. */
  private placeOf(game: World): Place | undefined {
    return this.places.find((p) => {
      const w = this.usable(p.load())
      return !!w && w.seed === game.seed && w.tick <= game.tick
    })
  }

  /** Tries a write, and once more without the backup, which must be worth less than what is written. */
  private makingSpace(write: () => boolean): boolean {
    if (write()) return true
    const backup = this.store.loadBackup()
    if (!backup) return false
    this.store.clearBackup()
    if (write()) return true
    this.store.saveBackup(backup as World)
    // Last, so that the player is told when it still does not fit.
    return write()
  }
}
