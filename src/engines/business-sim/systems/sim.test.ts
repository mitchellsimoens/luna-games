import { describe, expect, it } from 'vitest'
import { loadPack } from '../content/validate'
import type { PackInput } from '../content/schema'
import type { Actor, Command } from '../core/types'
import { tileCentre } from '../core/grid'
import { checkInvariants } from './invariants'
import { nextCommands } from './policy'
import { createSim, parseWorld, SaveError } from './sim'
import { testPackInput, widgetPackInput } from './testPack'

const POLICY = { shoppingList: ['helper', 'shoes', 'annex', 'bay2', 'shoes'], works: true }

function play(input: PackInput, seed: number, ticks: number) {
  const pack = loadPack(input)
  const sim = createSim(pack, seed)
  for (let i = 0; i < ticks; i++) {
    for (const c of nextCommands(sim.snapshot(), pack, POLICY)) sim.enqueue(c)
    sim.step()
    const broken = checkInvariants(sim.snapshot(), pack)
    if (broken.length > 0) throw new Error(`seed ${seed} tick ${i}: ${broken.join('; ')}`)
  }
  return sim
}

describe('simulation', () => {
  it('T26 gives the same result however the ticks are grouped into frames', () => {
    const pack = loadPack(testPackInput())
    const script: Record<number, Command> = {
      0: { type: 'steer', x: -700, y: -700 },
      60: { type: 'steer', x: 0, y: 0 },
      120: { type: 'buy', upgradeId: 'helper', level: 0 },
    }
    const run = (perFrame: number) => {
      const sim = createSim(pack, 42)
      for (let t = 0; t < 1200; t += perFrame) {
        if (script[t]) sim.enqueue(script[t])
        sim.step(perFrame)
      }
      return sim.hash()
    }
    expect(run(1)).toBe(run(4))
    expect(run(1)).toBe(run(1))
  })

  it('never changes a snapshot it has handed out', () => {
    const sim = createSim(loadPack(testPackInput()), 1)
    const before = sim.snapshot()
    const text = JSON.stringify(before)
    sim.step(300)
    expect(JSON.stringify(before)).toBe(text)
    expect(sim.snapshot()).not.toBe(before)
  })

  it.each([
    ['stays', testPackInput],
    ['orders', widgetPackInput],
  ])('T22 100 seeds of %s, some overloaded, break no rules', (_name, input) => {
    for (let seed = 1; seed <= 100; seed++) {
      const p = input()
      if (seed % 3 === 0) p.arrivals.everyTicks = 30
      const world = play(p, seed, 1500).snapshot()
      expect(world.counters['visits.done']).toBeGreaterThan(0)
    }
  }, 60_000)
})

describe('loading saves', () => {
  const pack = loadPack(testPackInput())
  const good = () => structuredClone(play(testPackInput(), 5, 700).snapshot())

  it('accepts its own saves', () => {
    expect(parseWorld(good(), pack).tick).toBe(700)
  })
  it.each<[string, (w: ReturnType<typeof good>) => void]>([
    ['negative money', (w) => void (w.wallet = -1)],
    ['another pack', (w) => void (w.packId = 'other')],
    ['an unknown item', (w) => void (w.actors[0].carry = { gold: 1 })],
    ['too much carried', (w) => void (w.actors[0].carry = { cloth: 50 })],
    ['a task with no owner', (w) => void (w.actors[0].taskId = 't999')],
    ['extra fields', (w) => void ((w as unknown as Record<string, unknown>).script = 'alert(1)')],
    ['ids that would be used twice', (w) => void (w.nextId = 1)],
    ['a customer stuck between stages', (w) => void (w.visits.find((v) => v.status === 'active')!.stage = 99)],
    ['a customer with no visit', (w) => void w.actors.push({ ...w.actors.find((a) => a.kind === 'customer')!, id: 'c0' })],
    ['no player', (w) => void (w.actors = w.actors.filter((a) => a.kind !== 'player'))],
  ])('refuses a save with %s', (_name, change) => {
    const world = good()
    change(world)
    expect(() => parseWorld(world, pack)).toThrow(SaveError)
  })
  it('refuses things that are not saves', () => {
    for (const junk of [null, 5, 'x', [], {}]) expect(() => parseWorld(junk, pack)).toThrow(SaveError)
  })
  it('adds facilities the pack gained since the save', () => {
    const world = good()
    world.facilities = world.facilities.filter((f) => f.id !== 'rack')
    expect(parseWorld(world, pack).facilities.map((f) => f.id)).toContain('rack')
  })

  describe('with someone where the pack now has something solid', () => {
    /** Loads the save after changing the player. The bench covers 8,1; the rack covers 1,1. */
    const load = (change: Partial<Actor>) => {
      const world = good()
      Object.assign(world.actors[0], { dest: null, step: null }, change)
      return { before: world, after: parseWorld(world, pack) }
    }

    it('moves them to the nearest free tile and forgets where they were walking', () => {
      const { after } = load({ pos: tileCentre({ x: 8, y: 1 }), step: { x: 8, y: 1 }, dest: { x: 8, y: 4 } })
      // 7,1 and 8,2 are equally near: the lower tile index wins.
      expect(after.actors[0]).toMatchObject({ pos: tileCentre({ x: 7, y: 1 }), step: null, dest: null })
    })
    it('never moves them somewhere cut off from the entrance', () => {
      const input = testPackInput()
      const post = (x: number, y: number) => ({ prop: 'post', at: { x, y } })
      const walled = loadPack({ ...input, map: { ...input.map, decor: [post(1, 3), post(2, 2)] } })
      // 1,2 is now a pocket. It is as near to the post at 1,3 as 2,3 is, and has a lower index.
      const cases = [
        [{ x: 1, y: 3 }, { x: 2, y: 3 }],
        [{ x: 1, y: 2 }, { x: 2, y: 1 }],
      ]
      for (const [inside, outside] of cases) {
        const world = good()
        world.actors = world.actors.map((a) => (a.kind === 'player' ? { ...a, pos: tileCentre(inside), dest: null, step: null } : a))
        expect(parseWorld(world, walled).actors[0].pos).toEqual(tileCentre(outside))
      }
    })
    it('rescues someone from inside a wall', () => {
      expect(load({ pos: { x: 10, y: 10 } }).after.actors[0].pos).toEqual(tileCentre({ x: 2, y: 1 }))
    })
    it('frees a player whose edge overlaps it, who could not steer away', () => {
      const { after } = load({ pos: { x: 7900, y: 1500 } })
      expect(after.actors[0].pos).toEqual(tileCentre({ x: 7, y: 1 }))
    })
    it('only forgets the walk when just the way ahead is taken', () => {
      const { before, after } = load({ pos: tileCentre({ x: 7, y: 1 }), step: { x: 8, y: 1 }, dest: { x: 8, y: 1 } })
      expect(after.actors[0]).toEqual({ ...before.actors[0], step: null, dest: null })
    })
    it('leaves everyone else exactly as they were', () => {
      const { before, after } = load({ pos: tileCentre({ x: 8, y: 1 }) })
      expect(after.actors.length).toBeGreaterThan(1)
      expect(after.actors.slice(1)).toEqual(before.actors.slice(1))
      const fine = good()
      expect(parseWorld(fine, pack)).toEqual(fine)
    })
  })
})
