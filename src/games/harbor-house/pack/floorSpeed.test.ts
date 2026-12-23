// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createSim, loadPack, nextCommands, TICKS_PER_SECOND, type World } from '../../../engines/business-sim/headless'
import { wealthy } from '../../../../tests/packs/run'
import { harborHouseInput, towerPlan } from './pack'

const pack = wealthy(harborHouseInput)
const flush = { ...pack, currency: { ...pack.currency, initial: 900_000 } }

/** All ten floors, everyone hired, two minutes into a day. */
function tower() {
  const sim = createSim(flush, 1)
  const play = (ticks: number) => {
    for (let i = 0; i < ticks; i++) {
      for (const c of nextCommands(sim.snapshot(), flush, { shoppingList: towerPlan, works: true, paceTicks: 40 })) sim.enqueue(c)
      sim.step()
    }
  }
  play(towerPlan.length + 120 * TICKS_PER_SECOND)
  return { play, world: (): World => sim.snapshot() }
}

describe('all ten floors', () => {
  it('load in under 300 ms', () => {
    // The best of three: the machine may be busy with other tests.
    const times = [1, 2, 3].map(() => {
      const from = performance.now()
      loadPack(harborHouseInput)
      return performance.now() - from
    })
    expect(Math.min(...times)).toBeLessThan(300)
  })

  it('tick in under 4 ms on average, with a save under 200 KB', () => {
    const t = tower()
    expect(t.world().counters.bought).toBe(towerPlan.length)
    const from = performance.now()
    t.play(1200)
    expect((performance.now() - from) / 1200).toBeLessThan(4)
    expect(JSON.stringify(t.world()).length).toBeLessThan(200_000)
  }, 60_000)
})
