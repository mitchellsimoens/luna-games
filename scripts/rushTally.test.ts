import { describe, expect, it } from 'vitest'
import { loadPack } from '../src/engines/business-sim/headless'
import { testPackInput } from '../src/engines/business-sim/systems/testPack'
import { createSim } from '../src/engines/business-sim/systems/sim'
import { rushTally } from './rushTally'

const pack = loadPack({
  ...testPackInput(),
  rush: { label: 'Surge', icon: 'S', everyTicks: 100, warnTicks: 10, lastTicks: 100, arrivals: 100, tipPercent: 30 },
})

/** The world as the script sees it: just after `tick` was processed. */
const after = (tick: number, done: number, lost: number) => ({
  ...createSim(pack, 1).snapshot(),
  tick: tick + 1,
  counters: { 'rush.at': 100, 'visits.done': done, 'visits.lost': lost, rushes: 2 },
})

describe('rushTally', () => {
  it('shares out who was done and who was lost by the phase their visit ended in', () => {
    const tally = rushTally(pack)
    tally.tick(after(98, 3, 1))
    tally.tick(after(99, 3, 1))
    tally.tick(after(100, 4, 2))
    tally.tick(after(199, 6, 2))
    expect(tally.result()).toEqual({ rushes: 2, rushLostPercent: 25, calmLostPercent: 25 })
  })

  it('reports nothing for a pack without rushes', () => {
    const tally = rushTally(loadPack(testPackInput()))
    tally.tick(after(100, 4, 2))
    expect(tally.result()).toEqual({})
  })
})
