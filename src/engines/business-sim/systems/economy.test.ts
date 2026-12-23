import { describe, expect, it } from 'vitest'
import { post, quote } from './economy'
import { currentGoal, currentTip } from './economy'
import { loadPack } from '../content/validate'
import { createWorld } from './setup'
import { kit } from './testKit'
import { testPackInput } from './testPack'

describe('money', () => {
  it('posts each entry once and never goes below zero', () => {
    const world = createWorld(loadPack(testPackInput()), 1)
    expect(post(world, 'a', 5, 'x')).toBe(true)
    expect(post(world, 'a', 5, 'x')).toBe(false)
    expect(world.wallet).toBe(105)
    expect(() => post(world, 'b', -106, 'x')).toThrow(/Not enough/)
    expect(world.wallet).toBe(105)
  })
  it('survives a thousand entries with the right balance', () => {
    const world = createWorld(loadPack(testPackInput()), 1)
    for (let i = 0; i < 1000; i++) post(world, `n${i}`, i % 3 === 0 ? -1 : 2, 'x')
    expect(world.wallet).toBe(100 + 666 * 2 - 334)
    expect(world.ledger).toHaveLength(200)
  })
})

describe('buying', () => {
  it('T08 refuses what cannot be afforded and changes nothing', () => {
    const k = kit(testPackInput())
    k.edit((w) => void (w.wallet = 10))
    k.sim.enqueue({ type: 'buy', upgradeId: 'shoes', level: 0 })
    k.run(1)
    expect(k.world()).toMatchObject({ wallet: 10, levels: {} })
    expect(k.events).toContainEqual(expect.objectContaining({ ok: false, reason: 'tooExpensive' }))
  })
  it('T09 a double tap buys one level and charges once', () => {
    const k = kit(testPackInput())
    k.sim.enqueue({ type: 'buy', upgradeId: 'shoes', level: 0 })
    k.sim.enqueue({ type: 'buy', upgradeId: 'shoes', level: 0 })
    k.run(1)
    expect(k.world()).toMatchObject({ wallet: 70, levels: { shoes: 1 } })
  })
  it('explains what is locked and stops at the top level', () => {
    const k = kit(testPackInput())
    const pack = loadPack(testPackInput())
    expect(quote(k.world(), pack, 'bay2')).toMatchObject({ problem: 'locked', missingUpgrades: ['annex'], cost: 40 })
    expect(quote(k.world(), pack, 'nope')).toBeNull()
    k.edit((w) => void (w.levels = { shoes: 2 }))
    expect(quote(k.world(), pack, 'shoes')).toMatchObject({ problem: 'alreadyBought', cost: null })
  })
  it('T05 opening more space mid-visit leaves current customers alone', () => {
    const k = kit(testPackInput())
    k.run(300, (w) => w.visits.some((v) => v.slot))
    const slot = k.world().visits.find((v) => v.slot)!.slot
    k.sim.enqueue({ type: 'buy', upgradeId: 'annex', level: 0 })
    k.sim.enqueue({ type: 'buy', upgradeId: 'bay2', level: 0 })
    k.run(1)
    expect(k.world().zones).toEqual(['annex'])
    expect(k.world().facilities.find((f) => f.id === 'bay2')!.unlocked).toBe(true)
    expect(k.world().visits.find((v) => v.slot)!.slot).toEqual(slot)
  })
  it('speed upgrades make the player faster', () => {
    const distance = (levels: Record<string, number>) => {
      const k = kit(testPackInput())
      k.edit((w) => void (w.levels = levels))
      const from = k.world().actors[0].pos.x
      k.sim.enqueue({ type: 'steer', x: 1000, y: 0 })
      k.run(5)
      return k.world().actors[0].pos.x - from
    }
    expect(distance({ shoes: 1 })).toBeCloseTo(distance({}) * 1.2, -1)
  })
})

describe('steering', () => {
  it('goes the same speed diagonally and never through walls', () => {
    const go = (x: number, y: number, ticks: number) => {
      const k = kit(testPackInput())
      k.put('player', { x: 5, y: 4 })
      const from = k.world().actors[0].pos
      k.sim.enqueue({ type: 'steer', x, y })
      k.run(ticks)
      const to = k.world().actors[0].pos
      return Math.sqrt((to.x - from.x) ** 2 + (to.y - from.y) ** 2)
    }
    expect(Math.abs(go(1000, 1000, 4) - go(1000, 0, 4))).toBeLessThan(10)
    // Invariants fail the run if the player ever ends up inside a wall.
    for (const [x, y] of [[1000, 0], [-1000, 0], [0, 1000], [0, -1000], [900, 700]]) go(x, y, 200)
  })
  it('ignores nonsense input', () => {
    const k = kit(testPackInput())
    k.sim.enqueue({ type: 'steer', x: Number.NaN, y: 99999 })
    k.run(1)
    expect(k.world().actors[0].steer).toEqual({ x: 0, y: 1000 })
  })
})

describe('goals and tips', () => {
  it('moves on once each, and tips can be hidden', () => {
    const k = kit(testPackInput())
    const pack = loadPack(testPackInput())
    expect(currentGoal(k.world(), pack)?.id).toBe('first')
    expect(currentTip(k.world(), pack)?.id).toBe('move')
    k.sim.enqueue({ type: 'setTips', hidden: true })
    k.edit((w) => void (w.counters = { 'visits.done': 1 }))
    k.sim.enqueue({ type: 'setTips', hidden: true })
    k.run(3)
    expect(k.events.filter((e) => e.type === 'goalDone')).toHaveLength(1)
    expect(k.world().wallet).toBe(110)
    expect(currentGoal(k.world(), pack)?.id).toBe('team')
    expect(currentTip(k.world(), pack)).toBeNull()
  })
})

describe('a tip about something not bought yet', () => {
  it('waits, and lets the next tip show meanwhile', () => {
    const base = testPackInput()
    const facility = base.facilities.find((f) => f.unlocked === false)!.id
    const pack = loadPack({
      ...base,
      tips: [
        { id: 'later', text: 'Later', counter: 'visits.done', until: 1, facility },
        { id: 'now', text: 'Now', counter: 'visits.done', until: 1 },
      ],
    })
    const world = createWorld(pack, 1)
    expect(currentTip(world, pack)?.id).toBe('now')
    const open = { ...world, facilities: world.facilities.map((f) => ({ ...f, unlocked: true })) }
    expect(currentTip(open, pack)?.id).toBe('later')
  })
})
