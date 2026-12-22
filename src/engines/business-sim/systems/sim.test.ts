import { describe, expect, it } from 'vitest'
import { loadPack } from '../content/validate'
import type { PackInput } from '../content/schema'
import type { Command } from '../core/types'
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
    ['a player in a wall', (w) => void (w.actors[0].pos = { x: 10, y: 10 })],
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
})
