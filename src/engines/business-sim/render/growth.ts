import type { Pack } from '../content/schema'
import { closedDoors, MAIN, planTiles } from '../content/sections'
import type { Tile } from '../core/types'

export const GROW_SECONDS = 1
/** The camera stays this long on the finished section before it goes back. */
const LINGER_SECONDS = 0.5
/** How much of the time passes before the tiles farthest from a door start to rise. */
const SPREAD = 0.5

const easeOut = (t: number): number => 1 - (1 - t) ** 3
const distance = (a: Tile, b: Tile): number => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2)

/**
 * Remembers which sections opened while somebody was watching, and how far each has risen. Whatever is
 * open the first time it looks, or after a reset, is simply there. Only the picture depends on this.
 */
export class Growth {
  private readonly pack: Pack
  private readonly animated: boolean
  /** Seconds since each open section started to rise. Null until the first look. */
  private ages: Map<string, number> | null = null
  private readonly delays = new Map<string, (t: Tile) => number>()

  constructor(pack: Pack, animated: boolean) {
    this.pack = pack
    this.animated = animated
  }

  update(open: readonly string[], seconds: number): void {
    const before = this.ages
    const age = (id: string): number => {
      if (!before || !this.animated) return Infinity
      return (before.get(id) ?? 0) + seconds
    }
    this.ages = new Map(open.map((id) => [id, age(id)]))
  }

  reset(): void {
    this.ages = null
  }

  /** 0 while still under the ground (or closed), 1 once in place. Rises in a wave from the doors. */
  rise(section: string, tile: Tile): number {
    if (section === MAIN) return 1
    const age = this.ages?.get(section)
    if (age === undefined) return 0
    if (age >= GROW_SECONDS) return 1
    const local = (age / GROW_SECONDS - this.delayOf(section)(tile) * SPREAD) / (1 - SPREAD)
    return easeOut(Math.min(1, Math.max(0, local)))
  }

  /** How long it has been rising, 0 to 1. Changes whenever its picture does. */
  progress(section: string): number {
    return Math.min(1, (this.ages?.get(section) ?? 0) / GROW_SECONDS)
  }

  /** The section to look at now, if one is rising. */
  rising(): string | null {
    for (const [id, age] of this.ages ?? []) if (age < GROW_SECONDS + LINGER_SECONDS) return id
    return null
  }

  /** 0 at the section's doors, 1 at its farthest tile. */
  private delayOf(section: string): (t: Tile) => number {
    const known = this.delays.get(section)
    if (known) return known
    const own = planTiles(this.pack).filter((t) => t.sections.includes(section))
    const doors = closedDoors(this.pack, []).concat(closedDoors(this.pack, [section]))
      .filter((d) => own.some((t) => t.x === d.x && t.y === d.y))
    const nearest = (t: Tile) => Math.min(...doors.map((d) => distance(d, t)))
    const farthest = Math.max(1, ...own.map(nearest))
    const delay = (t: Tile) => Math.min(1, nearest(t) / farthest)
    this.delays.set(section, delay)
    return delay
  }
}
