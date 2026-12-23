// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { run, wealthy, count } from '../../../../tests/packs/run'
import { placePlayer } from '../../../../tests/packs/standAside'
import { saveFile, type SavedGame } from '../../../../tests/saves/files'
import {
  createSim,
  goalNow,
  parseWorld,
  quote,
  rushNow,
  TICKS_PER_SECOND,
  type Pack,
  type SimEvent,
  type World,
} from '../../../engines/business-sim/headless'
import { cornerCafeInput, loadCornerCafe, samplePlan } from './pack'

const pack = loadCornerCafe()
const SECOND = TICKS_PER_SECOND
const MINUTE = 60 * SECOND
const upgrade = (id: string) => pack.upgrades.find((u) => u.id === id)!
const goal = (id: string) => pack.goals.find((g) => g.id === id)!
const boxers = (w: World) => w.visits.filter((v) => v.archetype === 'boxer')
const packJob = (w: World) => w.tasks.find((t) => t.defId === 'packBox')
/** What a customer ordered, as the save keeps it. */
const wantsOf = (w: World, visitId: string | null): Record<string, number> => {
  const start = `want.${visitId}.`
  return Object.fromEntries(Object.entries(w.counters).filter(([c]) => c.startsWith(start)).map(([c, n]) => [c.slice(start.length), n]))
}
const stockOf = (w: World, id: string, item: string) => w.facilities.find((f) => f.id === id)!.stock[item] ?? 0

/** Everything sold at once, with money to spend. */
const rich = (): Pack => wealthy(cornerCafeInput)

/** Plays until a box is waiting to be packed, with nobody packing it. */
function waitingBox(p = rich(), buy = ['bakery'], seed = 1): World {
  const w = run({ p, seed, ticks: 4 * MINUTE, buy, works: false, until: (now) => !!packJob(now) })
  expect(packJob(w)).toBeDefined()
  return w
}

/** The player stands at the table, takes the job and finishes it. */
function packIt(p: Pack, from: World): { world: World; events: SimEvent[] } {
  const table = p.facilities.find((f) => f.id === 'bakeTable')!
  const sim = createSim(p, 1, placePlayer(from, table.work))
  const task = packJob(from)!
  sim.enqueue({ type: 'goToTask', taskId: task.id })
  const events = sim.step(2)
  sim.enqueue({ type: 'finishTask', taskId: task.id })
  events.push(...sim.step(2))
  return { world: sim.snapshot(), events }
}

describe('the bakery', () => {
  it('is a room below the café, joined by a door that keeps clear of the way in and out', () => {
    const bakery = pack.map.sections.find((s) => s.id === 'bakery')!
    expect(bakery.at).toEqual({ x: 5, y: 11 })
    expect(bakery.rows.map((r) => r.length)).toEqual(Array(7).fill(8))
    const world = bakery.doors[0].tiles.map((t) => ({ x: t.x + bakery.at.x, y: t.y + bakery.at.y }))
    expect(world).toEqual([{ x: 8, y: 11 }, { x: 9, y: 11 }])
    expect(pack.map.doors).toContainEqual({ id: 'bakery', tiles: world })
    expect(bakery.at.x).toBeGreaterThan(pack.map.exit.x)
  })
  it('costs 60 coins after the first customer, and leads the shop', () => {
    expect(pack.upgrades[0]).toMatchObject({ id: 'bakery', label: 'Bakery', costs: [60], requires: { upgrades: [], counters: { 'visits.done': 1 } } })
  })
  it('has its furniture appended, so older saves keep their places', () => {
    const ids = pack.facilities.map((f) => f.id)
    expect(ids.slice(-4)).toEqual(['bakeTable', 'boxCounter', 'lemonade', 'sodaFridge'])
  })
  it('lets nobody in until it is bought', () => {
    run({ ticks: 3 * MINUTE, p: pack, onTick: (w) => expect(boxers(w)).toEqual([]) })
  })

  it('takes an order for 2 to 4 croissants until more is on the menu', () => {
    const p = rich()
    const sizes = new Set<number>()
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const w = waitingBox(p, ['bakery'], seed)
      const wants = wantsOf(w, packJob(w)!.visitId)
      expect(Object.keys(wants)).toEqual(['croissant'])
      sizes.add(wants.croissant)
    }
    for (const n of sizes) expect(n).toBeGreaterThanOrEqual(2)
    expect(Math.max(...sizes)).toBeLessThanOrEqual(4)
  })
  it('asks for muffins and donuts once they are on the menu', () => {
    const p = rich()
    const seen = new Set<string>()
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const w = waitingBox(p, ['bakery', 'muffins', 'donuts'], seed)
      Object.keys(wantsOf(w, packJob(w)!.visitId)).forEach((item) => seen.add(item))
    }
    expect([...seen].sort()).toEqual(['croissant', 'donut', 'muffin'])
  })
  it('keeps a box customer waiting for as long as it takes', () => {
    const p = rich()
    const w = waitingBox(p)
    const visit = boxers(w).find((v) => v.id === packJob(w)!.visitId)!
    const later = run({ p, from: w, ticks: 5 * MINUTE, works: false })
    expect(later.visits.find((v) => v.id === visit.id)?.patience).toBe(visit.patience)
  })
  it('is packed by the player and paid: 10 coins and the price of each treat', () => {
    const p = rich()
    const from = waitingBox(p, ['bakery', 'muffins', 'donuts'])
    const visitId = packJob(from)!.visitId!
    const wants = wantsOf(from, visitId)
    const price: Record<string, number> = { croissant: 6, muffin: 8, donut: 8 }
    const { world, events } = packIt(p, from)
    const amount = Object.entries(wants).reduce((n, [item, qty]) => n + price[item] * qty, 10)
    expect(events.filter((e) => e.type === 'paid' && e.id.includes(visitId))).toEqual([expect.objectContaining({ amount })])
    expect(count(world, 'made')).toBe(Object.values(wants).reduce((a, b) => a + b, 0))
    expect(count(world, 'task.packBox')).toBe(1)
  })
  it('is never packed by a helper, however many are hired', () => {
    const p = rich()
    for (const r of p.roles) expect(r.skills).not.toContain('bake')
    const w = waitingBox(p, ['bakery', 'barista', 'cashier', 'server', 'barista', 'server'])
    const later = run({ p, from: w, ticks: 3 * MINUTE, works: false })
    expect(count(later, 'task.packBox')).toBe(0)
    expect(packJob(later)?.ownerId).toBeNull()
  })
  it('has at most three box customers at once', () => {
    run({
      p: rich(), ticks: 6 * MINUTE, buy: ['bakery'], works: false,
      onTick: (w) => expect(boxers(w).length).toBeLessThanOrEqual(3),
    })
  })
})

describe('the new menu', () => {
  it.each([
    ['muffins', 90, ['bakery'], {}],
    ['donuts', 140, ['bakery'], {}],
    ['lemonade', 120, [], { 'visits.happy': 5 }],
    ['soda', 160, [], { 'visits.happy': 5 }],
  ] as const)('%s cost %i coins', (id, cost, upgrades, counters) => {
    expect(upgrade(id)).toMatchObject({ costs: [cost], requires: { upgrades, counters } })
  })
  it.each([
    ['lemonade', 'lemonade', { x: 9, y: 1 }, 7],
    ['soda', 'sodaFridge', { x: 3, y: 1 }, 8],
  ] as const)('sells %s for its price, and only once bought', (drink, place, at, price) => {
    const def = pack.facilities.find((f) => f.id === place)!
    expect(def).toMatchObject({ at, unlocked: false, stock: [expect.objectContaining({ item: drink, capacity: 6 })] })
    const p = rich()
    const sold = (w: World) => count(w, `task.serve-${drink}`)
    const without = run({ p, ticks: 6 * MINUTE })
    expect(sold(without)).toBe(0)
    const paid: number[] = []
    run({
      p, ticks: 8 * MINUTE, buy: [drink === 'soda' ? 'soda' : 'lemonade'],
      onTick: (_w, _b, events) => events.forEach((e) => e.type === 'paid' && e.id.includes(`:${drink}-pay`) && paid.push(e.amount)),
    })
    expect(paid.length).toBeGreaterThan(0)
    expect(new Set(paid)).toEqual(new Set([price]))
  })
  it.each([['lemonade', 'lemonade'], ['soda', 'sodaFridge']] as const)('runs out of %s and is filled up again', (drink, place) => {
    let low = false
    let refilled = false
    const p = rich()
    run({
      p, ticks: 25 * MINUTE, buy: [drink, 'barista', 'cashier', 'server', 'sign', 'sign'],
      onTick: (w) => {
        const n = stockOf(w, place, drink)
        low ||= n <= 2
        refilled ||= low && n >= 4
      },
      until: () => refilled,
    })
    expect(low).toBe(true)
    expect(refilled).toBe(true)
  }, 30_000)
})

describe('the goals', () => {
  it.each([
    ['bakery', 'buy.bakery', 1],
    ['boxes5', 'task.packBox', 5],
    ['muffins', 'made.muffin', 5],
    ['ice20', 'made', 20],
    ['donuts', 'made.donut', 5],
    ['lemonade', 'task.serve-lemonade', 5],
    ['soda', 'task.serve-soda', 5],
    ['boxes20', 'task.packBox', 20],
    ['rush', 'rushes', 1],
    ['boxes35', 'task.packBox', 35],
    ['ice100', 'made', 100],
    ['rushes5', 'rushes', 5],
  ])('%s counts %s up to %i', (id, counter, target) => {
    expect(goal(id)).toMatchObject({ counter, target })
  })
  it('shows a returning player the bakery straight away', () => {
    const { world } = JSON.parse(readFileSync(saveFile(pack.id, 't16800'), 'utf8')) as SavedGame
    const sim = createSim(pack, world.seed, parseWorld(world, pack))
    sim.step()
    expect(goalNow(sim.snapshot(), pack)!.label).toMatch(/bakery/i)
  })
  it('keeps the endless goals in their places: a save remembers the running one by its place, so new ones go at the end', () => {
    expect(pack.endlessGoals.map((g) => g.id)).toEqual([
      'boxes', 'icing', 'muffinBoxes', 'donutBoxes', 'smiles', 'clearing', 'cars', 'coins', 'pouring', 'fizz', 'rushing',
    ])
  })
  it('never runs out: at least 8 kinds, cars only with the drive-thru', () => {
    expect(pack.endlessGoals.length).toBeGreaterThanOrEqual(8)
    expect(pack.endlessGoals.find((g) => g.counter === 'visits.done.driver')!.needs).toEqual(['driveThru'])
    for (const counter of ['task.packBox', 'made', 'visits.happy', 'task.clearTable', 'earned'])
      expect(pack.endlessGoals.map((g) => g.counter)).toContain(counter)
  })
  it('explains the first box, once there is a bakery', () => {
    expect(pack.tips.find((t) => t.counter === 'task.packBox')).toMatchObject({ until: 1, facility: 'bakeTable' })
  })
})

describe('the morning rush', () => {
  it('is the one asked for', () => {
    expect(pack.rush).toMatchObject({
      label: 'Morning rush', icon: '☕', warnTicks: 15 * SECOND, lastTicks: 75 * SECOND, tipPercent: 50, arrivals: 500, after: { hired: 1 },
    })
  })
  it('tips half of the whole price of a box, treats included', () => {
    const p = rich()
    const from = waitingBox(p, ['bakery', 'barista'])
    const rushing = { ...from, counters: { ...from.counters, 'rush.at': from.tick } }
    expect(rushNow(rushing, p).phase).toBe('on')
    const visitId = packJob(from)!.visitId!
    const full = 10 + 6 * wantsOf(from, visitId).croissant
    const { events } = packIt(p, rushing)
    expect(events.filter((e) => e.type === 'paid' && e.id.includes(visitId))).toEqual([
      expect.objectContaining({ amount: full + Math.ceil(full / 2) }),
    ])
  })
})

describe('a save with everything from before', () => {
  it('keeps its coins, and can buy and use the bakery', () => {
    const { world: saved } = JSON.parse(readFileSync(saveFile(pack.id, 't16800'), 'utf8')) as SavedGame
    const added = ['bakery', 'muffins', 'donuts', 'lemonade', 'soda']
    const wanted = samplePlan.filter((id) => !added.includes(id))
    const missing = wanted.filter((id, i) => wanted.slice(0, i).filter((x) => x === id).length >= (saved.levels[id] ?? 0))
    const p = rich()
    const full = run({ p, from: { ...parseWorld(saved, p), wallet: 9000 }, ticks: MINUTE, buy: missing })
    expect(count(full, 'bought')).toBe(wanted.length)
    const owned = { ...full, wallet: 4321 }
    const again = parseWorld(JSON.parse(JSON.stringify(owned)), pack)
    expect(again.wallet).toBe(4321)
    expect(quote(again, pack, 'bakery')!.problem).toBeNull()
    const end = run({ p: pack, from: again, ticks: 5 * MINUTE, buy: ['bakery'] })
    expect(end.zones).toContain('bakery')
    expect(count(end, 'task.packBox')).toBeGreaterThan(0)
  }, 30_000)
})
