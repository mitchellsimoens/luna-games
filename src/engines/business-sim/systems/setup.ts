import { buildGrid } from '../content/packGrid'
import type { FacilityDef, Pack } from '../content/schema'
import { unlocks } from '../content/sectionChecks'
import type { Surface } from '../content/sections'
import { distanceField, distanceSquared, isWalkable, tileCentre, tileIndex, tileOf } from '../core/grid'
import { SCORED, scoredKey } from '../core/scored'
import type { Actor, FacilityState, Point, Tile, World } from '../core/types'
import { laneOf } from './context'
import { lostDrivers } from './drivers'
import { fits } from './movement'
import { lostWants } from './orders'

function newFacility(def: FacilityDef): FacilityState {
  const stock = Object.fromEntries(def.stock.filter((s) => !s.infinite && s.initial > 0).map((s) => [s.item, s.initial]))
  return { id: def.id, unlocked: def.unlocked, slots: def.slots.map(() => 'free'), stock }
}

export function createWorld(pack: Pack, seed: number): World {
  return {
    packId: pack.id,
    seed: seed >>> 0,
    tick: 0,
    rng: seed >>> 0,
    nextId: 1,
    nextSpawnTick: pack.arrivals.firstTick,
    wallet: pack.currency.initial,
    ledger: [],
    actors: [
      {
        id: 'player',
        kind: 'player',
        role: null,
        look: 0,
        pos: tileCentre(pack.player.start),
        facing: { x: 0, y: 1000 },
        dest: null,
        step: null,
        steer: { x: 0, y: 0 },
        carry: {},
        taskId: null,
      },
    ],
    visits: [],
    tasks: [],
    facilities: pack.facilities.map(newFacility),
    queues: Object.fromEntries(pack.queues.map((q) => [q.id, []])),
    zones: [],
    levels: {},
    counters: {},
    goalsDone: [],
    tipsHidden: false,
  }
}

/**
 * Lets a save made before the pack gained a facility or queue keep working. A new facility is open when
 * the player already owns an upgrade that opens it: they could never buy that one again.
 */
export function addMissingContent(world: World, pack: Pack): World {
  const owned = pack.upgrades.filter((u) => world.levels[u.id])
  const added = (def: FacilityDef): FacilityState => ({ ...newFacility(def), unlocked: def.unlocked || owned.some((u) => unlocks(u, def.id)) })
  const missing = pack.facilities.filter((f) => !world.facilities.some((s) => s.id === f.id))
  const queues = Object.fromEntries(pack.queues.map((q) => [q.id, world.queues[q.id] ?? []]))
  return { ...world, facilities: [...world.facilities, ...missing.map(added)], queues }
}

/** Forgets early counts, orders and drivers of visits that are not in the save, and cars nobody is waiting on. */
export function dropLostMarks(world: World, pack: Pack): World {
  const kept = new Set(world.visits.map(scoredKey))
  const lost = new Set([...lostWants(world), ...lostDrivers(world, pack)])
  const counters = Object.fromEntries(
    Object.entries(world.counters).filter(([c]) => !lost.has(c) && (!c.startsWith(SCORED) || kept.has(c))),
  )
  return { ...world, counters }
}

/** Where somebody may be: the tiles of their surface that can be reached from where they come in. */
function groundFor(pack: Pack, zones: readonly string[], surface: Surface, from: Tile) {
  const grid = buildGrid(pack, zones, surface)
  const field = distanceField(grid, from)
  return {
    free: (t: Tile): boolean => isWalkable(grid, t.x, t.y) && field[tileIndex(grid, t)] >= 0,
    /** A steered player whose edge overlaps something solid could never steer away from it. */
    fits: (p: Point): boolean => fits(grid, p),
    /** The nearest such tile. Equally near ones are settled by the lowest index. */
    nearest(p: Point): Point {
      let best = tileCentre(from)
      field.forEach((cost, i) => {
        const centre = tileCentre({ x: i % grid.width, y: Math.floor(i / grid.width) })
        const [d, least] = [distanceSquared(p, centre), distanceSquared(p, best)]
        if (cost >= 0 && (d < least || (d === least && i < tileIndex(grid, tileOf(best))))) best = centre
      })
      return best
    },
  }
}

/** Rescues anyone a save left where the pack now has something solid, or no lane under their wheels. */
export function moveOutOfWalls(world: World, pack: Pack): World {
  const floor = groundFor(pack, world.zones, 'floor', pack.map.entrance)
  const rescue = (a: Actor): Actor => {
    const lane = laneOf(world, pack, a)
    const ground = lane ? groundFor(pack, world.zones, 'lane', lane.start) : floor
    const stuck = !ground.free(tileOf(a.pos)) || (a.kind === 'player' && !ground.fits(a.pos))
    if (stuck) return { ...a, pos: ground.nearest(a.pos), dest: null, step: null }
    const blocked = [a.dest, a.step].some((t) => t && !ground.free(t))
    return blocked ? { ...a, dest: null, step: null } : a
  }
  return { ...world, actors: world.actors.map(rescue) }
}
