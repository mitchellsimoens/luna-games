// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { lostFromSave, playAtPace, share } from '../../../../tests/packs/pace'
import { TICKS_PER_SECOND } from '../../../engines/business-sim/headless'
import { loadHarborHouse, samplePlan } from './pack'

const pack = loadHarborHouse()
const SECOND = TICKS_PER_SECOND
const MINUTE = 60 * SECOND
describe('a full house', () => {
  it('comes once there is help with the rooms, warns first, brings tips and pays for a clean one', () => {
    expect(pack.rush).toMatchObject({
      label: 'Full house', icon: '🛎️', after: { 'buy.attendant': 1 },
      everyTicks: 240 * SECOND, warnTicks: 15 * SECOND, tipPercent: 50, cleanReward: 60,
    })
  })

  it('brings day guests, who only nap and pay less', () => {
    const day = pack.archetypes.find((a) => a.id === 'dayGuest')!
    expect(day.rushOnly).toBe(true)
    const nap = day.stages.flatMap((s) => (s.kind === 'wait' ? [s.ticks] : []))[0]
    expect(nap).toBeGreaterThanOrEqual(8 * SECOND)
    expect(nap).toBeLessThanOrEqual(12 * SECOND)
    expect(pack.archetypes.filter((a) => a.rushOnly)).toEqual([day])
  })

  it('has one goal, soon after the first helper, and none that could stop the endless ones', () => {
    const ids = pack.goals.map((g) => g.id)
    expect(ids.indexOf('fullHouse')).toBe(ids.indexOf('hire') + 1)
    expect(pack.goals.find((g) => g.id === 'fullHouse')).toMatchObject({ counter: 'rushes', target: 1 })
    expect(pack.goals.map((g) => g.counter)).not.toContain('rushes.clean')
  })
})

describe('the pace for a child', () => {
  it('keeps every guest patient enough: busy comes from how many there are', () => {
    for (const a of pack.archetypes) expect(a.patienceTicks, a.id).toBeGreaterThanOrEqual(50 * SECOND)
    expect(pack.archetypes.find((a) => a.id === 'explorer')!.patienceTicks).toBeGreaterThanOrEqual(55 * SECOND)
  })

  it('keeps nearly everybody when calm, and in a full house working loses fewer and pleases more than standing still', () => {
    const { first, full, hired } = playAtPace(pack, samplePlan, { seeds: 6, minutes: 32 })
    for (const [name, x] of Object.entries({ first, full })) {
      expect(share(x.calm), `${name} calm`).toBeLessThan(0.11)
      expect(x.working.happy, `${name} happy`).toBeGreaterThan(1.1 * x.idle.happy)
    }
    expect(share(full.calm), 'calm, with every room').toBeGreaterThan(0.01)
    expect(share(first.working), 'before there is a team').toBeLessThanOrEqual(share(first.idle) / 2)
    // Bathrooms add work and only the player moves the money, so with a full team they matter even more.
    expect(share(full.working), 'with a team').toBeLessThanOrEqual(0.5 * share(full.idle))
    for (const at of hired) expect(at).toBeLessThan(6 * MINUTE)
  }, 120_000)

  it.each(['t7200', 'busy', 'mid-visit', 't16800'])('stays fair to somebody who goes on with the save "%s"', (name) => {
    expect(lostFromSave(pack, name, samplePlan)).toBeLessThan(0.12)
  }, 60_000)
})

describe('goals that never run out', () => {
  it('keep their places in the list: a save remembers the running one by its place, so new ones go at the end', () => {
    expect(pack.endlessGoals.map((g) => g.id)).toEqual([
      'moreHappy', 'moreClean', 'moreCheckIns', 'moreCoins', 'moreExplorers', 'moreMeals', 'moreRushes', 'moreTips',
      'moreBaths', 'moreBanking', 'moreBlooms', 'moreSkims', 'moreCars',
    ])
  })

  it('are at least eight different things to do', () => {
    expect(pack.endlessGoals.length).toBeGreaterThanOrEqual(8)
    expect(new Set(pack.endlessGoals.map((g) => g.counter)).size).toBe(pack.endlessGoals.length)
    expect(pack.endlessGoals.map((g) => g.counter)).toEqual(
      expect.arrayContaining(['visits.happy', 'task.cleanRoom', 'task.checkIn', 'earned', 'task.clearTable', 'rushes', 'tips']),
    )
    expect(pack.endlessGoals.find((g) => g.counter === 'task.clearTable')!.needs).toEqual(['restaurant'])
  })
})
