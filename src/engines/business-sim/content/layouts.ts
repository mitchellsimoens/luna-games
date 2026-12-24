/**
 * The pack as it is for the plans and layouts a game has chosen: the same, with sections built in their
 * shape and some facilities moved. Everything that needs to know where something stands looks it up here.
 */
import type { Counts, World } from '../core/types'
import { levelAt } from './levels'
import { inPlan, planIndex, plannedSections } from './plans'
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

/** Every change is a new combination, so only the latest are kept. */
const KEPT = 8

/** The pack as written, whichever effective one is given. */
export const writtenPack = (pack: Pack): Pack => origins.get(pack) ?? pack

/** The pack made for these choices: the one made before, or `make` now. */
function remembered(from: Pack, chosen: readonly number[], make: () => Pack): Pack {
  if (chosen.every((n) => n === 0)) return from
  const key = chosen.join()
  const made = known.get(from) ?? new Map<string, Pack>()
  known.set(from, made)
  let pack = made.get(key)
  if (!pack) {
    pack = make()
    if (made.size >= KEPT) made.delete(made.keys().next().value!)
    made.set(key, pack)
    origins.set(pack, writtenPack(from))
  }
  return pack
}

/** The same object for the same plans and layouts, so that routes worked out for it can be kept. */
export function effectivePack(pack: Pack, counters: Counts): Pack {
  const base = writtenPack(pack)
  const sections = plannedSections(base)
  const plans = sections.map((s) => planIndex(counters, s))
  // Layouts go on top of the plans. A spot in a section with plans has none, so the two never meet.
  const built = remembered(base, plans, () => sections.reduce((all, s, i) => inPlan(all, s.id, plans[i]), base))
  const spots = built.decorating?.spots ?? []
  const layouts = spots.map((s) => layoutIndex(counters, s))
  return remembered(built, layouts, () => ({
    ...built,
    facilities: spots.reduce((all, s, i) => movedBy(all, s, layouts[i]), built.facilities),
  }))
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
