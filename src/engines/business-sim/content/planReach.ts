/**
 * Checks every plan on its own, not every combination of plans, and is as strict:
 *
 * - planChecks keeps a section with plans apart from every other, so no tile, wall or door of one
 *   section is ever shared with or beside another, whatever plans are chosen. The only way from one to
 *   another is a lift, whose stops are the same tiles in every plan.
 * - Here, every plan of a section joins all its stops to each other on foot, inside the section. So a
 *   way that passes through the section exists in every plan if it exists in one.
 * - So whether something outside the section can be reached never depends on its plan, and whether
 *   something inside can depends on its own plan alone: it must be reachable from the stops.
 *
 * The first plan is also checked with the whole pack, like any section.
 */
import { distanceField, isWalkable, tileIndex } from '../core/grid'
import { distanceSquared, tileCentre } from '../core/grid'
import { REACH, type Tile } from '../core/types'
import { badPlacing, groundOf } from './decorChecks'
import { buildGrid } from './packGrid'
import { boxOf, facilitiesIn, inBox, inPlan, overlap, plannedSections, spotsIn } from './plans'
import type { DecorSpot, FacilityDef, Pack, Section } from './schema'
import { badDoors } from './sectionChecks'
import { isSurface, place } from './sections'

export const badPlanReach = (pack: Pack): string[] =>
  plannedSections(pack).flatMap((section) =>
    section.plans.flatMap((plan, index) => {
      const found = badOne(inPlan(pack, section.id, index), pack, section.id)
      return found.map((problem) => `section "${section.id}", plan "${plan.id}": ${problem}`)
    }),
  )

/** `laid` is `written` with the section in one of its plans. */
function badOne(laid: Pack, written: Pack, sectionId: string): string[] {
  const section = laid.map.sections.find((s) => s.id === sectionId)!
  const ids = facilitiesIn(written, written.map.sections.find((s) => s.id === sectionId)!).map((f) => f.id)
  const homes = laid.facilities.filter((f) => ids.includes(f.id))
  const spots = spotsIn(written, sectionId).map((s) => laid.decorating!.spots.find((x) => x.id === s.id)!)
  const drawn = badDrawing(laid, section)
  if (drawn.length > 0) return drawn
  return [...badSpots(laid, spots), ...badReach(laid, section, homes), ...badTakesBack(homes)]
}

function badDrawing(laid: Pack, section: Section): string[] {
  const lane = section.rows.some((r) => [...r].some((c) => isSurface(c, 'lane')))
  const doors = badDoors({ id: section.id, at: section.at, rows: section.rows, doors: section.doors })
  const stops = laid.map.lifts.flatMap((l) => l.stops.filter((s) => s.section === section.id))
  const bare = stops.filter(({ tile }) => !isSurface(section.rows[tile.y - section.at.y]?.[tile.x - section.at.x] ?? ' ', 'floor'))
  return [
    ...(lane ? ['a section with plans can have no lane'] : []),
    ...doors,
    ...bare.map((s) => `the lift stop at ${place(s.tile)} is not on the floor`),
  ]
}

function badSpots(laid: Pack, spots: DecorSpot[]): string[] {
  const shared = spots.flatMap((a, i) =>
    spots.slice(i + 1).flatMap((b) => (overlap(a.area, b.area) ? [`the areas of spots "${a.id}" and "${b.id}" overlap`] : [])),
  )
  if (spots.length === 0) return shared
  const ground = groundOf(laid)
  return [...shared, ...spots.flatMap((s) => badPlacing(s, laid.facilities, ground))]
}

/** Everything in the section, walked to from its first lift stop without ever riding. */
function badReach(laid: Pack, section: Section, homes: FacilityDef[]): string[] {
  const stops = laid.map.lifts.flatMap((l) => l.stops.filter((s) => s.section === section.id))
  if (stops.length === 0) return []
  const grid = { ...buildGrid(laid, [section.id]), links: undefined }
  const field = distanceField(grid, stops[0].tile)
  const reached = (t: Tile) => isWalkable(grid, t.x, t.y) && field[tileIndex(grid, t)] >= 0
  const box = boxOf(section.at, section.rows)
  const hires = laid.upgrades.flatMap((u) =>
    u.effects.flatMap((e) => (e.kind === 'hire' && inBox(box, e.at) ? [[`the "${e.role}" starting spot`, e.at] as const] : [])),
  )
  const wanted: Array<readonly [string, Tile]> = [
    ...stops.slice(1).map((s) => ['a lift stop', s.tile] as const),
    ...hires,
    ...homes.flatMap((f) => [
      [`facility "${f.id}" work spot`, f.work] as const,
      ...f.slots.map((t) => [`facility "${f.id}" customer spot`, t] as const),
      ...(f.pileAt ? [[`the pile of "${f.id}"`, f.pileAt] as const] : []),
    ]),
  ]
  return wanted.filter(([, t]) => !reached(t)).map(([what, t]) => `${what} at ${place(t)} cannot be reached from the lift`)
}

/** Standing between the two, the player would pick it up and put it back for ever. */
const badTakesBack = (homes: FacilityDef[]): string[] =>
  homes.flatMap((f) =>
    f.takesBack.flatMap((item) =>
      homes
        .filter((g) => g.stock.some((s) => s.item === item) && distanceSquared(tileCentre(f.work), tileCentre(g.work)) <= (2 * REACH) ** 2)
        .map((g) => `facility "${f.id}" takes back "${item}" too close to "${g.id}", which hands it out`),
    ),
  )
