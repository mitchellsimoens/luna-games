// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { saveFile, SAVE_NAMES, type SavedGame } from '../../../../tests/saves/files'
import {
  checkInvariants,
  createSim,
  loadPack,
  nextCommands,
  parseWorld,
  TICKS_PER_SECOND,
  type World,
} from '../../../engines/business-sim/headless'
import { cornerCafeInput, loadCornerCafe, samplePlan } from './pack'

const pack = loadCornerCafe()
const { spots, parts } = pack.decorating!
const part = (id: string) => parts.find((p) => p.id === id)!
const spot = (id: string) => spots.find((s) => s.id === id)!
const MINUTE = 60 * TICKS_PER_SECOND

const saved = (name: string): World => {
  const { world } = JSON.parse(readFileSync(saveFile(pack.id, name), 'utf8')) as SavedGame
  return parseWorld(world, pack)
}

describe('decorating the café', () => {
  it('has the café floor, the kitchen, the dining room and the bakery', () => {
    expect(spots.map((s) => s.id)).toEqual(['cafe', 'kitchen', 'dining', 'bakery'])
    expect(spot('cafe').parts).toEqual(['tables', 'floor', 'walls', 'rug'])
    expect(spot('dining').parts).toEqual(['tables', 'floor', 'walls', 'rug'])
    expect(spot('kitchen').parts).toEqual(['counter', 'floor', 'walls'])
    expect(spot('bakery').parts).toEqual(['display', 'floor', 'walls'])
  })

  it.each([['tables', 5], ['counter', 4], ['floor', 8], ['walls', 8], ['rug', 4], ['display', 4]])('offers enough %s', (id, least) => {
    expect(part(id).options.length).toBeGreaterThanOrEqual(least)
  })

  it('gives at least half of every part away, and asks 60 to 400 coins or a goal for the rest', () => {
    for (const p of parts) {
      const fancy = p.options.filter((o) => o.cost > 0 || o.goal)
      expect(fancy.length, p.id).toBeLessThanOrEqual(p.options.length / 2)
      for (const o of fancy.filter((x) => x.cost > 0)) {
        expect(o.cost, o.id).toBeGreaterThanOrEqual(60)
        expect(o.cost, o.id).toBeLessThanOrEqual(400)
      }
    }
    expect(parts.flatMap((p) => p.options).filter((o) => o.goal).length).toBeGreaterThanOrEqual(5)
  })

  it('earns about 15 percent more in the very nicest place', () => {
    for (const s of spots) {
      const most = s.parts.reduce((n, id) => n + Math.max(...part(id).options.map((o) => o.bonus)), 0)
      expect(most, s.id).toBe(15)
    }
  })

  it.each(['dining'])('lays the %s room out in at least three ways', (id) => {
    const { layouts, facilities } = spot(id)
    expect(layouts.length).toBeGreaterThanOrEqual(3)
    for (const layout of layouts.slice(1)) {
      expect(Object.keys(layout.facilities).sort()).toEqual([...facilities].sort())
      for (const [table, to] of Object.entries(layout.facilities)) {
        // Stools stand left and right of a table, so whoever sits there must too.
        expect([to.work.y, to.slots[0].y], `${layout.id} ${table}`).toEqual([to.at.y, to.at.y])
        expect(Math.abs(to.work.x - to.at.x) + Math.abs(to.slots[0].x - to.at.x)).toBe(2)
        expect(to.work.x + to.slots[0].x).toBe(2 * to.at.x)
      }
    }
  })

  it('tells her about it, after the jobs have been taught', () => {
    expect(pack.tips.at(-1)).toMatchObject({ counter: 'decorated', until: 1 })
  })

  it('adds its new goals at the end, further than any recorded game has got', () => {
    const ids = pack.goals.map((g) => g.id)
    const added = ids.slice(ids.indexOf('rushes5') + 1)
    expect(added).toEqual(['pastries30', 'cocoa80', 'clear100'])
    for (const name of SAVE_NAMES) {
      const world = saved(name)
      for (const g of pack.goals.filter((x) => added.includes(x.id))) expect(world.counters[g.counter] ?? 0, g.id).toBeLessThan(g.target)
    }
  })

  it('looks the same for every recorded save', () => {
    for (const name of SAVE_NAMES) expect(Object.keys(saved(name).counters).filter((k) => /^(style|layout|owned)\./.test(k))).toEqual([])
  })

  it.each(['t16800', 'busy', 'mid-visit'])('stays safe while redecorating the save "%s" with people about', (name) => {
    const world = saved(name)
    // Enough to buy anything, to try all of it.
    const sim = createSim(pack, world.seed, { ...world, wallet: 100_000 })
    let roll = world.seed
    const pick = (n: number) => (roll = (roll * 48271) % 2147483647) % n
    let moved = 0
    for (let i = 0; i < 10 * MINUTE; i++) {
      for (const c of nextCommands(sim.snapshot(), pack, { shoppingList: samplePlan, works: true })) sim.enqueue(c)
      if (i % 40 === 0) {
        const s = spots[pick(spots.length)]
        const partId = s.parts[pick(s.parts.length)]
        sim.enqueue({ type: 'decorate', spotId: s.id, partId, option: pick(part(partId).options.length) })
        if (s.layouts.length > 1) sim.enqueue({ type: 'arrange', spotId: s.id, layout: pick(s.layouts.length) })
      }
      sim.step()
      const broken = checkInvariants(sim.snapshot(), pack)
      if (broken.length > 0) expect(broken, `tick ${sim.snapshot().tick}`).toEqual([])
      moved = Math.max(moved, sim.snapshot().counters['layout.dining'] ?? 0)
    }
    expect(sim.snapshot().counters.decorated).toBeGreaterThan(5)
    expect(sim.snapshot().counters['visits.done']).toBeGreaterThan(world.counters['visits.done'] + 10)
  }, 60_000)

  it.each([1, 2])('keeps the dining room working in layout %i', (layout) => {
    const input = structuredClone(cornerCafeInput)
    input.currency.initial = 100_000
    const p = loadPack(input)
    const sim = createSim(p, 3)
    for (let i = 0; i < 30 * MINUTE; i++) {
      for (const c of nextCommands(sim.snapshot(), p, { shoppingList: samplePlan, works: true })) sim.enqueue(c)
      // Refused until the room is bought and nobody is in it.
      if (i % 40 === 0) sim.enqueue({ type: 'arrange', spotId: 'dining', layout })
      sim.step()
    }
    expect(sim.snapshot().counters['layout.dining']).toBe(layout)
    expect(checkInvariants(sim.snapshot(), p)).toEqual([])
    expect(sim.snapshot().counters['visits.done']).toBeGreaterThan(100)
  }, 60_000)
})
