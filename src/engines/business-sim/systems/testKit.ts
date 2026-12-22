import type { PackInput } from '../content/schema'
import { loadPack } from '../content/validate'
import { tileCentre } from '../core/grid'
import type { SimEvent, Tile, World } from '../core/types'
import { checkInvariants } from './invariants'
import { createSim, type Sim } from './sim'

export interface Kit {
  sim: Sim
  events: SimEvent[]
  world(): World
  /** Steps one tick at a time, checking every invariant, until `done` or the limit. */
  run(limit: number, done?: (w: World) => boolean): boolean
  /** Changes the world directly to set a scene. */
  edit(change: (w: World) => void): void
  put(actorId: string, tile: Tile): void
}

export function kit(input: PackInput, seed = 1): Kit {
  const pack = loadPack(input)
  let sim = createSim(pack, seed)
  const events: SimEvent[] = []
  const self: Kit = {
    get sim() {
      return sim
    },
    events,
    world: () => sim.snapshot(),
    run(limit, done) {
      for (let i = 0; i < limit; i++) {
        if (done?.(sim.snapshot())) return true
        events.push(...sim.step())
        const broken = checkInvariants(sim.snapshot(), pack)
        if (broken.length > 0) throw new Error(`tick ${sim.snapshot().tick}: ${broken.join('; ')}`)
      }
      return done?.(sim.snapshot()) ?? true
    },
    edit(change) {
      const next = structuredClone(sim.snapshot())
      change(next)
      sim = createSim(pack, seed, next)
    },
    put(actorId, tile) {
      self.edit((w) => {
        const a = w.actors.find((x) => x.id === actorId)!
        a.pos = tileCentre(tile)
        a.step = null
        a.dest = null
      })
    },
  }
  return self
}

export const hire = (k: Kit): void => {
  k.sim.enqueue({ type: 'buy', upgradeId: 'helper', level: 0 })
  k.run(1)
}
export const openTaskOf = (w: World, defId: string) => w.tasks.find((t) => t.defId === defId)
