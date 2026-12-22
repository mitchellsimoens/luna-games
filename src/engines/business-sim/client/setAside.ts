import type { World } from '../core/types'
import type { SaveStore } from './saveSession'

/**
 * Looks after every save except the one being played. When storage cannot hold everything, this is
 * what matters most: the playable game with the most play, then the game being played now, then other
 * playable games, then saves this version cannot use. Nothing is ever dropped to keep something lower.
 */
export interface SetAside {
  /** The most-played set-aside save that this version can use. */
  longest(): World | null
  /** Finds a place for a save this version cannot use. False when nowhere could take it. */
  keepUnusable(raw: unknown): boolean
  /** True when a playable game fills every place, so an unusable save has to make way. */
  isFull(): boolean
  /** Swaps `main` with the set-aside `longer`. False when storage is too full; then nothing changed. */
  swap(longer: World, main: World): boolean
  /** Moves another game out of the backup, before it is overwritten. False when that did not work. */
  emptyBackup(current: World): boolean
  /** Marks every set-aside save as given up by the player, so none comes back by itself. */
  retireAll(): void
}

/** The same moment of the same game. */
export function sameSave(a: unknown, b: unknown): boolean {
  const [x, y] = [a, b] as Array<Partial<World> | null | undefined>
  return !!x && !!y && x.tick === y.tick && x.seed === y.seed
}

const sameText = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/** No pack has an empty id, so this save never loads by itself. Shorter than before, so it always fits. */
const RETIRED = ''
export const retired = (raw: unknown): unknown => (raw && typeof raw === 'object' ? { ...raw, packId: RETIRED } : raw)

export function createSetAside(store: SaveStore, usable: (raw: unknown) => World | null): SetAside {
  const places = [
    { load: () => store.loadAside(), set: (raw: unknown) => store.setAside(raw) },
    { load: () => store.loadSpare(), set: (raw: unknown) => store.setSpare(raw) },
  ]

  /** Tries a write, and once more without the backup, which must be worth less than what is written. */
  const makingSpace = (write: () => boolean): boolean => {
    if (write()) return true
    const backup = store.loadBackup()
    if (!backup) return false
    store.clearBackup()
    if (write()) return true
    store.saveBackup(backup as World)
    // Last, so that the player is told when it still does not fit.
    return write()
  }

  return {
    longest() {
      const worlds = places.flatMap((p) => usable(p.load()) ?? [])
      return worlds.reduce<World | null>((best, w) => (best && best.tick >= w.tick ? best : w), null)
    },

    isFull: () => places.every((p) => usable(p.load()) !== null),

    keepUnusable(raw) {
      if (places.some((p) => sameText(p.load(), raw))) return true
      const free = places.filter((p) => !usable(p.load()))
      // Empty places first; after that the newest unusable save replaces an older one.
      free.sort((p, q) => Number(!!p.load()) - Number(!!q.load()))
      const put = () => free.some((p) => p.set(raw))
      return usable(store.loadBackup()) ? put() : makingSpace(put)
    },

    swap(longer, main) {
      // The other game goes through the backup, so both are stored at every moment.
      if (!store.saveBackup(main)) return false
      if (store.save(longer)) return true
      store.save(main)
      return false
    },

    emptyBackup(current) {
      // An earlier moment of the game being played is no loss, so its place can take the other game.
      const place = places.find((p) => {
        const w = usable(p.load())
        return !!w && w.seed === current.seed && w.tick <= current.tick
      })
      const other = place && store.loadBackup()
      if (!place || !other || sameSave(other, current)) return true
      const world = usable(other)
      // Played longer than this one: the player left it behind by starting over.
      if (world && world.tick > current.tick) return true
      if ((other as World).seed === current.seed && !sameSave(place.load(), current)) return true
      // Make sure the current game really is in storage, and not only in memory, before its copy goes.
      return store.save(current) && place.set(other)
    },

    retireAll() {
      for (const p of places) {
        const raw = p.load()
        if (!raw || sameText(raw, retired(raw))) continue
        // The player chose to start again, so if every way of making space fails, that choice wins.
        // Dropping the backup first costs nothing: the save that follows replaces it anyway.
        if (!makingSpace(() => p.set(retired(raw)))) p.set(null)
      }
    },
  }
}
