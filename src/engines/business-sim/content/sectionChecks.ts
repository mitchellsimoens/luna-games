import { distanceField, sameTile, tileIndex } from '../core/grid'
import type { Tile } from '../core/types'
import { buildGrid } from './packGrid'
import type { Door, FacilityDef, Pack, UpgradeDef } from './schema'
import { MAIN, neighbours, plansOf, planTiles, tilesOf, toWorld, type Plan } from './sections'

const place = (t: Tile): string => `${t.x},${t.y}`
const beside = (t: Tile): Tile[] => [
  { x: t.x, y: t.y - 1 },
  { x: t.x + 1, y: t.y },
  { x: t.x, y: t.y + 1 },
  { x: t.x - 1, y: t.y },
]

/** Every upgrade reachable by following `requires`, itself included. Null when it loops. */
export function requirementChain(pack: Pack, id: string, trail: string[] = []): string[] | null {
  if (trail.includes(id)) return null
  const upgrade = pack.upgrades.find((u) => u.id === id)
  const chain = [id]
  for (const r of upgrade?.requires.upgrades ?? []) {
    const more = requirementChain(pack, r, [...trail, id])
    if (!more) return null
    chain.push(...more)
  }
  return chain
}

/** Mistakes in the floor plans themselves: sections that overlap, touch or have impossible doors. */
export function badPlans(pack: Pack): string[] {
  const plans = plansOf(pack)
  const pairs = plans.flatMap((a, i) => plans.slice(i + 1).map((b) => [a, b] as const))
  return [...plans.flatMap(badDoors), ...pairs.flatMap(([a, b]) => badPair(a, b))]
}

function badDoors(plan: Plan): string[] {
  const charAt = (t: Tile) => plan.rows[t.y]?.[t.x] ?? ' '
  return plan.doors.flatMap((door, i) => {
    const out: string[] = []
    const who = `door "${door.id}" of "${plan.id}"`
    if (plan.doors.findIndex((d) => d.id === door.id) !== i) out.push(`duplicate door id "${door.id}" in "${plan.id}"`)
    const [first, second] = door.tiles
    if (second && !beside(first).some((t) => sameTile(t, second))) out.push(`${who} is in two pieces`)
    for (const t of door.tiles) {
      const where = place(toWorld(plan, t))
      const other = plan.doors.slice(0, i).find((d) => d.tiles.some((o) => sameTile(o, t)))
      if (other) out.push(`${who} uses ${where}, which door "${other.id}" already has`)
      if (charAt(t) !== '#') out.push(`${who} is not in a wall at ${where}`)
      else if (!beside(t).some((n) => '.:'.includes(charAt(n)))) out.push(`${who} at ${where} has no floor behind it`)
    }
    return out
  })
}

/** Two sections may share walls and nothing else, and may only connect through doors that line up. */
function badPair(a: Plan, b: Plan): string[] {
  const out: string[] = []
  const names = `sections "${a.id}" and "${b.id}"`
  const charOf = new Map(tilesOf(a).map((t) => [place(t), t.char]))
  const isFloor = (char: string | undefined) => char !== undefined && char !== '#'
  const tiles = tilesOf(b)
  const clash = tiles.find((t) => charOf.has(place(t)) && (isFloor(charOf.get(place(t))) || isFloor(t.char)))
  if (clash) return [`${names} overlap at ${place(clash)}, where only a shared wall is allowed`]
  const leak = tiles.find((t) => isFloor(t.char) && beside(t).some((n) => isFloor(charOf.get(place(n)))))
  if (leak) out.push(`${names} touch at ${place(leak)} with no wall between them`)
  for (const mine of a.doors)
    for (const theirs of b.doors) {
      const [p, q] = [doorPlaces(a, mine), doorPlaces(b, theirs)]
      const met = p.filter((t) => q.includes(t)).length
      if (met > 0 && (met < p.length || met < q.length))
        out.push(`door "${mine.id}" of "${a.id}" and door "${theirs.id}" of "${b.id}" only partly line up`)
    }
  return out
}

const doorPlaces = (plan: Plan, door: Door): string[] => door.tiles.map((t) => place(toWorld(plan, t)))

const opens = (u: UpgradeDef): string[] => u.effects.flatMap((e) => (e.kind === 'openZone' ? [e.zone] : []))

/** The sections that are certainly open once this upgrade is bought, its own included. */
function sectionsWith(pack: Pack, upgradeId: string): string[] {
  const chain = requirementChain(pack, upgradeId) ?? []
  return [...new Set(pack.upgrades.filter((u) => chain.includes(u.id)).flatMap(opens))]
}

/** Everything that can be walked to from the main section with only these sections open. */
function joined(pack: Pack, open: string[]): string[] {
  const found = [MAIN]
  for (const id of found) found.push(...neighbours(pack, id).filter((n) => open.includes(n) && !found.includes(n)))
  return found
}

/** Sections that could be bought but never entered, and things sold before the section they stand in. */
export function badSales(pack: Pack): string[] {
  const out: string[] = []
  for (const { id } of pack.map.sections)
    if (!pack.upgrades.some((u) => opens(u).includes(id))) out.push(`section "${id}" can never be opened: no upgrade opens it`)
  for (const u of pack.upgrades) {
    const entered = joined(pack, sectionsWith(pack, u.id))
    for (const id of opens(u))
      if (!entered.includes(id)) out.push(`section "${id}" has no door to "${MAIN}" or to a section bought before it (upgrade "${u.id}")`)
  }
  const sectionsOf = new Map(planTiles(pack).map((t) => [place(t), t.sections]))
  for (const f of pack.facilities) {
    const homes = [...footprint(f), f.work, ...f.slots].flatMap((t) => (sectionsOf.has(place(t)) ? [sectionsOf.get(place(t))!] : []))
    const strandedIn = (open: string[]) => homes.find((h) => !h.some((s) => s === MAIN || open.includes(s)))?.[0]
    const early = f.unlocked && strandedIn([])
    if (early) out.push(`facility "${f.id}" is in section "${early}", which is closed at the start`)
    for (const u of pack.upgrades.filter((x) => unlocks(x, f.id))) {
      const closed = strandedIn(sectionsWith(pack, u.id))
      if (closed) out.push(`facility "${f.id}" is in section "${closed}", which may still be closed when upgrade "${u.id}" is bought`)
    }
  }
  return out
}

const unlocks = (u: UpgradeDef, facilityId: string): boolean =>
  u.effects.some((e) => e.kind === 'unlockFacility' && e.facility === facilityId)

const footprint = ({ at, size }: FacilityDef): Tile[] =>
  Array.from({ length: size.w * size.h }, (_, i) => ({ x: at.x + (i % size.w), y: at.y + Math.floor(i / size.w) }))

/**
 * The sets of open sections that `requires.upgrades` allows. Tries all 2^n sets of sections, so
 * MAX_SECTIONS keeps it small, and keeps a set when each section in it is opened by an upgrade whose
 * whole requirement chain opens nothing outside the set. Counter requirements are not looked at, so a
 * set may be listed that nobody could reach in play: that makes the checks stricter, never looser.
 * The order is that of a binary count, so a set comes after every set it contains, not sorted by size.
 */
export function ownableSections(pack: Pack): string[][] {
  const ids = pack.map.sections.map((s) => s.id)
  const bundles = pack.upgrades.map((u) => sectionsWith(pack, u.id))
  return Array.from({ length: 2 ** ids.length }, (_, mask) => ids.filter((_id, i) => mask & (1 << i))).filter((open) => {
    const bought = new Set(bundles.filter((b) => b.every((s) => open.includes(s))).flat())
    return bought.size === open.length
  })
}

/** Somewhere people must be able to walk to once all of `needs` are open. One of the `tiles` is enough. */
interface Spot {
  name: string
  tiles: Tile[]
  needs: string[]
}

function spotsOf(pack: Pack): Spot[] {
  const one = (name: string, tile: Tile, needs: string[]): Spot => ({ name: `${name} at ${place(tile)}`, tiles: [tile], needs })
  const always = (name: string, tile: Tile): Spot => one(name, tile, [])
  const floorOf = (id: string) => plansOf(pack).filter((p) => p.id === id).flatMap(tilesOf).filter((t) => t.char !== '#')
  const facilitySpots = (f: FacilityDef, needs: string[]): Spot[] => [
    one(`facility "${f.id}" work spot`, f.work, needs),
    ...f.slots.map((tile) => one(`facility "${f.id}" customer spot`, tile, needs)),
  ]
  return [
    always('the entrance', pack.map.entrance),
    always('the exit', pack.map.exit),
    always('the player start', pack.player.start),
    ...pack.queues.flatMap((q) => q.slots.map((s) => always(`queue "${q.id}" spot`, s))),
    ...pack.facilities.filter((f) => f.unlocked).flatMap((f) => facilitySpots(f, [])),
    ...pack.upgrades.flatMap((u) => {
      const needs = sectionsWith(pack, u.id)
      return u.effects.flatMap((e): Spot[] => {
        if (e.kind === 'hire') return [one(`the "${e.role}" starting spot`, e.at, needs)]
        if (e.kind === 'openZone') return [{ name: `the floor of section "${e.zone}"`, tiles: floorOf(e.zone), needs }]
        if (e.kind !== 'unlockFacility') return []
        return facilitySpots(pack.facilities.find((f) => f.id === e.facility)!, needs)
      })
    }),
  ]
}

/**
 * Checks that every spot can be reached however much else is open. Opening a section only ever adds
 * floor, so a spot reached with one set open is reached with every set that contains it. Routes are
 * therefore worked out only for the smallest set each spot can exist in; larger sets are not tried.
 */
export function unreachable(pack: Pack): string[] {
  const problems = new Set<string>()
  let unsettled = spotsOf(pack)
  for (const open of ownableSections(pack)) {
    const due = unsettled.filter((s) => s.needs.every((n) => open.includes(n)))
    if (due.length === 0) continue
    unsettled = unsettled.filter((s) => !due.includes(s))
    const grid = buildGrid(pack, open)
    const field = distanceField(grid, pack.map.entrance)
    const when = open.length > 0 ? `the open sections are ${open.map((s) => `"${s}"`).join(', ')}` : 'no extra section is open'
    const reached = (t: Tile) => t.x < grid.width && t.y < grid.height && field[tileIndex(grid, t)] >= 0
    for (const { name, tiles } of due)
      if (!tiles.some(reached)) problems.add(`${name} cannot be reached from the entrance when ${when}`)
  }
  return [...problems]
}
