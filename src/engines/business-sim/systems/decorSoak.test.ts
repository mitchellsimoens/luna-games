import { describe, expect, it } from 'vitest'
import { loadPack } from '../content/validate'
import { randomInt } from '../core/rng'
import { TICKS_PER_SECOND, type Command, type World } from '../core/types'
import { checkInvariants } from './invariants'
import { nextCommands } from './policy'
import { createSim } from './sim'
import { cashPackInput } from './testCashPack'
import { decorPackInput } from './testDecorPack'

const THREE_MINUTES = 3 * 60 * TICKS_PER_SECOND

/** Rich enough to buy everything, with piles and both spots. */
const pack = loadPack(decorPackInput(cashPackInput()))

function whim(rng: { rng: number }): Command {
  const spot = pack.decorating!.spots[randomInt(rng, 2)]
  if (randomInt(rng, 2) === 0) return { type: 'arrange', spotId: spot.id, layout: randomInt(rng, spot.layouts.length) }
  const partId = spot.parts[randomInt(rng, spot.parts.length)]
  return { type: 'decorate', spotId: spot.id, partId, option: randomInt(rng, pack.decorating!.parts.find((p) => p.id === partId)!.options.length) }
}

function session(seed: number): World {
  const sim = createSim(pack, seed)
  const rng = { rng: seed * 7 + 1 }
  let moved = 0
  for (let tick = 0; tick < THREE_MINUTES; tick++) {
    for (const c of nextCommands(sim.snapshot(), pack, { shoppingList: ['helper', 'annex', 'bay2', 'shoes'], works: true })) sim.enqueue(c)
    if (tick % 40 === 0) sim.enqueue(whim(rng))
    const events = sim.step()
    moved += events.filter((e) => e.type === 'command' && e.ok && e.command.type === 'arrange').length
    const broken = checkInvariants(sim.snapshot(), pack)
    if (broken.length > 0) throw new Error(`seed ${seed}, tick ${sim.snapshot().tick}: ${broken.join('; ')}`)
  }
  expect(moved, `seed ${seed}`).toBeGreaterThan(0)
  return sim.snapshot()
}

describe('decorating and arranging at random', () => {
  it.each([1, 6, 11, 16])('seeds from %i break no rules', (from) => {
    for (let seed = from; seed < from + 5; seed++) {
      const world = session(seed)
      expect(world.counters.decorated).toBeGreaterThan(0)
      expect(world.counters['visits.done'] ?? 0).toBeGreaterThan(0)
    }
  }, 60_000)
})
