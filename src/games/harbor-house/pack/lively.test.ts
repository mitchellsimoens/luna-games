// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { run } from '../../../../tests/packs/run'
import { standAside } from '../../../../tests/packs/standAside'
import { rushNow, soak, TICKS_PER_SECOND, type World } from '../../../engines/business-sim/headless'
import { loadHarborHouse, samplePlan } from './pack'

const pack = loadHarborHouse()
const SECOND = TICKS_PER_SECOND
const MINUTE = 60 * SECOND
/** Somebody slower than a script: a new job at most every two seconds. */
const child = { shoppingList: samplePlan, works: true, paceTicks: 2 * SECOND }

type Tally = { done: number; lost: number }
const share = ({ done, lost }: Tally) => lost / Math.max(1, done + lost)

/** Plays a few games and counts who came and went, in the first ten minutes and once everything is bought. */
function play() {
  const tally = () => ({ calm: { done: 0, lost: 0 }, rush: { done: 0, lost: 0 } })
  const [first, full] = [tally(), tally()]
  const hired: number[] = []
  let rushes = 0
  for (let seed = 1; seed <= 8; seed++) {
    let [done, lost, all, hire] = [0, 0, false, Infinity]
    const end = soak(pack, {
      seed, ticks: 35 * MINUTE, policy: child,
      onTick(w: World) {
        const into = rushNow({ ...w, tick: w.tick - 1 }, pack).phase === 'on' ? 'rush' : 'calm'
        const [d, l] = [w.counters['visits.done'] ?? 0, w.counters['visits.lost'] ?? 0]
        for (const window of [w.tick <= 10 * MINUTE ? first : null, all ? full : null]) {
          if (!window) continue
          window[into].done += d - done
          window[into].lost += l - lost
        }
        ;[done, lost] = [d, l]
        if (w.counters.hired) hire = Math.min(hire, w.tick)
        all ||= w.counters.bought === samplePlan.length
      },
    })
    expect(all, `everything bought, seed ${seed}`).toBe(true)
    hired.push(hire)
    rushes += end.counters.rushes ?? 0
  }
  return { first, full, hired, rushes }
}

describe('a full house', () => {
  it('comes once somebody is hired, warns first, and brings tips', () => {
    expect(pack.rush).toMatchObject({
      label: 'Full house', icon: '🛎️', after: { hired: 1 },
      everyTicks: 240 * SECOND, warnTicks: 15 * SECOND, tipPercent: 50,
    })
  })

  it('has a goal soon after the first helper, and one for keeping everybody happy', () => {
    const ids = pack.goals.map((g) => g.id)
    expect(ids.indexOf('fullHouse')).toBe(ids.indexOf('hire') + 1)
    expect(pack.goals.find((g) => g.id === 'fullHouse')).toMatchObject({ counter: 'rushes', target: 1 })
    expect(pack.goals.find((g) => g.id === 'fullHouseHappy')).toMatchObject({ counter: 'rushes.clean', target: 1 })
  })
})

describe('the pace for a child', () => {
  it('turns a few guests away when calm and more in a full house', () => {
    const { first, full, hired, rushes } = play()
    for (const [name, window] of Object.entries({ first, full })) {
      expect(share(window.calm), `${name} calm`).toBeGreaterThan(0.04)
      expect(share(window.calm), `${name} calm`).toBeLessThan(0.11)
      expect(share(window.rush), `${name} rush`).toBeGreaterThan(0.09)
      expect(share(window.rush), `${name} rush`).toBeLessThan(0.21)
    }
    for (const at of hired) expect(at).toBeLessThan(6 * MINUTE)
    expect(rushes).toBeGreaterThan(20)
  }, 120_000)

  it('can be served, and effort makes a difference: stopping at an early one looks after far fewer', () => {
    const done = { working: 0, still: 0 }
    for (const seed of [1, 2, 3, 4]) {
      const start = soak(pack, { seed, ticks: 6 * MINUTE, policy: child })
      const atRush = { ...start, counters: { ...start.counters, 'rush.at': start.tick + 1 } }
      const served = (from: World, works: boolean) => {
        const end = run({ p: pack, from, seed, ticks: 2 * MINUTE, works })
        return (end.counters['visits.done'] ?? 0) - (from.counters['visits.done'] ?? 0)
      }
      done.working += served(atRush, true)
      done.still += served(standAside(pack, atRush), false)
    }
    expect(done.working).toBeGreaterThan(1.5 * done.still)
  }, 60_000)
})

describe('goals that never run out', () => {
  it('are at least eight different things to do', () => {
    expect(pack.endlessGoals.length).toBeGreaterThanOrEqual(8)
    expect(new Set(pack.endlessGoals.map((g) => g.counter)).size).toBe(pack.endlessGoals.length)
    expect(pack.endlessGoals.map((g) => g.counter)).toEqual(
      expect.arrayContaining(['visits.happy', 'task.cleanRoom', 'task.checkIn', 'earned', 'task.clearTable', 'rushes', 'tips']),
    )
    expect(pack.endlessGoals.find((g) => g.counter === 'task.clearTable')!.needs).toEqual(['restaurant'])
  })
})
