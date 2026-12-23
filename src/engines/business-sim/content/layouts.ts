/**
 * The pack as it is for the layouts a game has chosen: the same, with some facilities moved. Everything
 * that needs to know where something stands looks it up here.
 */
import type { Counts, World } from '../core/types'
import { levelAt } from './levels'
import type { DecorPart, DecorSpot, FacilityDef, Pack } from './schema'

export const layoutKey = (spotId: string): string => `layout.${spotId}`

/** One more than the layout asked for while the place was in use. */
export const wishKey = (spotId: string): string => `wish.${spotId}`

/** The layout that is waiting for the place to be free. */
export const wishedLayout = (counters: Counts, spot: DecorSpot): number | null => {
  const n = counters[wishKey(spot.id)] ?? 0
  return n > 0 && n <= spot.layouts.length ? n - 1 : null
}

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

/** Every change of a layout is a new combination, so only the latest are kept. */
const KEPT = 8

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
    if (made.size >= KEPT) made.delete(made.keys().next().value!)
    made.set(key, moved)
    origins.set(moved, base)
  }
  return moved
}

/** The level a spot is on. Layouts never take its furniture to another. */
export const spotLevel = (pack: Pack, spot: DecorSpot): number =>
  levelAt(pack, pack.facilities.find((f) => f.id === spot.facilities[0])!.work)

export const styleKey = (spotId: string, partId: string): string => `style.${spotId}.${partId}`

export const partOf = (pack: Pack, partId: string): DecorPart | undefined => pack.decorating?.parts.find((p) => p.id === partId)
export const spotOf = (pack: Pack, spotId: string): DecorSpot | undefined => pack.decorating?.spots.find((s) => s.id === spotId)

/** The option in use. A saved number that no longer exists counts as the first. */
export function styleOf(world: World, spot: DecorSpot, partId: string, pack: Pack): number {
  const n = world.counters[styleKey(spot.id, partId)] ?? 0
  return n < (partOf(pack, partId)?.options.length ?? 0) ? n : 0
}
