import { isWalkable } from '../core/grid'
import type { Tile } from '../core/types'
import { movedBy } from './layouts'
import { levelOfSection } from './levels'
import { buildGrid } from './packGrid'
import type { DecorSpot, FacilityDef, Pack } from './schema'
import { unreachable } from './sectionChecks'
import { MAIN, place, plansOf, placedDecor, planTiles, toWorld } from './sections'

/** The most a spot can add to what a customer pays, in percent. */
const MOST_BONUS = 25

const repeated = (ids: string[]): string[] => ids.filter((x, i) => ids.indexOf(x) !== i)

const inArea = ({ area }: DecorSpot, t: Tile): boolean =>
  t.x >= area.x && t.y >= area.y && t.x < area.x + area.w && t.y < area.y + area.h

const footprint = (f: Pick<FacilityDef, 'at' | 'size'>): Tile[] =>
  Array.from({ length: f.size.w * f.size.h }, (_, i) => ({ x: f.at.x + (i % f.size.w), y: f.at.y + Math.floor(i / f.size.w) }))

/** Mistakes that can be seen without walking anywhere. */
export function badDecor(pack: Pack): string[] {
  const { decorating } = pack
  if (!decorating) return []
  const { spots, parts } = decorating
  const facilities = spots.flatMap((s) => s.facilities)
  return [
    ...repeated(spots.map((s) => s.id)).map((id) => `duplicate spot id "${id}"`),
    ...repeated(parts.map((p) => p.id)).map((id) => `duplicate part id "${id}"`),
    ...[...new Set(repeated(facilities))].map((id) => `facility "${id}" is in more than one spot`),
    ...spots.flatMap((a, i) => spots.slice(i + 1).flatMap((b) => (overlap(a, b) ? [`the areas of spots "${a.id}" and "${b.id}" overlap`] : []))),
    ...spots.flatMap((s) => badSpot(pack, s)),
    ...parts.flatMap((p) => badPart(pack, p)),
    ...spots.flatMap((s) => badBonus(pack, s)),
  ]
}

const overlap = ({ area: a }: DecorSpot, { area: b }: DecorSpot): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

function badSpot(pack: Pack, s: DecorSpot): string[] {
  const who = `spot "${s.id}"`
  const out = [
    ...s.parts.filter((p) => !pack.decorating!.parts.some((x) => x.id === p)).map((p) => `${who} has unknown part "${p}"`),
    ...s.facilities.filter((id) => !pack.facilities.some((f) => f.id === id)).map((id) => `${who} has unknown facility "${id}"`),
  ]
  if (s.section && s.section !== MAIN && !pack.map.sections.some((x) => x.id === s.section)) out.push(`${who} is in unknown section "${s.section}"`)
  for (const f of pack.facilities)
    if (f.partner && s.facilities.includes(f.id) !== s.facilities.includes(f.partner))
      out.push(`partner "${f.partner}" and "${f.id}" must be in the same spot, or neither`)
  const levels = planTiles(pack).filter((t) => inArea(s, t)).map((t) => levelOfSection(pack, t.sections[0]))
  if (new Set(levels).size > 1) out.push(`${who} covers more than one level`)
  out.push(...badLayoutShape(pack, s))
  return out
}

function badLayoutShape(pack: Pack, s: DecorSpot): string[] {
  const who = `spot "${s.id}"`
  const out = repeated(s.layouts.map((l) => l.id)).map((id) => `${who} has duplicate layout id "${id}"`)
  if (Object.keys(s.layouts[0]?.facilities ?? {}).length > 0) out.push(`${who}: the first layout is today's, so it moves nothing`)
  for (const layout of s.layouts)
    for (const [id, to] of Object.entries(layout.facilities)) {
      const f = pack.facilities.find((x) => x.id === id)
      if (!s.facilities.includes(id) || !f) out.push(`${who}: layout "${layout.id}" moves "${id}", which is not in the spot`)
      else if (to.slots.length !== f.slots.length) out.push(`${who}: layout "${layout.id}" must give "${id}" the same number of customer spots`)
    }
  return out
}

function badPart(pack: Pack, p: NonNullable<Pack['decorating']>['parts'][number]): string[] {
  const out = repeated(p.options.map((o) => o.id)).map((id) => `part "${p.id}" has duplicate option id "${id}"`)
  const [first] = p.options
  if (first.cost > 0 || first.goal || first.bonus > 0) out.push(`the first option of part "${p.id}" must be free, with no goal and no bonus`)
  for (const o of p.options)
    if (o.goal && !pack.goals.some((g) => g.id === o.goal)) out.push(`option "${o.id}" of part "${p.id}" waits for unknown goal "${o.goal}"`)
  return out
}

function badBonus(pack: Pack, s: DecorSpot): string[] {
  const most = s.parts
    .map((id) => pack.decorating!.parts.find((p) => p.id === id))
    .reduce((n, p) => n + Math.max(0, ...(p?.options.map((o) => o.bonus) ?? [])), 0)
  return most > MOST_BONUS ? [`spot "${s.id}" can add ${most} percent, which is more than ${MOST_BONUS}`] : []
}

/** Every layout of every spot: inside its area, clear of doors and of each other, and nobody cut off. */
export function badLayouts(pack: Pack): string[] {
  const spots = pack.decorating?.spots ?? []
  if (spots.length === 0) return []
  const ground = groundOf(pack)
  const problems = spots.flatMap((s) =>
    Array.from({ length: Math.max(1, s.layouts.length) }, (_, layout) => {
      const facilities = movedBy(pack.facilities, s, layout)
      const shape = badPlacing(s, facilities, ground)
      // Spots that cannot change their layout were checked with the rest of the pack.
      const found = shape.length > 0 || s.layouts.length < 2 ? shape : blockedWays(pack, s, facilities)
      return found.map((problem) => `spot "${s.id}", layout "${s.layouts[layout]?.id ?? 'usual'}": ${problem}`)
    }).flat(),
  )
  return problems.length > 0 ? problems : notDeadEnds(pack)
}

/** What no furniture may be put on, or next to, worked out once for all layouts. */
export function groundOf(pack: Pack) {
  const floor = new Set(planTiles(pack).filter((t) => t.char === '.' || t.char === ':').map(place))
  const doors = plansOf(pack).flatMap((p) => p.doors.flatMap((d) => d.tiles.map((t) => toWorld(p, t))))
  const stops = new Set(pack.map.lifts.flatMap((l) => l.stops.map((s) => place(s.tile))))
  return { floor, doors, stops, decor: placedDecor(pack) }
}

export function badPlacing(s: DecorSpot, facilities: FacilityDef[], ground: ReturnType<typeof groundOf>): string[] {
  const { floor, doors, stops, decor } = ground
  const byDoor = (t: Tile) => doors.some((d) => Math.abs(d.x - t.x) + Math.abs(d.y - t.y) <= 1)
  const mine = facilities.filter((f) => s.facilities.includes(f.id))
  const others = [...facilities, ...decor].filter((o) => o.solid)
  return mine.flatMap((f) => {
    const spots = [...footprint(f), f.work, ...f.slots, ...(f.pileAt ? [f.pileAt] : [])]
    const out: string[] = []
    if (!spots.every((t) => inArea(s, t))) out.push(`"${f.id}" reaches outside the area`)
    if ([...footprint(f), ...(f.pileAt ? [f.pileAt] : [])].some((t) => stops.has(place(t)))) out.push(`"${f.id}" covers a lift`)
    if (!f.solid) return out
    if (footprint(f).some((t) => !floor.has(place(t)))) out.push(`"${f.id}" is not on the floor`)
    if (footprint(f).some(byDoor)) out.push(`"${f.id}" blocks a door`)
    const taken = new Set(others.filter((o) => o !== f).flatMap(footprint).map(place))
    if (footprint(f).some((t) => taken.has(place(t)))) out.push(`"${f.id}" stands on something`)
    return out
  })
}

const movable = (pack: Pack): DecorSpot[] => pack.decorating!.spots.filter((s) => s.layouts.length > 1)

/** The pack with the whole area of each of these spots solid. */
function filled(pack: Pack, spots: readonly DecorSpot[], facilities: FacilityDef[]): Pack {
  const fill = spots.map((o) => ({ prop: 'fill', at: { x: o.area.x, y: o.area.y }, size: { w: o.area.w, h: o.area.h }, solid: true }))
  return { ...pack, facilities, map: { ...pack.map, decor: [...pack.map.decor, ...fill] } }
}

/**
 * Spots with layouts have to be dead ends: everything else must be reachable with their whole areas
 * filled. That way one spot's layout can never matter to another's, and they can be checked one at a time.
 */
function notDeadEnds(pack: Pack): string[] {
  const spots = movable(pack)
  if (spots.length === 0) return []
  const inside = (t: Tile) => spots.some((s) => inArea(s, t))
  return unreachable(filled(pack, spots, pack.facilities), inside).map((p) => `with every spot's area filled, ${p}`)
}

/** What is inside one spot, in one layout, with the other spots' areas filled. */
function blockedWays(pack: Pack, s: DecorSpot, facilities: FacilityDef[]): string[] {
  const variant = filled(pack, movable(pack).filter((o) => o !== s), facilities)
  const found = unreachable(variant, (t) => !inArea(s, t))
  // The pile has to be walked to as well.
  const grid = buildGrid(variant, pack.map.sections.map((x) => x.id))
  for (const f of facilities)
    if (s.facilities.includes(f.id) && f.pileAt && !isWalkable(grid, f.pileAt.x, f.pileAt.y)) found.push(`the pile of "${f.id}" is under something`)
  return found
}
