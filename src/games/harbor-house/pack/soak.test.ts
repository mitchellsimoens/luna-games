// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { soak } from '../../../engines/business-sim/headless'
import { loadHarborHouse, samplePlan } from './pack'

describe('T22 100 seeded sessions', () => {
  it.each(Array.from({ length: 10 }, (_, i) => i * 10 + 1))('seeds from %i break no rules', (from) => {
    const pack = loadHarborHouse()
    const busy = { ...pack, arrivals: { ...pack.arrivals, everyTicks: 60 } }
    for (let seed = from; seed < from + 10; seed++) {
      const world = soak(seed % 3 === 0 ? busy : pack, {
        seed,
        ticks: 3600,
        policy: { shoppingList: samplePlan, works: seed % 5 !== 0 },
      })
      expect(world.tasks.length).toBeLessThan(40)
      expect(JSON.stringify(world).length).toBeLessThan(100_000)
    }
  }, 60_000)
})
