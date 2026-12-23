import { describe, expect, it } from 'vitest'
import type { PackInput, RushDef } from '../content/schema'
import { loadPack } from '../content/validate'
import { hashState } from '../core/hash'
import type { SimEvent } from '../core/types'
import { rushArrivals, rushNow, tipFor } from './rush'
import { createSim } from './sim'
import { hire, kit, play, type Kit } from './testKit'
import { lanePackInput, testPackInput } from './testPack'

const EVERY = 300
const WARN = 60
const LASTS = 400

const surge: RushDef = {
  label: 'Surge', icon: 'S', everyTicks: EVERY, warnTicks: WARN, lastTicks: LASTS,
  arrivals: 100, grow: 0, tipPercent: 30, cleanReward: 0, after: { hired: 1 },
}

const withRush = (over: Partial<RushDef> = {}, base: PackInput = testPackInput()): PackInput => ({
  ...base,
  rush: { ...surge, ...over },
})

/** Nobody ever tires of waiting, so no rush can lose anyone. */
const calm = (input: PackInput): PackInput => ({
  ...input,
  archetypes: input.archetypes.map((a) => ({ ...a, patienceTicks: 1_000_000 })),
})

const rushEvents = (events: SimEvent[]) => events.filter((e) => e.type === 'rush')
/** Runs until the next tick to be processed is `tick`. */
const until = (k: Kit, tick: number) => void k.run(tick - k.world().tick)
/** Hires on the first tick, so the first rush is planned for tick `EVERY`. */
const planned = (input: PackInput): Kit => {
  const k = kit(input)
  hire(k)
  return k
}

describe('rushes', () => {
  it('changes nothing at all when the pack has none, or before it is planned', () => {
    for (const base of [testPackInput(), lanePackInput()]) {
      const run = (input: PackInput) =>
        hashState(play(loadPack(input), { ticks: 3000, seed: 3, shoppingList: ['helper', 'annex', 'side'] }))
      expect(run(withRush({ after: { hired: 99 } }, base))).toBe(run(base))
    }
  })

  it('is not planned before every counter in `after` is reached', () => {
    const k = kit(withRush())
    k.run(EVERY * 2)
    expect(k.world().counters['rush.at']).toBeUndefined()
    expect(rushEvents(k.events)).toEqual([])
    const bought = k.world().tick
    hire(k)
    expect(k.world().counters['rush.at']).toBe(bought + EVERY)
  })

  it('warns, starts and ends on exact ticks, telling each once', () => {
    const k = planned(calm(withRush()))
    const pack = loadPack(calm(withRush()))
    const at = EVERY
    const now = () => rushNow(k.world(), pack)
    until(k, at - WARN - 1)
    expect(now()).toEqual({ phase: 'none', ticksLeft: 0 })
    until(k, at - WARN)
    expect(now()).toEqual({ phase: 'soon', ticksLeft: WARN })
    expect(rushEvents(k.events)).toEqual([])
    until(k, at - WARN + 1)
    expect(rushEvents(k.events)).toEqual([{ type: 'rush', phase: 'soon' }])
    until(k, at)
    expect(now()).toEqual({ phase: 'on', ticksLeft: LASTS })
    expect(rushEvents(k.events)).toHaveLength(1)
    until(k, at + 1)
    expect(rushEvents(k.events).at(-1)).toEqual({ type: 'rush', phase: 'on' })
    until(k, at + LASTS - 1)
    expect(now()).toEqual({ phase: 'on', ticksLeft: 1 })
    until(k, at + LASTS)
    expect(now()).toEqual({ phase: 'none', ticksLeft: 0 })
    expect(rushEvents(k.events)).toHaveLength(2)
    until(k, at + LASTS + 1)
    expect(rushEvents(k.events).at(-1)).toEqual({ type: 'rush', phase: 'over' })
    expect(k.world().counters['rush.at']).toBe(at + LASTS + EVERY)
    expect(k.world().counters.rushes).toBe(1)
  })

  it('waits for the crowd it brought before calling a rush clean', () => {
    const k = planned(calm(withRush()))
    const over = EVERY + LASTS
    until(k, over + 1)
    expect(k.world().counters['rushes.clean']).toBeUndefined()
    until(k, over + EVERY - 1)
    expect(rushEvents(k.events).filter((e) => e.phase === 'clean')).toEqual([])
    until(k, over + EVERY)
    expect(rushEvents(k.events).filter((e) => e.phase === 'clean')).toHaveLength(1)
    expect(k.world().counters['rushes.clean']).toBe(1)
    expect(k.world().counters).not.toHaveProperty(['rush.judgeAt'])
  })

  it.each([['during it', EVERY + 1], ['in the line it left behind', EVERY + LASTS + 5]])('is not clean when somebody gave up %s', (_when, at) => {
    const k = planned(withRush())
    until(k, at)
    k.edit((w) => void (w.counters['visits.lost'] = (w.counters['visits.lost'] ?? 0) + 1))
    until(k, EVERY + LASTS + EVERY)
    expect(rushEvents(k.events).map((e) => e.phase)).not.toContain('clean')
    expect(k.world().counters.rushes).toBe(1)
    expect(k.world().counters['rushes.clean']).toBeUndefined()
  })

  it('forgets earlier losses when judging the next rush', () => {
    const k = planned(calm(withRush()))
    k.edit((w) => void (w.counters['visits.lost'] = 5))
    const second = 2 * EVERY + LASTS
    until(k, second + LASTS + EVERY)
    expect(rushEvents(k.events).map((e) => e.phase).filter((x) => x !== 'soon')).toEqual(['on', 'over', 'clean', 'on', 'over', 'clean'])
    expect(k.world().counters).toMatchObject({ rushes: 2, 'rushes.clean': 2, 'rush.at': second + LASTS + EVERY })
  })

  it.each([
    ['before the warning', 100],
    ['while warned', EVERY - 30],
    ['while on', EVERY + 100],
    ['after it ends', EVERY + LASTS + 50],
  ])('carries on the same after being saved and restored %s', (_, at) => {
    const pack = loadPack(withRush())
    const fresh = () => {
      const sim = createSim(pack, 1)
      sim.enqueue({ type: 'buy', upgradeId: 'helper', level: 0 })
      return sim
    }
    const straight = fresh()
    const first = fresh()
    straight.step(at)
    first.step(at)
    const second = createSim(pack, 1)
    second.restore(JSON.parse(JSON.stringify(first.snapshot())))
    const rest = EVERY * 3 - at
    expect(second.step(rest)).toEqual(straight.step(rest))
    expect(second.hash()).toBe(straight.hash())
  })

  it('brings more customers while on, and pulls the next one closer at the start', () => {
    const k = planned(calm(withRush()))
    const pack = loadPack(calm(withRush()))
    until(k, EVERY)
    expect(rushArrivals(k.world(), pack)).toBe(100)
    k.edit((w) => void (w.nextSpawnTick = EVERY + 5000))
    until(k, EVERY + 1)
    expect(k.world().nextSpawnTick).toBe(EVERY + 20)
    until(k, EVERY + 21)
    // The usual gap is 200, halved by the rush, then 75% to 125% of that.
    const gap = k.world().nextSpawnTick - (EVERY + 20)
    expect(gap).toBeGreaterThanOrEqual(75)
    expect(gap).toBeLessThanOrEqual(125)
    until(k, EVERY + LASTS)
    expect(rushArrivals(k.world(), pack)).toBe(0)
  })

  it('leaves a sooner customer where they are', () => {
    const k = planned(withRush())
    until(k, EVERY)
    k.edit((w) => void (w.nextSpawnTick = EVERY + 3))
    until(k, EVERY + 1)
    expect(k.world().nextSpawnTick).toBe(EVERY + 3)
  })

  it('tips each payment made while on, exactly once, rounding up', () => {
    const input = calm(withRush({ lastTicks: 3000 }))
    const events: SimEvent[] = []
    const end = play(loadPack(input), {
      ticks: 3000, shoppingList: ['helper'], onTick: (_, e) => void events.push(...e),
    })
    const tips = end.ledger.filter((e) => e.id.endsWith(':tip'))
    expect(tips.length).toBeGreaterThan(1)
    expect(new Set(tips.map((t) => t.id)).size).toBe(tips.length)
    for (const tip of tips) {
      expect(tip).toMatchObject({ amount: 8, reason: 'Rush tip' })
      expect(end.ledger.filter((e) => `${e.id}:tip` === tip.id)).toMatchObject([{ amount: 24 }])
      expect(tip.tick).toBeGreaterThanOrEqual(EVERY)
    }
    const paid = events.filter((e) => e.type === 'paid')
    expect(paid.map((e) => e.amount)).toEqual(
      paid.map((e) => (tips.some((t) => t.id === `${e.id}:tip`) ? 32 : 24)),
    )
    expect(end.counters.tips).toBe(8 * tips.length)
    expect(end.counters.earned).toBe(paid.reduce((n, e) => n + e.amount, 0))
  })

  it('gives no tip and counts none when calm', () => {
    const input = withRush({ after: { hired: 99 } })
    const end = play(loadPack(input), { ticks: 3000, shoppingList: ['helper'] })
    expect(end.counters.earned).toBeGreaterThan(0)
    expect(end.counters.tips).toBeUndefined()
    expect(tipFor(end, loadPack(input), 24)).toBe(0)
  })
})

describe('rushes that grow', () => {
  const arrivals = (over: Partial<RushDef>, rushes: number) => {
    const input = calm(withRush())
    input.rush = { ...input.rush!, ...over }
    const pack = loadPack(input)
    const k = planned(input)
    until(k, EVERY)
    const world = structuredClone(k.world())
    world.counters.rushes = rushes
    return rushArrivals(world, pack)
  }
  it('start small and get bigger each time, up to the full size', () => {
    const over = { arrivals: 400, first: 100, grow: 120 }
    expect([0, 1, 2, 3, 9].map((n) => arrivals(over, n))).toEqual([100, 220, 340, 400, 400])
  })
  it('are full size from the start unless the pack says otherwise', () => {
    expect([0, 5].map((n) => arrivals({ arrivals: 400 }, n))).toEqual([400, 400])
  })
})
