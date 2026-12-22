import type { FacilityDef, Pack } from '../content/schema'
import { tileCentre } from '../core/grid'
import type { FacilityState, World } from '../core/types'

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
