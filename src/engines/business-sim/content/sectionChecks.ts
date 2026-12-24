import { distanceField, sameTile, tileIndex } from '../core/grid'
import type { Tile } from '../core/types'
import { buildGrid } from './packGrid'
import type { Door, FacilityDef, Pack, UpgradeDef } from './schema'
import { driverStages } from './getOut'
import { kerbSteps } from './getOutChecks'
import { lanesInto } from './laneChecks'
import { isSurface, MAIN, neighbours, place, plansOf, planTiles, tilesOf, toWorld, type Plan } from './sections'

const beside = (t: Tile): Tile[] => [
  { x: t.x, y: t.y - 1 },
  { x: t.x + 1, y: t.y },
  { x: t.x, y: t.y + 1 },
  { x: t.x - 1, y: t.y },
]

/** Every upgrade reachable by following `requires`, itself included. Null when it loops. */
export function requirementChain(pack: Pack, id: string): string[] | null {
  const found = new Set<string>()
  const trail = new Set<string>()
  const follow = (next: string): boolean => {
    if (trail.has(next)) return false
    // Long chains that fork and meet again would otherwise be walked over and over.
    if (found.has(next)) return true
    trail.add(next)
    const needs = pack.upgrades.find((u) => u.id === next)?.requires.upgrades ?? []
    if (!needs.every(follow)) return false
    trail.delete(next)
    found.add(next)
    return true
  }
  return follow(id) ? [...found] : null
}

/** Mistakes in the floor plans themselves: sections that overlap, touch or have impossible doors. */
export function badPlans(pack: Pack): string[] {
  const plans = plansOf(pack)
  const pairs = plans.flatMap((a, i) => plans.slice(i + 1).map((b) => [a, b] as const))
  return [...plans.flatMap(badDoors), ...badLaneEdges(plans, kerbSteps(pack)), ...pairs.flatMap(([a, b]) => badPair(a, b))]
}

/**
 * A lane is outdoors. It may run along grass with nothing between, but a wall has to part it from the
 * floor, and no door may open onto it. A window is a facility that stands on that wall. A section where
 * somebody gets out of a car is the exception: its floor may be a kerb.
 */
function badLaneEdges(plans: Plan[], steps: Tile[]): string[] {
  const lane = new Set(plans.flatMap(tilesOf).filter((t) => isSurface(t.char, 'lane')).map(place))
  const besideLane = (t: Tile) => beside(t).some((n) => lane.has(place(n)))
  return plans.flatMap((plan) => {
    const kerbed = tilesOf(plan).some((t) => steps.some((s) => sameTile(s, t)))
    const bare = kerbed ? undefined : tilesOf(plan).find((t) => isSurface(t.char, 'floor') && besideLane(t))
    const doors = plan.doors.flatMap((d) => d.tiles.map((t) => ({ id: d.id, at: toWorld(plan, t) }))).filter((d) => besideLane(d.at))
    return [
      ...(bare ? [`a lane touches the floor at ${place(bare)} in "${plan.id}" with no wall between them`] : []),
      ...doors.map((d) => `door "${d.id}" of "${plan.id}" opens onto the lane at ${place(d.at)}`),
    ]
  })
}

export function badDoors(plan: Plan): string[] {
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
      else if (!beside(t).some((n) => isSurface(charAt(n), 'floor'))) out.push(`${who} at ${where} has no floor behind it`)
    }
    return out
  })
}

/** Two sections may share walls and nothing else, and may only connect through doors that line up. */
function badPair(a: Plan, b: Plan): string[] {
  const out: string[] = []
  const names = `sections "${a.id}" and "${b.id}"`
  const charOf = new Map(tilesOf(a).map((t) => [place(t), t.char]))
  // Floor or lane: a lane belongs to one section, so it may not run on into the next either.
  const isOpen = (char: string | undefined) => char !== undefined && char !== '#'
  const tiles = tilesOf(b)
  const clash = tiles.find((t) => charOf.has(place(t)) && (isOpen(charOf.get(place(t))) || isOpen(t.char)))
  if (clash) return [`${names} overlap at ${place(clash)}, where only a shared wall is allowed`]
  const leak = tiles.find((t) => isOpen(t.char) && beside(t).some((n) => isOpen(charOf.get(place(n)))))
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

export const opens = (u: UpgradeDef): string[] => u.effects.flatMap((e) => (e.kind === 'openZone' ? [e.zone] : []))

/** The sections that are certainly open once this upgrade is bought, its own included. */
function sectionsWith(pack: Pack, upgradeId: string): string[] {
  const chain = requirementChain(pack, upgradeId) ?? []
  return [...new Set(pack.upgrades.filter((u) => chain.includes(u.id)).flatMap(opens))]
}

/** Everything that can be walked to, or ridden to, from the main section with only these sections open. */
function joined(pack: Pack, open: string[]): string[] {
  const found = [MAIN]
  const enter = (ids: string[]) => found.push(...ids.filter((n) => open.includes(n) && !found.includes(n)))
  for (const id of found) {
    enter(neighbours(pack, id))
    for (const { stops } of pack.map.lifts)
      if (stops.some((s) => s.section === id)) enter(stops.map((s) => s.section))
  }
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
      if (!entered.includes(id)) out.push(`section "${id}" has no door or lift to "${MAIN}" or to a section bought before it (upgrade "${u.id}")`)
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

export const unlocks = (u: UpgradeDef, facilityId: string): boolean =>
  u.effects.some((e) => e.kind === 'unlockFacility' && e.facility === facilityId)

const footprint = ({ at, size }: FacilityDef): Tile[] =>
  Array.from({ length: size.w * size.h }, (_, i) => ({ x: at.x + (i % size.w), y: at.y + Math.floor(i / size.w) }))

/** More combinations than this would take too long to check when the pack loads. */
export const MAX_OWNABLE = 512

/**
 * The sets of open sections that `requires.upgrades` allows: every union of what single upgrades are
 * sure to open. Counter requirements are not looked at, so a set may be listed that nobody could reach
 * in play: that makes the checks stricter, never looser. They come in the order of a binary count, so a
 * set comes after every set it contains. Stops as soon as there are more than MAX_OWNABLE.
 */
export function ownableSections(pack: Pack): readonly string[][] {
  const ids = pack.map.sections.map((s) => s.id)
  const known = ownable.get(pack.upgrades)
  if (known?.ids === ids.join()) return known.sets
  const sets = findOwnable(pack, ids)
  ownable.set(pack.upgrades, { ids: ids.join(), sets })
  return sets
}

/** Asked again for every layout of every spot, and always the same for the same upgrades and sections. */
const ownable = new WeakMap<Pack['upgrades'], { ids: string; sets: readonly string[][] }>()

function findOwnable(pack: Pack, ids: readonly string[]): string[][] {
  const bundles = pack.upgrades.map((u) => sectionsWith(pack, u.id)).filter((b) => b.length > 0)
  const key = (open: ReadonlySet<string>) => ids.map((id) => (open.has(id) ? '1' : '0')).reverse().join('')
  const sets = new Map<string, ReadonlySet<string>>([[key(new Set()), new Set<string>()]])
  // A map is walked in the order things were added, so sets found here are extended in turn.
  for (const open of sets.values()) {
    for (const bundle of bundles) {
      const more = new Set([...open, ...bundle])
      sets.set(key(more), more)
    }
    if (sets.size > MAX_OWNABLE) break
  }
  return [...sets]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([, open]) => ids.filter((id) => open.has(id)))
}

export const badCombinations = (pack: Pack): string[] =>
  ownableSections(pack).length > MAX_OWNABLE
    ? [`there are more than ${MAX_OWNABLE} combinations of sections a player could own: make more of them need the one before`]
    : []

/**
 * Somewhere people must be able to walk to from the entrance once all of `needs` are open, or to drive
 * to when `lane` says where the lane starts. One of the `tiles` is enough.
 */
interface Spot {
  name: string
  tiles: Tile[]
  needs: string[]
  lane?: Tile
}

function spotsOf(pack: Pack): Spot[] {
  const one = (name: string, tile: Tile, needs: string[], lane?: Tile): Spot => ({ name: `${name} at ${place(tile)}`, tiles: [tile], needs, lane })
  const always = (name: string, tile: Tile): Spot => one(name, tile, [])
  const floorOf = (id: string) => plansOf(pack).filter((p) => p.id === id).flatMap(tilesOf).filter((t) => isSurface(t.char, 'floor'))
  const facilitySpots = (f: FacilityDef, needs: string[]): Spot[] => [
    one(`facility "${f.id}" work spot`, f.work, needs),
    ...f.slots.flatMap((tile) => lanesInto(pack, f).map((lane) => one(`facility "${f.id}" customer spot`, tile, needs, lane))),
  ]
  return [
    always('the entrance', pack.map.entrance),
    always('the exit', pack.map.exit),
    always('the player start', pack.player.start),
    ...pack.map.lifts.flatMap((l) =>
      l.stops.flatMap(({ tile, section }) =>
        waysToOpen(pack, section === MAIN ? undefined : section).map((needs) => one(`lift "${l.id}" stop`, tile, needs)),
      ),
    ),
    ...pack.queues.flatMap((q) => queueSpots(pack, q).map(({ tile, needs, lane }) => one(`queue "${q.id}" spot`, tile, needs, lane))),
    ...pack.archetypes.flatMap(({ id, section, lane }) =>
      waysToOpen(pack, section).flatMap((needs) =>
        lane ? [one(`the start of "${id}"`, lane.start, needs, lane.start), one(`the end of "${id}"`, lane.end, needs, lane.start)] : [],
      ),
    ),
    ...pack.archetypes.flatMap(({ id, section, stages }) =>
      stages.flatMap((s) => (s.kind === 'getOut' ? waysToOpen(pack, section).map((needs) => one(`where "${id}" gets out`, s.to, needs)) : [])),
    ),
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

/** The sections certainly open once this one is, for each upgrade that opens it. */
const waysToOpen = (pack: Pack, section: string | undefined): string[][] =>
  section ? pack.upgrades.filter((u) => opens(u).includes(section)).map((u) => sectionsWith(pack, u.id)) : [[]]

/** A line exists as soon as anybody could join it, on the surface they use. One nobody joins is checked as floor. */
function queueSpots(pack: Pack, { id, slots }: Pack['queues'][number]): Array<{ tile: Tile; needs: string[]; lane?: Tile }> {
  const users = pack.archetypes.filter((a) => a.stages.some((s) => s.kind === 'queue' && s.queue === id))
  const driven = (a: Pack['archetypes'][number]) => driverStages(a).some((s) => s.kind === 'queue' && s.queue === id)
  const ways = users.flatMap((a) => waysToOpen(pack, a.section).map((needs) => ({ needs, lane: driven(a) ? a.lane!.start : undefined })))
  return (ways.length > 0 ? ways : [{ needs: [] }]).flatMap((way) => slots.map((tile) => ({ tile, ...way })))
}

/**
 * Checks that every spot can be reached however much else is open. Opening a section only ever adds
 * floor and lane, so a spot reached with one set open is reached with every set that contains it.
 * Routes are therefore worked out only for the smallest set each spot can exist in; larger sets are
 * not tried.
 */
export function unreachable(pack: Pack, ignore: (t: Tile) => boolean = () => false): string[] {
  const problems = new Set<string>()
  let unsettled = spotsOf(pack).filter((s) => !s.tiles.every(ignore))
  for (const open of ownableSections(pack)) {
    const due = unsettled.filter((s) => s.needs.every((n) => open.includes(n)))
    if (due.length === 0) continue
    unsettled = unsettled.filter((s) => !due.includes(s))
    const reachedFrom = reaches(pack, open)
    const when = open.length > 0 ? `the open sections are ${open.map((s) => `"${s}"`).join(', ')}` : 'no extra section is open'
    for (const { name, tiles, lane } of due)
      if (!tiles.some(reachedFrom(lane)))
        problems.add(`${name} cannot be reached ${lane ? `along the lane from ${place(lane)}` : 'from the entrance'} when ${when}`)
  }
  return [...problems]
}

/** Whether a tile can be reached: on foot from the entrance, or along the lane from its start. */
function reaches(pack: Pack, open: string[]): (lane: Tile | undefined) => (t: Tile) => boolean {
  const known = new Map<string, (t: Tile) => boolean>()
  return (lane) => {
    const key = lane ? place(lane) : ''
    const before = known.get(key)
    if (before) return before
    const grid = buildGrid(pack, open, lane ? 'lane' : 'floor')
    const field = distanceField(grid, lane ?? pack.map.entrance)
    const reached = (t: Tile) => t.x < grid.width && t.y < grid.height && field[tileIndex(grid, t)] >= 0
    known.set(key, reached)
    return reached
  }
}
