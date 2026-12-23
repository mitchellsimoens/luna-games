// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { lostFromSave, playAtPace, share } from '../../../../tests/packs/pace'
import { TICKS_PER_SECOND } from '../../../engines/business-sim/headless'
import { loadCornerCafe, samplePlan } from './pack'

const pack = loadCornerCafe()
const MINUTE = 60 * TICKS_PER_SECOND

describe('the pace for a child', () => {
  it('turns a few away, and in a rush working loses at most half of those lost by standing still', () => {
    const { first, full, hired } = playAtPace(pack, samplePlan, { seeds: 4, minutes: 36 })
    for (const [name, x] of Object.entries({ first, full })) {
      expect(share(x.calm), `${name} calm`).toBeGreaterThan(0.01)
      expect(share(x.calm), `${name} calm`).toBeLessThan(0.1)
      expect(share(x.working), `${name} working`).toBeLessThan(0.12)
      expect(share(x.working), `${name} working`).toBeLessThanOrEqual(share(x.idle) / 2)
      expect(x.working.happy, `${name} happy`).toBeGreaterThan(1.2 * x.idle.happy)
    }
    for (const at of hired) expect(at).toBeLessThan(7 * MINUTE)
  }, 120_000)

  it.each(['t7200', 'busy', 'mid-visit', 't16800'])('stays fair to somebody who goes on with the save "%s"', (name) => {
    expect(lostFromSave(pack, name, samplePlan), 'buying').toBeLessThan(0.07)
    expect(lostFromSave(pack, name, []), 'buying nothing').toBeLessThan(0.12)
  }, 60_000)

  it('brings the biggest crowds only to somebody who asked for them, with a whole team', () => {
    const paper = pack.upgrades.find((u) => u.id === 'newspaper')!
    expect(paper.requires).toMatchObject({ upgrades: ['dining'], counters: { hired: 5 } })
  })
})
