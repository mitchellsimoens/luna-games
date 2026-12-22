import type { Pack } from '../content/schema'
import { doorsInto, MAIN, planTiles } from '../content/sections'
import type { Tile } from '../core/types'

export const GROW_SECONDS = 1
/** The camera stays this long on the finished section before it goes back, or on to the next one. */
export const LINGER_SECONDS = 0.5
const SHOW_SECONDS = GROW_SECONDS + LINGER_SECONDS
/** How much of the time passes before the tiles farthest from a door start to rise. */
const SPREAD = 0.5

interface Rising {
  /** Seconds since it started. It is done, and nobody looks at it any more, after SHOW_SECONDS. */
  age: number
  /** 0 at the doors it grows from, 1 at its farthest tile. */
  delay(t: Tile): number
}
const DONE: Rising = { age: Infinity, delay: () => 0 }

const easeOut = (t: number): number => 1 - (1 - t) ** 3
const distance = (a: Tile, b: Tile): number => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2)

/**
 * Remembers which sections opened while somebody was watching, and how far each has risen. Whatever is
 * open the first time it looks, or after a reset, is simply there. Only the picture depends on this.
 */
export class Growth {
  private readonly pack: Pack
  private readonly animated: boolean
  /** Every open section, in the order they opened. Null until the first look. */
  private sections: Map<string, Rising> | null = null
  private readonly ignored = new Set<string>()

  constructor(pack: Pack, animated: boolean) {
    this.pack = pack
    this.animated = animated
  }

  /** Sections opened together take turns, so that each one is seen. */
  update(open: readonly string[], seconds: number): void {
    const before = this.sections
    let left = seconds
    const step = (id: string, i: number): Rising => {
      if (!before || !this.animated) return DONE
      const known = before.get(id) ?? { age: 0, delay: delayFrom(this.pack, id, open.slice(0, i)) }
      const spent = Math.max(0, Math.min(left, SHOW_SECONDS - known.age))
      left -= spent
      return { ...known, age: known.age + spent }
    }
    this.sections = new Map(open.map((id, i) => [id, step(id, i)]))
  }

  reset(): void {
    this.sections = null
    this.ignored.clear()
  }

  /** 0 while still under the ground (or closed), 1 once in place. Rises in a wave from the doors. */
  rise(section: string, tile: Tile): number {
    if (section === MAIN) return 1
    const rising = this.sections?.get(section)
    if (!rising) return 0
    if (rising.age >= GROW_SECONDS) return 1
    const local = (rising.age / GROW_SECONDS - rising.delay(tile) * SPREAD) / (1 - SPREAD)
    return easeOut(Math.min(1, Math.max(0, local)))
  }

  /** How long it has been rising, 0 to 1. Changes whenever its picture does. */
  progress(section: string): number {
    return Math.min(1, (this.sections?.get(section)?.age ?? 0) / GROW_SECONDS)
  }

  /** The section to look at now, if one is rising. */
  rising(): string | null {
    const [now] = this.unfinished()
    return now === undefined || this.ignored.has(now) ? null : now
  }

  /** Nobody wants to look at the sections rising now. They still finish. */
  lookAway(): void {
    this.unfinished().forEach((id) => this.ignored.add(id))
  }

  private unfinished(): string[] {
    return [...(this.sections ?? [])].flatMap(([id, { age }]) => (age < SHOW_SECONDS ? [id] : []))
  }
}

/** Measures from the doors to what was open already, not from doors that lead onward. */
function delayFrom(pack: Pack, section: string, openBefore: readonly string[]): (t: Tile) => number {
  const own = planTiles(pack).filter((t) => t.sections.includes(section))
  const doors = doorsInto(pack, section, openBefore)
  // Opened in the same purchase as the section it hangs on, but listed first: start anywhere.
  const from = doors.length > 0 ? doors : own.slice(0, 1)
  const nearest = (t: Tile) => Math.min(...from.map((d) => distance(d, t)))
  const farthest = Math.max(1, ...own.map(nearest))
  return (t) => Math.min(1, nearest(t) / farthest)
}
