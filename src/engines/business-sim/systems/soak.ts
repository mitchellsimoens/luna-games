import type { Pack } from '../content/schema'
import type { SimEvent, World } from '../core/types'
import { checkInvariants } from './invariants'
import { nextCommands, type Policy } from './policy'
import { createSim } from './sim'

/** Plays a whole session with no browser, checking every rule on every tick. Throws at the first broken one. */
export function soak(
  pack: Pack,
  options: { seed: number; ticks: number; policy: Policy; onTick?: (world: World, events: SimEvent[]) => void },
): World {
  const sim = createSim(pack, options.seed)
  for (let i = 0; i < options.ticks; i++) {
    for (const c of nextCommands(sim.snapshot(), pack, options.policy)) sim.enqueue(c)
    const events = sim.step()
    const world = sim.snapshot()
    const broken = checkInvariants(world, pack)
    if (broken.length > 0) throw new Error(`seed ${options.seed}, tick ${world.tick}: ${broken.join('; ')}`)
    options.onTick?.(world, events)
  }
  return sim.snapshot()
}
