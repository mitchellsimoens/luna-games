/**
 * A section with plans is built in the shape chosen when it was bought. The choice is the counter
 * `plan.<section>`, absent for the first.
 */
import type { Counts, Tile } from '../core/types'
import type { DecorSpot, FacilityDef, Pack, Section } from './schema'
import { sectionAt, toWorld } from './sections'

export const planKey = (sectionId: string): string => `plan.${sectionId}`

export const plannedSections = (pack: Pack): Section[] => pack.map.sections.filter((s) => s.plans.length > 1)

/** A saved number that no longer exists counts as the first. */
export function planIndex(counters: Counts, section: Section): number {
  const n = counters[planKey(section.id)] ?? 0
  return n < section.plans.length ? n : 0
}

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export const boxOf = (at: Tile, rows: readonly string[]): Box => ({
  ...at,
  w: Math.max(...rows.map((r) => r.length)),
  h: rows.length,
})

export const inBox = ({ x, y, w, h }: Box, t: Tile): boolean => t.x >= x && t.y >= y && t.x < x + w && t.y < y + h

export const overlap = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

/** The facilities that stand in this section, asked of the pack as written. */
export const facilitiesIn = (pack: Pack, section: Section): FacilityDef[] =>
  pack.facilities.filter((f) => inBox(boxOf(section.at, section.rows), f.at))

/** The decorating spots of a section: those whose first facility is worked from inside it. */
export const spotsIn = (pack: Pack, sectionId: string): DecorSpot[] =>
  (pack.decorating?.spots ?? []).filter((s) => {
    const first = pack.facilities.find((f) => f.id === s.facilities[0])
    return first !== undefined && sectionAt(pack, first.work) === sectionId
  })

/** The pack with one section in one of its plans. `pack` must have that section as written. */
export function inPlan(pack: Pack, sectionId: string, index: number): Pack {
  const section = pack.map.sections.find((s) => s.id === sectionId)!
  const plan = section.plans[index]
  if (index === 0 || !plan) return pack
  const world = (t: Tile) => toWorld(section, t)
  const moved = (f: FacilityDef): FacilityDef => {
    const to = plan.facilities?.[f.id]
    if (!to) return f
    return { ...f, at: world(to.at), size: to.size, work: world(to.work), slots: to.slots.map(world), prop: to.prop ?? f.prop, pileAt: to.pileAt && world(to.pileAt) }
  }
  const built: Section = { ...section, rows: plan.rows ?? section.rows, doors: plan.doors ?? [], decor: plan.decor ?? [] }
  const spots = pack.decorating?.spots.map((s) => {
    const area = plan.areas?.[s.id]
    return area ? { ...s, area: { ...area, ...world(area) } } : s
  })
  return {
    ...pack,
    map: { ...pack.map, sections: pack.map.sections.map((s) => (s === section ? built : s)) },
    facilities: pack.facilities.map(moved),
    decorating: pack.decorating && { ...pack.decorating, spots: spots! },
  }
}
