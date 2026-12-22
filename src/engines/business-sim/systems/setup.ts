import { buildGrid } from '../content/packGrid'
import type { FacilityDef, Pack } from '../content/schema'
import { distanceField, distanceSquared, isWalkable, tileCentre, tileIndex, tileOf } from '../core/grid'
import type { Actor, FacilityState, Point, Tile, World } from '../core/types'
import { fits } from './movement'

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

/** Lets a save made before the pack gained a facility or queue keep working. */
export function addMissingContent(world: World, pack: Pack): World {
  const missing = pack.facilities.filter((f) => !world.facilities.some((s) => s.id === f.id))
  const queues = Object.fromEntries(pack.queues.map((q) => [q.id, world.queues[q.id] ?? []]))
  return { ...world, facilities: [...world.facilities, ...missing.map(newFacility)], queues }
}

/**
 * Rescues anyone a save left where the pack now has something solid. They go to the nearest tile
 * that can be reached from the entrance; equally near tiles are settled by the lowest index.
 */
export function moveOutOfWalls(world: World, pack: Pack): World {
  const grid = buildGrid(pack, world.zones)
  const field = distanceField(grid, pack.map.entrance)
  const free = (t: Tile) => isWalkable(grid, t.x, t.y) && field[tileIndex(grid, t)] >= 0
  const nearest = (p: Point): Point => {
    let best = tileCentre(pack.map.entrance)
    field.forEach((cost, i) => {
      const centre = tileCentre({ x: i % grid.width, y: Math.floor(i / grid.width) })
      const [d, least] = [distanceSquared(p, centre), distanceSquared(p, best)]
      if (cost >= 0 && (d < least || (d === least && i < tileIndex(grid, tileOf(best))))) best = centre
    })
    return best
  }
  const rescue = (a: Actor): Actor => {
    // A steered player whose edge overlaps something solid could never steer away from it.
    const stuck = !free(tileOf(a.pos)) || (a.kind === 'player' && !fits(grid, a.pos))
    if (stuck) return { ...a, pos: nearest(a.pos), dest: null, step: null }
    const blocked = [a.dest, a.step].some((t) => t && !free(t))
    return blocked ? { ...a, dest: null, step: null } : a
  }
  return { ...world, actors: world.actors.map(rescue) }
}
