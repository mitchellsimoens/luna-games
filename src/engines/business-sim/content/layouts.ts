/**
 * The pack as it is for the layouts a game has chosen: the same, with some facilities moved. Everything
 * that needs to know where something stands looks it up here.
 */
import type { Counts } from '../core/types'
import type { DecorSpot, FacilityDef, Pack } from './schema'

export const layoutKey = (spotId: string): string => `layout.${spotId}`

/** A saved number that no longer exists counts as the first. */
export function layoutIndex(counters: Counts, spot: DecorSpot): number {
  const n = counters[layoutKey(spot.id)] ?? 0
  return n < spot.layouts.length ? n : 0
}

/** The facilities of one spot moved as its layout says. */
export function movedBy(facilities: readonly FacilityDef[], spot: DecorSpot, layout: number): FacilityDef[] {
  const moves = spot.layouts[layout]?.facilities ?? {}
  return facilities.map((f) => {
    const to = moves[f.id]
    return to ? { ...f, ...to, prop: to.prop ?? f.prop, pileAt: to.pileAt } : f
  })
}

/** Which pack each effective one came from, so that asking again starts from the right place. */
const origins = new WeakMap<Pack, Pack>()
const known = new WeakMap<Pack, Map<string, Pack>>()

/** The same object for the same layouts, so that routes worked out for it can be kept. */
export function effectivePack(pack: Pack, counters: Counts): Pack {
  const base = origins.get(pack) ?? pack
  const spots = base.decorating?.spots ?? []
  const chosen = spots.map((s) => layoutIndex(counters, s))
  if (chosen.every((n) => n === 0)) return base
  const key = chosen.join()
  const made = known.get(base) ?? new Map<string, Pack>()
  known.set(base, made)
  let moved = made.get(key)
  if (!moved) {
    moved = { ...base, facilities: spots.reduce((all, s, i) => movedBy(all, s, chosen[i]), base.facilities) }
    made.set(key, moved)
    origins.set(moved, base)
  }
  return moved
}
