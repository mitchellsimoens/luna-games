import { describe, expect, it } from 'vitest'
import { loadPack, soak, TICKS_PER_SECOND, type Pack, type PackInput } from '../../src/engines/business-sim/headless'
import { inOrder, ORDERS } from '../../scripts/orders'

const THREE_MINUTES = 3 * 60 * TICKS_PER_SECOND

/** Prices are a twentieth and nothing waits for happy customers, so three minutes see the whole building bought. */
function hurried(input: PackInput, wallet = input.currency.initial): Pack {
  const upgrades = input.upgrades!.map((u) => ({
    ...u,
    costs: u.costs.map((c) => Math.ceil(c / 20)),
    requires: { upgrades: u.requires?.upgrades ?? [] },
  }))
  return loadPack({ ...input, currency: { ...input.currency, initial: wallet }, upgrades })
}

/**
 * 100 seeded sessions, checking every rule on every tick. Each seed takes the next buying order, every third
 * is a rush, and in every fifth the player does nothing: 60 different combinations before one repeats.
 */
export function describeSoak(input: PackInput, plan: readonly string[]): void {
  const real = loadPack(input)
  const quick = hurried(input)
  // A player who does nothing earns nothing, so here the money is there from the start.
  const rich = hurried(input, 1000)

  function session(seed: number): void {
    const works = seed % 5 !== 0
    const order = ORDERS[seed % ORDERS.length]
    const pack = order === 'sample' ? real : works ? quick : rich
    const everyTicks = seed % 3 === 0 ? 60 : pack.arrivals.everyTicks
    const world = soak({ ...pack, arrivals: { ...pack.arrivals, everyTicks } }, {
      seed, ticks: THREE_MINUTES, policy: { shoppingList: inOrder(pack, plan, order), works },
    })
    const run = `seed ${seed}, ${order}`
    if (order !== 'sample') expect(world.zones, run).toHaveLength(pack.map.sections.length)
    expect(world.tasks.length, run).toBeLessThan(40)
    expect(JSON.stringify(world).length, run).toBeLessThan(100_000)
  }

  describe('T22 100 seeded sessions', () => {
    it.each(Array.from({ length: 10 }, (_, i) => i * 10 + 1))('seeds from %i break no rules', (from) => {
      for (let seed = from; seed < from + 10; seed++) session(seed)
    }, 60_000)
  })
}
