import { describe, expect, it } from 'vitest'
import { loadPack, parseWorld, soak, TICKS_PER_SECOND, type PackInput, type World } from '../../src/engines/business-sim/headless'
import { inOrder, neededFor, ORDERS } from '../../scripts/orders'
import { count, lostShare, run, wealthy } from './run'

const MINUTE = 60 * TICKS_PER_SECOND
const SEEDS = [1, 2, 3, 4, 5, 6]

/**
 * Opening one of these as soon as the shop allows must not make the business worse.
 * `maxLost` is higher for a business that means to turn a few customers away.
 */
export function describeEarlySection(input: PackInput, section: string, maxLost = 0.05): void {
  const pack = loadPack(input)
  const smallest = neededFor(pack, section)

  describe(`opening "${section}" with only what it needs`, () => {
    it(`loses fewer than ${maxLost * 100}% and keeps at least nine in ten of the happy customers`, () => {
      const play = (shoppingList: string[]) =>
        SEEDS.map((seed) => {
          const w = soak(pack, { seed, ticks: 25 * MINUTE, policy: { shoppingList, works: true } })
          expect(count(w, 'bought'), `everything bought, seed ${seed}`).toBe(shoppingList.length)
          return w
        })
      const [before, after] = [play(smallest), play([...smallest, section])]
      for (const w of after) expect(w.levels[section]).toBe(1)
      const happy = (worlds: World[]) => worlds.reduce((n, w) => n + count(w, 'visits.happy'), 0)
      const nothing = SEEDS.map((): World => ({ ...after[0], counters: {} }))
      expect(lostShare(nothing, after), 'share lost').toBeLessThan(maxLost)
      expect(happy(after) / happy(before), 'happy customers, with against without').toBeGreaterThanOrEqual(0.9)
    }, 120_000)

    it('is not needed by a save that has it already: the game loads, plays on and sells what was skipped', () => {
      const rich = wealthy(input)
      const isSection = (id: string) => pack.upgrades.find((u) => u.id === id)!.effects.some((e) => e.kind === 'openZone')
      // The shop as it was, when this section could be bought sooner. The sections on the way to it must still be open.
      const onTheWay = smallest.filter(isSection)
      const had = [...new Set(onTheWay.flatMap((id) => [...neededFor(pack, id), id]))]
      const skipped = smallest.filter((id) => !had.includes(id))
      const eased = { ...rich, upgrades: rich.upgrades.map((u) => (u.id === section ? { ...u, requires: { upgrades: onTheWay, counters: {} } } : u)) }
      const old = run({ p: eased, ticks: MINUTE, buy: [...had, section] })
      expect(Object.keys(old.levels).sort()).toEqual([...had, section].sort())
      expect(skipped.length).toBeGreaterThan(0)
      const loaded = parseWorld(JSON.parse(JSON.stringify(old)), rich)
      expect(loaded).toEqual(old)
      const end = run({ p: rich, from: loaded, ticks: 5 * MINUTE, buy: skipped })
      expect(end.zones).toEqual(old.zones)
      expect(Object.keys(end.levels).sort()).toEqual([section, ...smallest].sort())
      expect(count(end, 'visits.done')).toBeGreaterThan(count(old, 'visits.done') + 5)
    }, 30_000)
  })
}

/** Checks the sample plan and every other buying order against what the shop allows. */
export function describeOrders(input: PackInput, plan: readonly string[]): void {
  const pack = loadPack(input)
  describe(`${pack.id} buying orders`, () => {
    it('the plan buys every level of everything', () => {
      const levels = pack.upgrades.flatMap((u) => u.costs.map(() => u.id))
      expect([...plan].sort()).toEqual(levels.sort())
    })
    it.each(ORDERS)('%s has the whole plan, and nothing before what it needs', (order) => {
      const list = inOrder(pack, plan, order)
      expect([...list].sort()).toEqual([...plan].sort())
      list.forEach((id, i) => expect(list.slice(0, i), `before ${id}`).toEqual(expect.arrayContaining(neededFor(pack, id))))
    })
    it.each(ORDERS)('%s says so when something needed is not in the plan', (order) => {
      const section = plan.find((id) => pack.upgrades.find((u) => u.id === id)!.effects.some((e) => e.kind === 'openZone') && neededFor(pack, id).length > 0)!
      const [missing] = neededFor(pack, section)
      expect(() => inOrder(pack, plan.filter((id) => id !== missing), order)).toThrow(`"${missing}" is needed`)
    })
  })
}
