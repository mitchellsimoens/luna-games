// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { standAside } from '../../../../tests/packs/standAside'
import { saveFile, type SavedGame } from '../../../../tests/saves/files'
import {
  checkInvariants,
  createSim,
  loadPack,
  nextCommands,
  parseWorld,
  soak,
  TICKS_PER_SECOND,
  type Pack,
  type PackInput,
  type SimEvent,
  type World,
} from '../../../engines/business-sim/headless'
import { harborHouseInput, loadHarborHouse, samplePlan } from './pack'

const pack = loadHarborHouse()
const MINUTE = 60 * TICKS_PER_SECOND
const DISHES = ['spaghetti', 'pancakes']
const TABLES = ['diner1', 'diner2', 'diner3', 'diner4']

const stageOf = (p: Pack, v: World['visits'][number]) => p.archetypes.find((a) => a.id === v.archetype)!.stages[v.stage]?.id ?? ''
const isEating = (p: Pack, v: World['visits'][number]) => v.status === 'active' && stageOf(p, v).startsWith('eat-')
const count = (w: World, counter: string) => w.counters[counter] ?? 0
const tables = (w: World) => w.facilities.filter((f) => TABLES.includes(f.id)).flatMap((f) => f.slots)
const mealPay = (events: SimEvent[]) => events.filter((e) => e.type === 'paid' && /:eat-/.test(e.id))

/** The hotel with money to spend, and nothing to earn before it may be. `everyoneEats` leaves out the choice to go home while there is a table. */
function hotel({ everyoneEats = false, gap = 17 * TICKS_PER_SECOND } = {}): Pack {
  const input = structuredClone(harborHouseInput) as PackInput
  input.currency.initial = 5000
  input.arrivals.everyTicks = gap
  input.upgrades = input.upgrades!.map((u) => ({ ...u, requires: { ...u.requires, counters: {} } }))
  if (everyoneEats)
    for (const s of input.archetypes.flatMap((a) => a.stages))
      if (s.kind === 'choose') s.options = s.options.map((o) => (o.whileFree ? { ...o, weight: 1_000_000 } : o))
  return loadPack(input)
}

interface Run {
  p: Pack
  from?: World
  seed?: number
  ticks: number
  buy?: string[]
  works?: boolean
  onTick?: (w: World, before: World, events: SimEvent[]) => void
  until?: (w: World) => boolean
}
/** Buys the list as soon as it can, in any order, and plays on, checking every rule each tick. */
function run({ p, from, seed = 1, ticks, buy = [], works = true, onTick, until }: Run): World {
  const sim = createSim(p, seed, from)
  let wanted = [...buy]
  for (let i = 0; i < ticks && !until?.(sim.snapshot()); i++) {
    const before = sim.snapshot()
    if (wanted[0]) sim.enqueue({ type: 'buy', upgradeId: wanted[0], level: before.levels[wanted[0]] ?? 0 })
    for (const c of nextCommands(before, p, { shoppingList: [], works })) sim.enqueue(c)
    const events = sim.step()
    if (events.some((e) => e.type === 'bought')) wanted = wanted.slice(1)
    const broken = checkInvariants(sim.snapshot(), p)
    if (broken.length > 0) throw new Error(`tick ${before.tick}: ${broken.join('; ')}`)
    onTick?.(sim.snapshot(), before, events)
  }
  return sim.snapshot()
}

describe('the restaurant', () => {
  const upgrade = (id: string) => pack.upgrades.find((u) => u.id === id)!

  it('is a section of its own off the lobby, sold with everything a meal needs', () => {
    const { requires, effects } = upgrade('restaurant')
    expect(requires.upgrades).toEqual([])
    expect(effects).toContainEqual({ kind: 'openZone', zone: 'restaurant' })
    const opened = effects.flatMap((e) => (e.kind === 'unlockFacility' ? [e.facility] : []))
    expect(opened.sort()).toEqual([...TABLES, 'pass', 'stove'].sort())
  })
  it('serves two dishes with different pictures, made to order from nothing', () => {
    const dishes = pack.items.filter((i) => i.madeToOrder)
    expect(dishes.map((d) => d.id)).toEqual(DISHES)
    expect(new Set(dishes.map((d) => d.icon)).size).toBe(2)
    for (const d of DISHES) expect(pack.tasks.find((t) => t.id === `cook-${d}`)!.needs).toEqual([])
  })
  it('is not visited while it is closed', () => {
    const w = run({ p: hotel(), ticks: 8 * MINUTE, buy: ['room3'], onTick: (now) => expect(now.visits.some((v) => isEating(pack, v))).toBe(false) })
    expect(count(w, 'visits.done')).toBeGreaterThan(5)
    expect(count(w, 'visits.leftEarly')).toBe(0)
  })
  it('tempts about half of the guests who check out while there is a table', () => {
    const p = hotel({ gap: 6 * TICKS_PER_SECOND })
    let [choices, meals] = [0, 0]
    const dishes = new Set<string>()
    for (let seed = 1; seed <= 10 && choices < 200; seed++)
      run({
        p, seed, ticks: 15 * MINUTE, buy: ['room3', 'restaurant', 'attendant', 'cook', 'waiter'],
        onTick(w, before) {
          const chose = w.visits.filter((v) => `scored.${v.id}` in w.counters && !(`scored.${v.id}` in before.counters))
          if (tables(before).filter((s) => s === 'free').length < chose.length || !w.zones.includes('restaurant')) return
          choices += chose.length
          for (const v of chose.filter((x) => isEating(p, x))) {
            meals++
            dishes.add(stageOf(p, v).split('-')[1])
          }
        },
      })
    expect(choices).toBeGreaterThanOrEqual(200)
    expect(meals / choices).toBeGreaterThan(0.4)
    expect(meals / choices).toBeLessThan(0.6)
    expect([...dishes].sort()).toEqual([...DISHES].sort())
  }, 30_000)
})

describe('a meal', () => {
  it('is cooked, set on the shelf, carried, eaten, paid for once and cleared, all by the player', () => {
    const p = hotel({ everyoneEats: true, gap: 1_000_000 })
    const seen: string[] = []
    const note = (what: string) => void (seen.includes(what) || seen.push(what))
    const paid: SimEvent[] = []
    const w = run({
      p, ticks: 4 * MINUTE, buy: ['restaurant'],
      until: (now) => count(now, 'task.clearTable') === 1,
      onTick(now, _before, events) {
        paid.push(...mealPay(events))
        const pass = now.facilities.find((f) => f.id === 'pass')!
        if (DISHES.some((d) => pass.stock[d])) note('on the shelf')
        if (DISHES.some((d) => now.actors[0].carry[d])) note('in hand')
        if (now.visits.some((v) => stageOf(p, v).endsWith('-meal'))) note('eating')
        if (mealPay(events).length > 0) note('paid')
        if (tables(now).includes('blocked')) note('needs clearing')
      },
    })
    expect(w.counters.hired).toBeUndefined()
    expect(seen).toEqual(['on the shelf', 'in hand', 'eating', 'paid', 'needs clearing'])
    expect(paid).toHaveLength(1)
    expect(tables(w)).toEqual(['free', 'free', 'free', 'free'])
    expect(count(w, 'visits.done')).toBe(1)
  })

  it('is served by a cook and a waiter while the player stands still', () => {
    const p = hotel({ everyoneEats: true })
    const start = run({ p, ticks: 3 * MINUTE, buy: ['attendant', 'restaurant', 'cook', 'waiter'] })
    expect(count(start, 'hired')).toBe(3)
    // No desk helper was hired and the player has stepped away, so nobody new checks in. This counts the
    // meals of guests who were already here.
    const before = count(start, 'task.clearTable')
    const w = run({ p, from: standAside(p, start), ticks: 3 * MINUTE, works: false })
    expect(count(w, 'task.clearTable')).toBeGreaterThan(before)
    expect(count(w, 'visits.leftEarly')).toBe(count(start, 'visits.leftEarly'))
  })

  it('that is cooked but never brought is thrown away when the guest gives up', () => {
    const p = hotel({ everyoneEats: true, gap: 1_000_000 })
    const seated = run({ p, ticks: 4 * MINUTE, buy: ['restaurant', 'cook'], until: (w) => w.visits.some((v) => isEating(p, v)) })
    const waiting = (w: World) => DISHES.reduce((n, d) => n + (w.facilities.find((f) => f.id === 'pass')!.stock[d] ?? 0), 0)
    let most = 0
    const wasted: string[] = []
    const w = run({
      p, from: standAside(p, seated), ticks: 3 * MINUTE, works: false, until: (now) => now.visits.length === 0,
      onTick(now, _before, events) {
        most = Math.max(most, waiting(now))
        wasted.push(...events.flatMap((e) => (e.type === 'wasted' ? [e.item] : [])))
      },
    })
    expect(most).toBe(1)
    expect(wasted).toHaveLength(1)
    expect(waiting(w)).toBe(0)
    expect(count(w, 'visits.leftEarly')).toBe(1)
  })

  it('that never comes costs only the meal: the stay stays paid and happy, and nobody is lost', () => {
    const p = hotel({ everyoneEats: true, gap: 1_000_000 })
    const seated = run({ p, ticks: 4 * MINUTE, buy: ['restaurant'], until: (w) => w.visits.some((v) => isEating(p, v)) })
    const paid = count(seated, 'earned')
    expect(paid).toBeGreaterThan(0)
    const w = run({ p, from: standAside(p, seated), ticks: 3 * MINUTE, works: false, until: (now) => now.visits.length === 0 })
    expect(w.visits).toEqual([])
    expect(count(w, 'earned')).toBe(paid)
    expect(['done', 'happy', 'lost', 'leftEarly'].map((c) => count(w, `visits.${c}`))).toEqual([1, 1, 0, 1])
    expect(tables(w)).toEqual(['free', 'free', 'free', 'free'])
  })
})

describe('buying the restaurant', () => {
  it.each(['t2400', 'busy', 'mid-visit'])('in the middle of the stays saved in "%s" lets every one of them finish', (name) => {
    const { world } = JSON.parse(readFileSync(saveFile(pack.id, name), 'utf8')) as SavedGame
    const p = hotel({ everyoneEats: true })
    const rich = parseWorld({ ...world, wallet: 5000 }, p)
    const staying = new Set(world.visits.filter((v) => v.status === 'active').map((v) => v.id))
    expect(staying.size).toBeGreaterThan(0)
    const ate = new Set<string>()
    const w = run({
      p, from: rich, seed: world.seed, ticks: 6 * MINUTE, buy: ['restaurant'],
      onTick: (now) => now.visits.filter((v) => staying.has(v.id) && isEating(p, v)).forEach((v) => ate.add(v.id)),
    })
    expect(w.zones).toContain('restaurant')
    expect(w.visits.filter((v) => staying.has(v.id))).toEqual([])
    expect(ate.size).toBeGreaterThan(0)
  })

  it('does not lower the number of happy guests', () => {
    const list = samplePlan.filter((id) => !['restaurant', 'cook', 'waiter'].includes(id))
    const p = hotel()
    const happy = { without: 0, with: 0 }
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const from = soak(p, { seed, ticks: 5 * MINUTE, policy: { shoppingList: list, works: true } })
      expect(from.counters.bought).toBe(list.length)
      const more = (buy: string[]) => count(run({ p, from, seed, ticks: 10 * MINUTE, buy }), 'visits.happy') - count(from, 'visits.happy')
      happy.without += more([])
      happy.with += more(['restaurant'])
    }
    expect(happy.without).toBeGreaterThan(300)
    expect(happy.with).toBeGreaterThanOrEqual(happy.without)
  }, 60_000)

  it('has goals for opening it and for ten meals', () => {
    expect(pack.goals.find((g) => g.id === 'restaurant')).toMatchObject({ counter: 'buy.restaurant', target: 1 })
    expect(pack.goals.find((g) => g.id === 'meals10')).toMatchObject({ counter: 'task.clearTable', target: 10 })
  })
})

describe('enough helpers', () => {
  it('a second room helper can be hired, also in a save that already has one', () => {
    const { world } = JSON.parse(readFileSync(saveFile(pack.id, 't7200'), 'utf8')) as SavedGame
    expect(world.levels.attendant).toBe(1)
    const helpers = (w: World) => w.actors.filter((a) => a.role === 'attendant').length
    const from = parseWorld({ ...world, wallet: 5000 }, pack)
    expect(helpers(from)).toBe(1)
    expect(helpers(run({ p: pack, from, ticks: 5, buy: ['attendant'] }))).toBe(2)
  })

  it('with everything open and everyone hired, fewer than 5% of guests are lost while the player stands still', () => {
    const p = hotel()
    let [lost, done] = [0, 0]
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const start = soak(p, { seed, ticks: 10 * MINUTE, policy: { shoppingList: samplePlan, works: true } })
      expect(start.counters.bought).toBe(samplePlan.length)
      const end = run({ p, from: standAside(p, start), seed, ticks: 10 * MINUTE, works: false })
      lost += count(end, 'visits.lost') - count(start, 'visits.lost')
      done += count(end, 'visits.done') - count(start, 'visits.done')
    }
    expect(done).toBeGreaterThan(300)
    expect(lost / (lost + done)).toBeLessThan(0.05)
  }, 60_000)
})
