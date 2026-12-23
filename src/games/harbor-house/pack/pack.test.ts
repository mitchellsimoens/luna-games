// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { minutesToFirstUse } from '../../../../tests/packs/firstUse'
import { saveFile, type SavedGame } from '../../../../tests/saves/files'
import { createSim, parseWorld, soak, TICKS_PER_SECOND, TILE, type World } from '../../../engines/business-sim/headless'
import { loadHarborHouse, samplePlan } from './pack'

const pack = loadHarborHouse()
const MINUTE = 60 * TICKS_PER_SECOND
const policy = { shoppingList: samplePlan, works: true }

describe('Harbor House', () => {
  it('meets the opening pace with a scripted player', () => {
    for (const seed of [1, 2, 3]) {
      const at: Record<string, number> = {}
      soak(pack, {
        seed,
        ticks: 7 * MINUTE,
        policy,
        onTick(w, events) {
          for (const e of events) {
            if (e.type === 'taskDone') at.firstTask ??= w.tick
            if (e.type === 'bought') at[e.upgradeId] ??= w.tick
          }
        },
      })
      // The first guest is welcomed at the desk; the stay itself is longer than this.
      expect(at.firstTask).toBeLessThan(15 * TICKS_PER_SECOND)
      expect(at.room3).toBeGreaterThan(0.5 * MINUTE)
      expect(at.room3).toBeLessThan(3 * MINUTE)
      expect(at.attendant).toBeGreaterThan(1.5 * MINUTE)
      expect(at.attendant).toBeLessThan(6 * MINUTE)
    }
  })

  it('every goal can be finished within 40 minutes, every section is bought within 30, and not many guests are lost', () => {
    const at: Record<string, number> = {}
    const world = soak(pack, {
      seed: 1, ticks: 40 * MINUTE, policy: { ...policy, decorates: true },
      onTick: (w, events) => events.forEach((e) => e.type === 'bought' && (at[e.upgradeId] ??= w.tick)),
    })
    for (const { id } of pack.map.sections) expect(at[id], id).toBeLessThan(30 * MINUTE)
    const lost = world.counters['visits.lost'] ?? 0
    // The pace turns a few away on purpose, so that a room is often only just ready.
    expect(lost / (lost + world.counters['visits.done'])).toBeLessThan(0.12)
    expect(pack.goals.filter((g) => !world.goalsDone.includes(g.id)).map((g) => g.id)).toEqual([])
  }, 30_000)

  it('keeps every goal id that saves may already hold', () => {
    const ids = pack.goals.map((g) => g.id)
    expect(ids).toEqual(expect.arrayContaining(['firstGuest', 'firstBuy', 'happy5', 'hire', 'wing', 'happy20', 'room5', 'happy50']))
    expect(ids).toContain('happy100')
  })

  it('needs the player: doing nothing loses most guests', () => {
    const w = soak(pack, { seed: 1, ticks: 5 * MINUTE, policy: { shoppingList: [], works: false } })
    expect(w.counters['visits.done'] ?? 0).toBe(0)
    expect(w.counters['visits.lost']).toBeGreaterThan(5)
  })

  it('a hired helper keeps cleaning rooms with nobody at the controls', () => {
    const w = soak(pack, { seed: 1, ticks: 4 * MINUTE, policy })
    const sim = createSim(pack, 1, { ...w, actors: w.actors.map((a) => (a.kind === 'player' ? { ...a, steer: { x: 0, y: 0 } } : a)) })
    const before = w.counters['task.cleanRoom']
    sim.step(MINUTE)
    expect(sim.snapshot().counters['task.cleanRoom']).toBeGreaterThan(before)
  })

  it('a player with no money can always recover', () => {
    const w = soak({ ...pack, currency: { ...pack.currency, initial: 0 } }, { seed: 3, ticks: 3 * MINUTE, policy })
    expect(w.counters.earned).toBeGreaterThan(100)
  })
})

describe('the east rooms', () => {
  const NEW = ['room6', 'room7', 'room8']
  const upgrade = (id: string) => pack.upgrades.find((u) => u.id === id)!
  const opens = (id: string) => upgrade(id).effects.flatMap((e) => (e.kind === 'unlockFacility' ? [e.facility] : []))

  it('open through the garden wing, once there is a room helper, with one room ready and two more to buy', () => {
    expect(upgrade('east').requires.upgrades).toEqual(['wing', 'attendant'])
    expect(NEW.filter((id) => opens('east').includes(id))).toEqual(['room6'])
    for (const id of ['room7', 'room8']) {
      expect(upgrade(id).requires.upgrades).toEqual(['east'])
      expect(opens(id)).toEqual([id])
    }
  })
  it('come after the first five, so guests still fill those first', () => {
    const rooms = pack.facilities.filter((f) => f.tags.includes('room')).map((f) => f.id)
    expect(rooms).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => `room${n}`))
  })
  it.each([1, 2, 3])('have a guest asleep in each within 10 minutes of buying it (seed %i)', (seed) => {
    const waits = minutesToFirstUse(pack, NEW, samplePlan, seed, 35)
    for (const id of NEW) expect(waits[id], id).toBeLessThan(10)
  }, 30_000)
  it('have a goal', () => {
    expect(pack.goals.find((g) => g.id === 'east')).toMatchObject({ counter: 'buy.east', target: 1 })
  })
})

describe('the hamper', () => {
  const place = (id: string) => pack.facilities.find((f) => f.id === id)!
  const stoppedAt = (tile: { x: number; y: number }, carry: Record<string, number>): World => {
    const { world } = JSON.parse(readFileSync(saveFile(pack.id, 't300'), 'utf8')) as SavedGame
    const pos = { x: (tile.x + 0.5) * TILE, y: (tile.y + 0.5) * TILE }
    const quiet = { ...parseWorld(world, pack), visits: [], tasks: [], queues: { arrivals: [] }, nextSpawnTick: 1_000_000 }
    const player = world.actors.find((a) => a.kind === 'player')!
    return { ...quiet, actors: [{ ...player, pos, step: null, dest: null, taskId: null, steer: { x: 0, y: 0 }, carry }] }
  }

  it('takes every sheet from a player who stops there', () => {
    const sim = createSim(pack, 1, stoppedAt(place('hamper').work, { linen: 2 }))
    expect(sim.step(5)).toContainEqual({ type: 'putBack', item: 'linen', qty: 2 })
    expect(sim.snapshot().actors[0].carry).toEqual({})
  })
  it('is too far from the closet for one stop to do both', () => {
    const [a, b] = [place('hamper').work, place('closet').work]
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(3)
    const sim = createSim(pack, 1, stoppedAt(b, {}))
    sim.step(5)
    expect(sim.snapshot().actors[0].carry).toEqual({ linen: 2 })
  })
  it('stands clear of the bedroom doors, the wing and where helpers start', () => {
    const { at, size } = place('hamper')
    const doors = [2, 6, 10].map((x) => ({ x, y: 5 }))
    const wing = [5, 6].map((y) => ({ x: 12, y }))
    const hires = pack.upgrades.flatMap((u) => u.effects.flatMap((e) => (e.kind === 'hire' ? [e.at] : [])))
    const covers = (t: { x: number; y: number }) => t.x >= at.x && t.x < at.x + size.w && t.y >= at.y && t.y < at.y + size.h
    expect([...doors, ...wing, ...hires, pack.player.start].filter(covers)).toEqual([])
  })
  it('has a tip of its own, after the others', () => {
    expect(pack.tips.at(-1)).toMatchObject({
      text: 'Too many sheets? Stop at the hamper to put them back.', counter: 'putBack', until: 1, facility: 'hamper',
    })
  })
})
