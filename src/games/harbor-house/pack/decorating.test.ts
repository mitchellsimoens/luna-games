// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { run, wealthy } from '../../../../tests/packs/run'
import { SAVE_NAMES, saveFile, type SavedGame } from '../../../../tests/saves/files'
import { checkInvariants, createSim, effectivePack, nextCommands, parseWorld, type World } from '../../../engines/business-sim/headless'
import { BATH_LOOKS, BED_LOOKS, FLOOR_LOOKS, RUG_LOOKS, TABLE_LOOKS, WALL_LOOKS } from '../scene/looks'
import { outsideUpgrades } from './outsideShop'
import { harborHouseInput, loadHarborHouse, samplePlan } from './pack'

const pack = loadHarborHouse()
const { spots, parts } = pack.decorating!
const part = (id: string) => parts.find((p) => p.id === id)!
const rooms = spots.filter((s) => s.id.startsWith('room'))
const MINUTE = 1200
/** These are about the rooms. The yard would give the scripted player so much else to do that it hardly goes to the register. */
const indoors = samplePlan.filter((id) => !outsideUpgrades.some((u) => u.id === id))

describe('what can be decorated', () => {
  it('is every room, the front hall, the restaurant, the garden and the pool', () => {
    expect(spots.map((s) => s.id)).toEqual(['room1', 'room2', 'room3', 'room4', 'room5', 'room6', 'room7', 'room8', 'lobby', 'restaurant', 'garden', 'pool'])
    for (const s of rooms) expect(s.parts).toEqual(['bed', 'bath', 'floor', 'walls'])
    expect(spots.find((s) => s.id === 'lobby')!.parts).toEqual(['floor', 'walls', 'rug'])
    expect(spots.find((s) => s.id === 'restaurant')!.parts).toEqual(['tables', 'floor', 'walls'])
  })

  it.each([
    ['bed', BED_LOOKS], ['bath', BATH_LOOKS], ['tables', TABLE_LOOKS], ['floor', FLOOR_LOOKS], ['walls', WALL_LOOKS], ['rug', RUG_LOOKS],
  ])('offers for the %s exactly the looks that can be drawn, today first', (id, looks) => {
    expect(part(id).options.map((o) => [o.id, o.colors])).toEqual(looks.map((l) => [l.id, [...l.colors]]))
    expect(part(id).options[0]).toMatchObject({ cost: 0, bonus: 0 })
  })

  it('gives at least half of every part for nothing, and asks 60 to 400 coins or a goal for the rest', () => {
    for (const p of parts) {
      const free = p.options.filter((o) => o.cost === 0 && !o.goal)
      expect(free.length, p.id).toBeGreaterThanOrEqual(p.options.length / 2)
      for (const o of p.options) {
        if (o.cost === 0 && !o.goal) expect(o.bonus, `${p.id}.${o.id}`).toBe(0)
        if (o.cost > 0) expect(o.cost >= 60 && o.cost <= 400, `${p.id}.${o.id}`).toBe(true)
      }
    }
    const prizes = parts.flatMap((p) => p.options.filter((o) => o.goal))
    expect(prizes.length).toBeGreaterThanOrEqual(5)
    expect(new Set(prizes.map((o) => o.goal)).size).toBeGreaterThanOrEqual(5)
  })

  it('earns about 15 percent more from a room or a table at its very nicest', () => {
    for (const s of [rooms[0], spots.find((x) => x.id === 'restaurant')!]) {
      const best = s.parts.reduce((n, id) => n + Math.max(...part(id).options.map((o) => o.bonus)), 0)
      expect(best, s.id).toBe(15)
    }
  })

  it('has goals in the order they were added, and a tip', () => {
    const at = pack.goals.findIndex((g) => g.id === 'decorate1')
    expect(pack.goals.slice(at, at + 2)).toMatchObject([
      { id: 'decorate1', counter: 'decorated', target: 1 },
      { id: 'decorate5', counter: 'decorated', target: 5 },
    ])
    expect(pack.tips.find((t) => t.counter === 'decorated')).toBeDefined()
  })
})

/** The hotel with everything bought, played for a while. */
const everything = (): World =>
  run({ p: wealthy(harborHouseInput), ticks: 6 * MINUTE, buy: [...indoors] })

describe('the layouts', () => {
  it('are two or three in every room', () => {
    for (const s of rooms) {
      expect(s.layouts.length, s.id).toBeGreaterThanOrEqual(2)
      expect(s.layouts.length, s.id).toBeLessThanOrEqual(3)
    }
  })

  it.each([0, 1, 2])('keep guests coming, rooms cleaned, bathrooms working and money carried (layout %i)', (layout) => {
    const p = wealthy(harborHouseInput)
    const start = everything()
    const counters = { ...start.counters }
    for (const s of rooms) if (s.layouts[layout]) counters[`layout.${s.id}`] = layout
    const laid = parseWorld({ ...start, counters, visits: [], tasks: [], queues: { arrivals: [] },
      actors: start.actors.filter((a) => a.kind !== 'customer').map((a) => ({ ...a, pos: start.actors[0].pos, taskId: null, step: null, dest: null, carry: {} })),
      // Nobody is left to eat what is on the serving shelf.
      facilities: start.facilities.map((f) => ({ ...f, slots: f.slots.map(() => 'free' as const), stock: f.id === 'pass' ? {} : f.stock })),
    }, p)
    const used = new Set<string>()
    const end = run({ p, from: laid, ticks: 10 * MINUTE, onTick: (w) => w.visits.forEach((v) => v.slot && used.add(v.slot.facilityId)) })
    for (const s of rooms) expect(used.has(s.facilities[0]), s.facilities[0]).toBe(true)
    // The purse is taken to the register only now and then.
    const least = { 'task.cleanRoom': 60, 'task.cleanBath': 60, 'task.bankMoney': 1, earned: 1800 }
    for (const [c, n] of Object.entries(least)) expect((end.counters[c] ?? 0) - (laid.counters[c] ?? 0), c).toBeGreaterThan(n)
  }, 60_000)
})

describe('a game saved before there was decorating', () => {
  it.each(SAVE_NAMES)('%s looks just as it did', (name) => {
    const { world } = JSON.parse(readFileSync(saveFile(pack.id, name), 'utf8')) as SavedGame
    const loaded = parseWorld(world, pack)
    expect(Object.keys(loaded.counters).filter((k) => /^(style|layout|owned)\./.test(k))).toEqual([])
    expect(effectivePack(pack, loaded.counters)).toBe(pack)
    expect(loaded.wallet).toBe(world.wallet)
  })
})

describe('decorating in the middle of a game', () => {
  it.each(SAVE_NAMES)('%s stays sound while everything is changed again and again for 10 minutes', (name) => {
    const { world } = JSON.parse(readFileSync(saveFile(pack.id, name), 'utf8')) as SavedGame
    const sim = createSim(pack, world.seed, parseWorld({ ...world, wallet: 9000 }, pack))
    const moved = new Set<string>()
    for (let i = 0; i < 10 * MINUTE; i++) {
      const now = sim.snapshot()
      for (const c of nextCommands(now, pack, { shoppingList: [], works: true })) sim.enqueue(c)
      if (i % 40 === 0) {
        const turn = i / 40
        const spot = spots[turn % spots.length]
        const partId = spot.parts[turn % spot.parts.length]
        sim.enqueue({ type: 'decorate', spotId: spot.id, partId, option: turn % 3 })
        // A room in use is moved later.
        if (spot.layouts.length > 1) sim.enqueue({ type: 'arrange', spotId: spot.id, layout: turn % 3 })
      }
      sim.step()
      for (const s of spots) if (sim.snapshot().counters[`layout.${s.id}`]) moved.add(s.id)
      const broken = checkInvariants(sim.snapshot(), pack)
      if (broken.length > 0) expect(broken, `tick ${sim.snapshot().tick}`).toEqual([])
    }
    expect(moved.size).toBeGreaterThan(0)
  }, 30_000)
})

describe('a layout chosen for a room in use', () => {
  it('comes about within minutes in a full hotel, for every room, one after another', () => {
    const start = run({ p: pack, ticks: 30 * MINUTE, buy: indoors })
    const sim = createSim(pack, 1, start)
    const waits = rooms.map((room) => {
      sim.enqueue({ type: 'arrange', spotId: room.id, layout: 1 })
      let ticks = 0
      while (sim.snapshot().counters[`layout.${room.id}`] !== 1 && ticks < 10 * MINUTE) {
        for (const c of nextCommands(sim.snapshot(), pack, { shoppingList: [], works: true, paceTicks: 40 })) sim.enqueue(c)
        sim.step()
        ticks++
      }
      return ticks
    })
    expect(Math.max(...waits)).toBeLessThan(3 * MINUTE)
  }, 60_000)
})

describe('bathrooms not yet bought', () => {
  it('cannot be chosen for, so no coins are spent on what cannot be seen', () => {
    const sim = createSim(pack, 1)
    sim.enqueue({ type: 'decorate', spotId: 'room1', partId: 'bath', option: 1 })
    expect(sim.step()).toContainEqual(expect.objectContaining({ type: 'command', ok: false, reason: 'locked' }))
    sim.enqueue({ type: 'decorate', spotId: 'room1', partId: 'bed', option: 3 })
    sim.step()
    expect(sim.snapshot().counters['style.room1.bed']).toBe(3)
  })
})
