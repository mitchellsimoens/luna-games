import { checkInvariants, createSim, loadPack, nextCommands, type Pack, type PackInput, type SimEvent, type World } from '../../src/engines/business-sim/headless'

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

/** The game with money to spend from the start, and no wait for happy customers before anything is sold. */
export function wealthy(input: PackInput): Pack {
  const upgrades = input.upgrades!.map((u) => ({ ...u, requires: { ...u.requires, counters: {} } }))
  return loadPack({ ...input, currency: { ...input.currency, initial: 9000 }, upgrades })
}

/** Lost, as a share of everybody who came and went between two moments. */
export function lostShare(from: World[], to: World[]): number {
  const more = (counter: string) => to.reduce((n, w, i) => n + count(w, counter) - count(from[i], counter), 0)
  const [lost, done] = [more('visits.lost'), more('visits.done')]
  if (done <= 50) throw new Error(`only ${done} visits, too few to say anything`)
  return lost / (lost + done)
}
