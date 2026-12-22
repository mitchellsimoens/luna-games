// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { count, run } from '../../../../tests/packs/run'
import { standAside } from '../../../../tests/packs/standAside'
import { saveFile, type SavedGame } from '../../../../tests/saves/files'
import {
  createSim,
  loadPack,
  parseWorld,
  soak,
  TICKS_PER_SECOND,
  type Pack,
  type PackInput,
  type SimEvent,
  type World,
} from '../../../engines/business-sim/headless'
import { cornerCafeInput, loadCornerCafe, samplePlan } from './pack'

const pack = loadCornerCafe()
const MINUTE = 60 * TICKS_PER_SECOND
const NEVER = 1_000_000
const TEAM = ['barista', 'cashier', 'server']

const cars = (w: World) => w.visits.filter((v) => v.archetype === 'driver')
const atWindow = (w: World) => cars(w).find((v) => v.slot)
const paidByCars = (events: SimEvent[]) => events.filter((e) => e.type === 'paid' && /:car-/.test(e.id))
const drinksMade = (w: World) =>
  ['coffee', 'cocoa'].reduce((n, d) => n + w.facilities.reduce((m, f) => m + (f.stock[d] ?? 0), 0) + w.actors.reduce((m, a) => m + (a.carry[d] ?? 0), 0), 0)

/** The café with money to spend, where anything can be bought at once and in any order. */
function cafe({ walkIns = true } = {}): Pack {
  const input = structuredClone(cornerCafeInput) as PackInput
  input.currency.initial = 9000
  if (!walkIns) input.arrivals.firstTick = NEVER
  input.upgrades = input.upgrades!.map((u) => ({ ...u, requires: {} }))
  return loadPack(input)
}
/** Lost, as a share of everybody who came and went between two moments. */
function lostShare(from: World[], to: World[]): number {
  const more = (counter: string) => to.reduce((n, w, i) => n + count(w, counter) - count(from[i], counter), 0)
  const [lost, done] = [more('visits.lost'), more('visits.done')]
  expect(done).toBeGreaterThan(50)
  return lost / (lost + done)
}

const upgrade = pack.upgrades.find((u) => u.id === 'driveThru')!

describe('the drive-thru', () => {
  it('is a section of its own off the kitchen, sold with its window', () => {
    expect(upgrade.effects).toContainEqual({ kind: 'openZone', zone: 'driveThru' })
    expect(upgrade.effects).toContainEqual({ kind: 'unlockFacility', facility: 'window' })
    const window = pack.facilities.find((f) => f.id === 'window')!
    expect(window.slots).toHaveLength(1)
  })
  it('has goals for opening it and for ten cars', () => {
    expect(pack.goals.find((g) => g.id === 'driveThru')).toMatchObject({ counter: 'buy.driveThru', target: 1 })
    expect(pack.goals.find((g) => g.id === 'cars10')).toMatchObject({ target: 10 })
  })
  it('counts only cars that were served toward the ten', () => {
    const p = cafe()
    const { counter } = pack.goals.find((g) => g.id === 'cars10')!
    let served = 0
    const w = run({ p, ticks: 10 * MINUTE, buy: ['driveThru', 'shoes', 'server'], onTick: (_w, _b, events) => void (served += paidByCars(events).length) })
    expect(served).toBeGreaterThan(5)
    expect(count(w, 'visits.done')).toBeGreaterThan(served)
    expect(count(w, counter)).toBe(served)
  })
  it('has no cars until it is open, and one soon after', () => {
    const p = cafe()
    const closed = run({ p, ticks: 5 * MINUTE, onTick: (w) => expect(cars(w)).toEqual([]) })
    const w = run({ p, from: closed, ticks: 10 * TICKS_PER_SECOND, buy: ['driveThru'], until: (now) => cars(now).length > 0 })
    expect(cars(w)).toHaveLength(1)
  })
  it('serves one car while at most three wait', () => {
    const w = run({
      p: cafe({ walkIns: false }), ticks: 6 * MINUTE, buy: ['driveThru', 'sign', 'sign', 'tables', 'dining'], works: false,
      onTick(now) {
        expect(now.queues.cars.length).toBeLessThanOrEqual(3)
        expect(cars(now).filter((v) => v.slot).length).toBeLessThanOrEqual(1)
      },
    })
    expect(w.queues.cars).toHaveLength(3)
  })
})

describe('a car', () => {
  it('orders at the window, has its drink made at a machine and carried over, pays once and drives off', () => {
    const p = cafe({ walkIns: false })
    const jobs: string[] = []
    const paid: SimEvent[] = []
    run({
      p, ticks: 2 * MINUTE, buy: ['driveThru'], until: () => paid.length > 0,
      onTick(_w, _b, events) {
        for (const e of events) if (e.type === 'taskDone') jobs.push(`${e.defId} at ${e.facilityId}`)
        paid.push(...paidByCars(events))
      },
    })
    expect(jobs).toHaveLength(3)
    expect(jobs[0]).toBe('takeOrder at window')
    expect(jobs[1]).toMatch(/^make-(coffee|cocoa) at machine1$/)
    expect(jobs[2]).toBe(`serve-${jobs[1].slice(5).split(' ')[0]} at window`)
    expect(paid).toHaveLength(1)
  })
  it('pays a little more than somebody who walks in for the same drink', () => {
    const { stages } = pack.archetypes.find((a) => a.id === 'driver')!
    const walkIn = pack.archetypes.find((a) => a.id === 'commuter')!.stages
    for (const drink of ['coffee', 'cocoa']) {
      const pay = [stages.find((s) => s.id === `car-${drink}-pay`), walkIn.find((s) => s.id === `go-${drink}-pay`)]
      const [car, takeaway] = pay.map((s) => (s?.kind === 'settle' ? s.amount : NaN))
      expect(car).toBeGreaterThan(takeaway)
      expect(car).toBeLessThanOrEqual(takeaway + 5)
    }
  })
  it('gives up only at the window. Its drink is thrown away and the next one moves up', () => {
    const p = cafe({ walkIns: false })
    // The player takes the order and makes the drink, but nobody brings it.
    const made = run({ p, ticks: 3 * MINUTE, buy: ['driveThru', 'sign', 'sign', 'dining'], until: (w) => drinksMade(w) === 1 })
    const first = atWindow(made)!
    let line: string[] = []
    const events: SimEvent[] = []
    const gone = run({
      p, from: standAside(p, made), ticks: 5 * MINUTE, works: false,
      until: () => events.some((e) => e.type === 'gaveUp'),
      onTick(w, before, more) {
        events.push(...more)
        line = before.queues.cars
        for (const v of cars(w)) if (v.queueId) expect(v.patience).toBe(v.maxPatience)
      },
    })
    expect(events.flatMap((e) => (e.type === 'gaveUp' ? [e.visitId] : []))).toEqual([first.id])
    expect(events.filter((e) => e.type === 'wasted')).toHaveLength(1)
    expect(drinksMade(gone)).toBe(0)
    expect(count(gone, 'visits.lost')).toBe(1)
    expect(line.length).toBeGreaterThan(0)
    const next = run({ p, from: gone, ticks: 10 * TICKS_PER_SECOND, works: false })
    expect(atWindow(next)!.id).toBe(line[0])
  })
  it('is served by the cashier, the barista and the waitress while the player stands still', () => {
    const p = cafe()
    const start = run({ p, ticks: MINUTE, buy: [...TEAM, 'driveThru'] })
    const role = (w: World, id: string | null) => w.actors.find((a) => a.id === id)?.role ?? 'nobody'
    const did: Record<string, Set<string>> = { takeOrder: new Set(), make: new Set(), serve: new Set() }
    run({
      p, from: standAside(p, start), ticks: 4 * MINUTE, works: false,
      onTick(_w, before, events) {
        for (const e of events) {
          if (e.type !== 'taskDone') continue
          const { ownerId, visitId } = before.tasks.find((t) => t.id === e.taskId)!
          if (cars(before).some((v) => v.id === visitId)) did[e.defId.split('-')[0]].add(role(before, ownerId))
        }
      },
    })
    expect([...did.takeOrder]).toEqual(['cashier'])
    expect([...did.make]).toEqual(['barista'])
    expect([...did.serve]).toEqual(['server'])
  })
})

describe('buying the drive-thru', () => {
  it('brings cars on top of the people who walk in, not instead of them', () => {
    const p = cafe()
    const came = { without: 0, with: 0 }
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const from = run({ p, seed, ticks: 2 * MINUTE, buy: samplePlan.filter((id) => id !== 'driveThru') })
      for (const [key, buy] of [['without', []], ['with', ['driveThru']]] as const) {
        let drivers = 0
        const end = run({
          p, from, seed, ticks: 10 * MINUTE, buy: [...buy],
          onTick(w, _b, events) {
            for (const e of events) {
              if (e.type !== 'arrived') continue
              if (w.visits.find((v) => v.id === e.visitId)!.archetype === 'driver') drivers++
              else came[key]++
            }
          },
        })
        expect(end.zones.includes('driveThru'), `${key}, seed ${seed}`).toBe(key === 'with')
        if (key === 'with') expect(drivers, `drivers, seed ${seed}`).toBeGreaterThan(5)
        else expect(drivers).toBe(0)
      }
    }
    expect(came.without).toBeGreaterThan(400)
    expect(came.with / came.without).toBeGreaterThan(0.95)
  }, 60_000)

  it('waits until there is one of each helper, and then a player with only those can cope with a busy café', () => {
    expect([...upgrade.requires.upgrades].sort()).toEqual([...TEAM].sort())
    const p = cafe()
    // Everything that brings more people in, and no second helpers.
    const buy = ['shoes', 'sign', 'sign', 'tables', 'dining', 'machine2', ...upgrade.requires.upgrades, 'driveThru']
    const start = [1, 2, 3, 4, 5, 6].map((seed) => run({ p, seed, ticks: 60, buy }))
    for (const w of start) {
      expect(w.counters).toMatchObject({ bought: buy.length, hired: TEAM.length })
      expect(w.zones).toContain('driveThru')
    }
    const end = start.map((from, i) => run({ p, from, seed: i + 1, ticks: 10 * MINUTE }))
    expect(lostShare(start, end)).toBeLessThan(0.05)
  }, 60_000)

  it.each(['t2400', 'busy', 'mid-visit'])('in the middle of the visits saved in "%s" lets every one of them finish', (name) => {
    const { world } = JSON.parse(readFileSync(saveFile(pack.id, name), 'utf8')) as SavedGame
    const p = cafe()
    const here = world.visits.map((v) => v.id)
    const w = run({ p, from: parseWorld({ ...world, wallet: 5000 }, p), seed: world.seed, ticks: 6 * MINUTE, buy: ['driveThru'] })
    expect(w.zones).toContain('driveThru')
    expect(w.visits.filter((v) => here.includes(v.id))).toEqual([])
    expect(count(w, 'task.takeOrder')).toBeGreaterThan(count(world, 'task.takeOrder'))
  })
})

describe('enough helpers', () => {
  it('a second barista and a second waitress can be hired, also in a save that already has one', () => {
    const { world } = JSON.parse(readFileSync(saveFile(pack.id, 't16800'), 'utf8')) as SavedGame
    const staff = (w: World) => ['barista', 'server'].map((role) => w.actors.filter((a) => a.role === role).length)
    const from = parseWorld({ ...world, wallet: 5000 }, pack)
    expect(staff(from)).toEqual([1, 1])
    expect(staff(run({ p: pack, from, ticks: 20, buy: ['barista', 'server'] }))).toEqual([2, 2])
  })

  it('with everything open and everyone hired, fewer than 5% of customers are lost while the player stands still', () => {
    const p = cafe()
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8]
    const start = seeds.map((seed) => {
      const w = soak(p, { seed, ticks: 5 * MINUTE, policy: { shoppingList: samplePlan, works: true } })
      expect(w.counters.bought).toBe(samplePlan.length)
      return standAside(p, w)
    })
    const end = start.map((from, i) => run({ p, from, seed: seeds[i], ticks: 10 * MINUTE, works: false }))
    end.forEach((w, i) => expect(count(w, 'visits.done.driver'), `seed ${seeds[i]}`).toBeGreaterThan(count(start[i], 'visits.done.driver')))
    expect(lostShare(start, end)).toBeLessThan(0.05)
  }, 60_000)

  it('buys everything within 30 minutes of play, and loses fewer than 5% in 40', () => {
    const sim = createSim(pack, 3)
    const start = sim.snapshot()
    let allBought = Infinity
    const end = soak(pack, {
      seed: 3, ticks: 40 * MINUTE, policy: { shoppingList: samplePlan, works: true },
      onTick: (w) => void (w.counters.bought === samplePlan.length && (allBought = Math.min(allBought, w.tick))),
    })
    expect(allBought).toBeLessThan(30 * MINUTE)
    expect(new Set(samplePlan)).toEqual(new Set(pack.upgrades.map((u) => u.id)))
    expect(lostShare([start], [end])).toBeLessThan(0.05)
  }, 60_000)
})
