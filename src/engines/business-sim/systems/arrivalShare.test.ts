import { describe, expect, it } from 'vitest'
import type { PackInput } from '../content/schema'
import { hashState } from '../core/hash'
import { loadPack } from '../content/validate'
import { kit, play } from './testKit'
import { lanePackInput } from './testPack'

const EVERY = 1000
const CLOCK = 'nextSpawn.rider'

/** How long after a rider comes the next one is due, when upgrades bring ten times as many customers. */
function gap(share?: number): number {
  const input: PackInput = lanePackInput()
  input.arrivals.firstTick = 1_000_000
  input.archetypes[1].arrivals = { everyTicks: EVERY, max: 5, ...(share === undefined ? {} : { share }) }
  input.upgrades!.find((u) => u.id === 'side')!.effects.push({ kind: 'stat', stat: 'arrivals', add: 900 })
  const k = kit(input)
  k.sim.enqueue({ type: 'buy', upgradeId: 'side', level: 0 })
  for (let i = 0; i < 300; i++) {
    k.run(1)
    const w = k.world()
    if (w.visits.some((v) => v.archetype === 'rider')) return w.counters[CLOCK] - w.tick
  }
  throw new Error('nobody came')
}

describe('how much of the arrivals bonus reaches customers with a clock of their own', () => {
  it('is all of it unless the pack says otherwise', () => {
    expect(gap()).toBeLessThanOrEqual(125)
    expect(gap(100)).toBe(gap())
  })

  it('is only the share a pack gives', () => {
    // 10% of 900 is 90, so a little under twice as often.
    expect(gap(10)).toBeGreaterThanOrEqual(394)
    expect(gap(10)).toBeLessThanOrEqual(658)
  })

  it('can be nothing', () => {
    expect(gap(0)).toBeGreaterThanOrEqual(750)
  })

  it('leaves a game that does not use it exactly as it was', () => {
    const run = (share?: number) => {
      const input = lanePackInput()
      const own = input.archetypes[1].arrivals!
      input.archetypes[1].arrivals = share === undefined ? own : { ...own, share }
      return hashState(play(loadPack(input), { ticks: 3000, seed: 4, shoppingList: ['side', 'helper'] }))
    }
    expect(run(100)).toBe(run())
  })
})
