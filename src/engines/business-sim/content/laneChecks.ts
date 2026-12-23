import { distanceField, nextTile, sameTile, tileIndex } from '../core/grid'
import type { Tile } from '../core/types'
import { restsAfterLeaving } from './journeyChecks'
import { driverStages, drivesTo, walkerStages, walksTo } from './getOut'
import { buildGrid } from './packGrid'
import type { ArchetypeDef, FacilityDef, Pack } from './schema'
import { place } from './sections'

type Lane = NonNullable<ArchetypeDef['lane']>
/** Tiles between one vehicle and the next. A vehicle is longer than a tile. */
export const VEHICLE_GAP = 2
/** Walking and driving cost of one straight tile in a distance field. */
const TILE_COST = 10

const queuesIn = (stages: ArchetypeDef['stages']) => stages.flatMap((s) => (s.kind === 'queue' ? [s] : []))

/** Where the customers of this facility come from: the start of each lane, or undefined when they walk. */
export function lanesInto(pack: Pack, f: FacilityDef): Array<Tile | undefined> {
  const starts = pack.archetypes.flatMap((a) => (a.lane && drivesTo(a, f) ? [a.lane.start] : []))
  return starts.length > 0 ? starts : [undefined]
}

/** Lines and places belong to people on foot or to a lane, never to both. */
export function badLaneUse(pack: Pack): string[] {
  const shared = (what: string, uses: (a: ArchetypeDef, stages: 'driver' | 'walker') => boolean): string[] => {
    const driver = pack.archetypes.find((a) => uses(a, 'driver'))
    const walker = pack.archetypes.find((a) => uses(a, 'walker'))
    return driver && walker ? [`${what} is used by "${driver.id}" on the lane and "${walker.id}" on foot`] : []
  }
  return [
    ...pack.archetypes.filter((a) => a.lane).flatMap((a) => [...badLine(a), ...badPauses(a)]),
    ...pack.queues.flatMap((q) =>
      shared(`queue "${q.id}"`, (a, how) => queuesIn(how === 'driver' ? driverStages(a) : walkerStages(a)).some((s) => s.queue === q.id)),
    ),
    ...pack.facilities.flatMap((f) => shared(`facility "${f.id}"`, (a, how) => (how === 'driver' ? drivesTo : walksTo)(a, f))),
  ]
}

/** Nobody can pull out of a line of vehicles, so nobody may want to. */
function badLine(a: ArchetypeDef): string[] {
  const lines = queuesIn(driverStages(a))
  if (lines.length !== 1) return [`customer "${a.id}" is on a lane, so it needs exactly one line`]
  return lines[0].patient ? [] : [`customer "${a.id}" is on a lane, so its line "${lines[0].queue}" must be patient`]
}

/** The next in line drives up as soon as a place is left, so whoever leaves it has to drive off at once. */
const badPauses = (a: ArchetypeDef): string[] =>
  restsAfterLeaving(a.stages).filter((s) => driverStages(a).includes(s)).map(
    (s) => `customer "${a.id}" is on a lane, so it cannot stop at stage "${s.id}" after leaving its place`,
  )

/** Places where somebody may get out and leave the car. */
const kerbPlaces = (pack: Pack): Tile[] =>
  pack.archetypes.flatMap((a) =>
    driverStages(a).some((s) => s.kind === 'getOut') ? pack.facilities.filter((f) => drivesTo(a, f)).flatMap((f) => f.slots) : [],
  )

/**
 * Vehicles always take the shortest way and cannot pass each other, so a lane has to run one way:
 * start, the line from back to front, the place where they are served, end. Needs sound references
 * and a lane that can be reached.
 */
export function badDrives(pack: Pack): string[] {
  const grid = buildGrid(pack, pack.map.sections.map((s) => s.id), 'lane')
  const route = (from: Tile, to: Tile): Tile[] => {
    const field = distanceField(grid, to)
    const tiles: Tile[] = []
    for (let t = nextTile(grid, field, from); t; t = nextTile(grid, field, t)) tiles.push(t)
    return tiles
  }
  const gap = (from: Tile, to: Tile) => distanceField(grid, to)[tileIndex(grid, from)] / TILE_COST

  const check = (a: ArchetypeDef, lane: Lane): string[] => {
    const line = [...pack.queues.find((q) => q.id === queuesIn(driverStages(a))[0].queue)!.slots].reverse()
    const served = pack.facilities.filter((f) => drivesTo(a, f)).flatMap((f) => f.slots)
    const kerbs = kerbPlaces(pack)
    const who = `customer "${a.id}" would drive`
    return (served.length > 0 ? served.map((s) => [s]) : [[]]).flatMap((service) => {
      const stops = [lane.start, ...line, ...service]
      const close = stops.slice(1).findIndex((t, i) => gap(stops[i], t) < VEHICLE_GAP)
      if (close >= 0) return [`${place(stops[close + 1])} and ${place(stops[close])} on the lane of "${a.id}" are too close: leave ${VEHICLE_GAP} tiles from one stop to the next`]
      const whole = [lane.start, ...[...stops.slice(1), lane.end].flatMap((t, i) => route(stops[i], t))]
      const twice = whole.find((t, i) => whole.findIndex((o) => sameTile(o, t)) !== i)
      if (twice) return [`${who} over ${place(twice)} twice: put the start, the line from back to front, the place it is served and the end in that order`]
      const other = served.find((s) => !service.includes(s) && whole.some((t) => sameTile(s, t)))
      if (other) return [`${who} through the place at ${place(other)}, where another may be standing`]
      const past = kerbs.find((k) => !served.some((s) => sameTile(s, k)) && whole.some((t) => sameTile(t, k)))
      if (past) return [`${who} past ${place(past)}, where a car may be left standing`]
      // With nobody waiting, a newcomer heads straight for a place farther up. It must not come at it from the front.
      return line.flatMap((spot) => {
        const ahead = whole.slice(whole.findIndex((t) => sameTile(t, spot)) + 1)
        const met = route(lane.start, spot).find((t) => ahead.some((o) => sameTile(o, t)))
        return met ? [`${who} through ${place(met)} to join the line at ${place(spot)} from the front`] : []
      })
    })
  }
  return pack.archetypes.flatMap((a) => (a.lane ? check(a, a.lane) : []))
}
