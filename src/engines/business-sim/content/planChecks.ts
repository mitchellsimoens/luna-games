/** Mistakes in how plans and style sets are written. Whether each plan can be walked is in planReach. */
import type { Tile } from '../core/types'
import { boxOf, facilitiesIn, inBox, overlap, spotsIn, type Box } from './plans'
import type { FacilityDef, Pack, Section, UpgradeDef } from './schema'
import { opens } from './sectionChecks'
import { place, placedDecor, toWorld } from './sections'

const repeated = (ids: string[]): string[] => ids.filter((x, i) => ids.indexOf(x) !== i)

/** Grown by a tile each way, so that boxes which only touch count too. */
const meets = (a: Box, b: Box): boolean =>
  a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h

export const covered = ({ at, size, work, slots, pileAt }: Pick<FacilityDef, 'at' | 'size' | 'work' | 'slots' | 'pileAt'>): Tile[] => [
  at,
  { x: at.x + size.w - 1, y: at.y + size.h - 1 },
  work,
  ...slots,
  ...(pileAt ? [pileAt] : []),
]

export const badPlanShapes = (pack: Pack): string[] => [
  ...pack.map.sections.filter((s) => s.plans.length > 0).flatMap((s) => badSection(pack, s)),
  ...pack.upgrades.flatMap((u) => badSets(pack, u)),
]

function badSection(pack: Pack, section: Section): string[] {
  const { id, plans, rows } = section
  const who = `section "${id}"`
  if (plans.length < 2 || plans.length > 4) return [`${who} needs 2 to 4 plans`]
  const out = repeated(plans.map((p) => p.id)).map((x) => `${who} has duplicate plan id "${x}"`)
  const [first, ...others] = plans
  if (Object.keys(first).some((k) => k !== 'id' && k !== 'label'))
    out.push(`${who}: the first plan is the section as written, so it has only an id and a label`)
  const box = boxOf(section.at, rows)
  for (const plan of others) {
    const size = boxOf(section.at, plan.rows ?? [''])
    if (size.w !== box.w || size.h !== box.h) out.push(`${who}, plan "${plan.id}": every plan must be the same size, ${box.w} by ${box.h}`)
  }
  const sellers = pack.upgrades.filter((u) => opens(u).includes(id))
  if (sellers.length !== 1 || opens(sellers[0]).filter((z) => pack.map.sections.some((s) => s.id === z && s.plans.length)).length !== 1)
    out.push(`${who} has plans, so exactly one upgrade must open it, and no other section with plans`)
  if (!pack.map.lifts.some((l) => l.stops.some((s) => s.section === id))) out.push(`${who} has plans, so it needs a lift stop`)
  return [...out, ...notApart(pack, section, box), ...badHomes(pack, section, box), ...badHomeSpots(pack, section, box)]
}

/**
 * Nothing outside may reach into a section with plans, or depend on where its walls are. That is what
 * lets each plan be checked alone.
 */
function notApart(pack: Pack, section: Section, box: Box): string[] {
  const main = { id: 'main', at: { x: 0, y: 0 }, rows: pack.map.rows }
  const near = [main, ...pack.map.sections].filter((s) => s.id !== section.id && meets(box, boxOf(s.at, s.rows)))
  const outside: Array<[string, Tile]> = [
    ['the entrance', pack.map.entrance],
    ['the exit', pack.map.exit],
    ['the player start', pack.player.start],
    ...pack.queues.flatMap((q) => q.slots.map((t): [string, Tile] => [`queue "${q.id}"`, t])),
    ...placedDecor(pack).filter((d) => d.section !== section.id).map((d): [string, Tile] => [`decor "${d.prop}"`, d.at]),
    ...pack.facilities
      .filter((f) => !inBox(box, f.at))
      .flatMap((f) => covered(f).map((t): [string, Tile] => [`facility "${f.id}"`, t])),
    ...pack.archetypes.flatMap((a) => (a.lane ? [a.lane.start, a.lane.end].map((t): [string, Tile] => [`the lane of "${a.id}"`, t]) : [])),
  ]
  return [
    ...near.map((s) => `section "${section.id}" has plans, so it must not touch section "${s.id}"`),
    ...outside.filter(([, t]) => inBox(box, t)).map(([what, t]) => `${what} at ${place(t)} is inside section "${section.id}", which has plans`),
  ]
}

/** Every plan places the facilities of the section, all of them and no others, inside it. */
function badHomes(pack: Pack, section: Section, box: Box): string[] {
  const homes = facilitiesIn(pack, section)
  const out = homes
    .filter((f) => !covered(f).every((t) => inBox(box, t)))
    .map((f) => `section "${section.id}": facility "${f.id}" reaches outside the section`)
  for (const plan of section.plans.slice(1)) {
    const who = `section "${section.id}", plan "${plan.id}"`
    const placed = plan.facilities ?? {}
    for (const f of homes) {
      const to = placed[f.id]
      if (!to) out.push(`${who} must place "${f.id}"`)
      else if (to.slots.length !== f.slots.length) out.push(`${who} must give "${f.id}" the same number of customer spots`)
      else if (!covered(to).every((t) => inBox(box, toWorld(section, t)))) out.push(`${who}: "${f.id}" reaches outside the section`)
    }
    for (const id of Object.keys(placed))
      if (!homes.some((f) => f.id === id)) out.push(`${who} places "${id}", which is not in the section`)
  }
  return out
}

function badHomeSpots(pack: Pack, section: Section, box: Box): string[] {
  const homes = facilitiesIn(pack, section).map((f) => f.id)
  const out: string[] = []
  const mine: string[] = []
  for (const spot of pack.decorating?.spots ?? []) {
    const inside = spot.facilities.filter((id) => homes.includes(id)).length
    const { area } = spot
    if (inside === 0) {
      if (overlap(box, area)) out.push(`spot "${spot.id}" reaches into section "${section.id}"`)
      continue
    }
    mine.push(spot.id)
    if (inside < spot.facilities.length) out.push(`spot "${spot.id}" is partly outside section "${section.id}"`)
    if (spot.layouts.length > 1) out.push(`spot "${spot.id}" is in a section with plans, so it cannot have layouts`)
    if (!areaInside(box, area)) out.push(`the area of spot "${spot.id}" reaches outside section "${section.id}"`)
  }
  for (const plan of section.plans.slice(1))
    for (const [id, area] of Object.entries(plan.areas ?? {})) {
      const who = `section "${section.id}", plan "${plan.id}"`
      if (!mine.includes(id)) out.push(`${who} has an area for "${id}", which is not a spot in the section`)
      else if (!areaInside(box, { ...area, ...toWorld(section, area) })) out.push(`${who}: the area of spot "${id}" reaches outside the section`)
    }
  return out
}

const areaInside = (box: Box, a: Box): boolean => inBox(box, a) && inBox(box, { x: a.x + a.w - 1, y: a.y + a.h - 1 })

function badSets(pack: Pack, u: UpgradeDef): string[] {
  if (u.sets.length === 0) return []
  const who = `upgrade "${u.id}"`
  const spots = opens(u).flatMap((z) => spotsIn(pack, z))
  if (spots.length === 0) return [`${who} has style sets, but opens no section with spots`]
  const out = repeated(u.sets.map((s) => s.id)).map((id) => `${who} has duplicate set id "${id}"`)
  for (const set of u.sets)
    for (const [partId, optionId] of Object.entries(set.parts)) {
      const at = `${who}, set "${set.id}"`
      const part = pack.decorating!.parts.find((p) => p.id === partId)
      const option = part?.options.find((o) => o.id === optionId)
      if (!spots.some((s) => s.parts.includes(partId))) out.push(`${at}: no spot of the section has the part "${partId}"`)
      else if (!option) out.push(`${at}: part "${partId}" has no option "${optionId}"`)
      else if (option.cost > 0 || option.goal) out.push(`${at}: option "${optionId}" of "${partId}" must be free, with no goal`)
    }
  return out
}
