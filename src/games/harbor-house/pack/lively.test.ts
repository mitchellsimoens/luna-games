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

type Tally = { done: number; lost: number; happy: number }
const tally = (): Tally => ({ done: 0, lost: 0, happy: 0 })
const share = ({ done, lost }: Tally) => lost / Math.max(1, done + lost)
const read = (w: World, key: keyof Tally) => w.counters[`visits.${key}`] ?? 0
const add = (into: Tally, from: World, to: World) => {
  for (const key of ['done', 'lost', 'happy'] as const) into[key] += read(to, key) - read(from, key)
}

const windows = () => ({ calm: tally(), working: tally(), idle: tally() })

/**
 * Plays a few games, in the first ten minutes and once everything is bought. Every rush in those is also
 * played a second time from the same moment by somebody who does nothing.
 */
function play() {
  const [first, full] = [windows(), windows()]
  const hired: number[] = []
  for (let seed = 1; seed <= 6; seed++) {
    let [all, hire] = [false, Infinity]
    let before: World | null = null
    let start: World | null = null
    soak(pack, {
      seed, ticks: 32 * MINUTE, policy: child,
      onTick(w) {
        const open = [w.tick <= 10 * MINUTE ? first : null, all ? full : null].filter((x) => x !== null)
        const on = rushNow({ ...w, tick: w.tick - 1 }, pack).phase === 'on'
        if (before && !on) for (const x of open) add(x.calm, before, w)
        before = structuredClone(w)
        if (w.counters['rush.at'] === w.tick) start = before
        if (start && w.tick === start.counters['rush.at'] + pack.rush!.lastTicks) {
          if (open.length > 0) {
            const idle = run({ p: pack, from: standAside(pack, start), seed, ticks: pack.rush!.lastTicks, works: false })
            for (const x of open) {
              add(x.working, start, w)
              add(x.idle, start, idle)
            }
          }
          start = null
        }
        if (w.counters.hired) hire = Math.min(hire, w.tick)
        all ||= w.counters.bought === samplePlan.length
      },
    })
    expect(all, `everything bought, seed ${seed}`).toBe(true)
    hired.push(hire)
  }
  return { first, full, hired }
}

describe('a full house', () => {
  it('comes once somebody is hired, warns first, brings tips and pays for a clean one', () => {
    expect(pack.rush).toMatchObject({
      label: 'Full house', icon: '🛎️', after: { hired: 1 },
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

  it('turns a few away when calm, and in a full house working loses fewer and pleases more than standing still', () => {
    const { first, full, hired } = play()
    for (const [name, x] of Object.entries({ first, full })) {
      expect(share(x.calm), `${name} calm`).toBeGreaterThan(0.015)
      expect(share(x.calm), `${name} calm`).toBeLessThan(0.11)
      expect(x.working.happy, `${name} happy`).toBeGreaterThan(1.1 * x.idle.happy)
    }
    expect(share(first.working), 'before there is a team').toBeLessThanOrEqual(share(first.idle) / 2)
    // Bathrooms add work and only the player moves the money, so with a full team they matter even more.
    expect(share(full.working), 'with a team').toBeLessThanOrEqual(0.5 * share(full.idle))
    for (const at of hired) expect(at).toBeLessThan(6 * MINUTE)
  }, 120_000)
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
