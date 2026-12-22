import { checkInvariants, createSim, nextCommands, type Pack, type SimEvent, type World } from '../../src/engines/business-sim/headless'

export const count = (w: World, counter: string): number => w.counters[counter] ?? 0

export interface Run {
  p: Pack
  from?: World
  seed?: number
  ticks: number
  buy?: string[]
  works?: boolean
  onTick?: (w: World, before: World, events: SimEvent[]) => void
  until?: (w: World) => boolean
}
/** Buys the list as soon as it can, in any order, and plays on, checking every rule each tick. */
export function run({ p, from, seed = 1, ticks, buy = [], works = true, onTick, until }: Run): World {
  const sim = createSim(p, seed, from)
  let wanted = [...buy]
  for (let i = 0; i < ticks && !until?.(sim.snapshot()); i++) {
    const before = sim.snapshot()
    if (wanted[0]) sim.enqueue({ type: 'buy', upgradeId: wanted[0], level: before.levels[wanted[0]] ?? 0 })
    for (const c of nextCommands(before, p, { shoppingList: [], works })) sim.enqueue(c)
    const events = sim.step()
    if (events.some((e) => e.type === 'bought')) wanted = wanted.slice(1)
    const broken = checkInvariants(sim.snapshot(), p)
    if (broken.length > 0) throw new Error(`tick ${before.tick}: ${broken.join('; ')}`)
    onTick?.(sim.snapshot(), before, events)
  }
  return sim.snapshot()
}
