import { describe, expect, it } from 'vitest'
import { toastFor } from '../client/words'
import type { PackInput, RushDef } from '../content/schema'
import { loadPack } from '../content/validate'
import { hashState } from '../core/hash'
import { rushNow } from './rush'
import { createSim } from './sim'
import { hire, kit, play, type Kit } from './testKit'
import { testPackInput } from './testPack'

const EVERY = 300
const LASTS = 400

const surge: RushDef = {
  label: 'Surge', icon: 'S', everyTicks: EVERY, warnTicks: 60, lastTicks: LASTS,
  arrivals: 100, grow: 0, tipPercent: 30, cleanReward: 0, after: { hired: 1 },
}

/** Nobody tires of waiting, so every rush here is a clean one. */
function input(over: Partial<RushDef> = {}, extra = false): PackInput {
  const base = testPackInput()
  const archetypes = base.archetypes.map((a) => ({ ...a, patienceTicks: 1_000_000 }))
  const only = { ...archetypes[0], id: 'extra', weight: 1000, rushOnly: true }
  return { ...base, rush: { ...surge, ...over }, archetypes: extra ? [...archetypes, only] : archetypes }
}

const extras = (k: Kit) => k.world().visits.filter((v) => v.archetype === 'extra')

describe('customers who come only in a rush', () => {
  it('come while it is on, mostly them by weight, and never otherwise', () => {
    const def = input({}, true)
    const pack = loadPack(def)
    const k = kit(def)
    hire(k)
    const seen = new Map<string, string>()
    for (let i = 0; i < EVERY + LASTS + 200; i++) {
      const phase = rushNow(k.world(), pack).phase
      k.run(1)
      for (const v of extras(k)) if (!seen.has(v.id)) seen.set(v.id, phase)
    }
    expect(seen.size).toBeGreaterThan(0)
    expect([...new Set(seen.values())]).toEqual(['on'])
  })

  it('change nothing at all until the first rush', () => {
    const run = (extra: boolean) =>
      hashState(play(loadPack(input({ after: { hired: 99 } }, extra)), { ticks: 3000, seed: 3, shoppingList: ['helper'] }))
    expect(run(true)).toBe(run(false))
  })

  it('need a rush to come in, and the shared clock', () => {
    const calm = { ...input({}, true), rush: undefined }
    expect(() => loadPack(calm)).toThrow(/comes only in a rush/)
    const own = input({}, true)
    own.archetypes.at(-1)!.arrivals = { everyTicks: 100, max: 2 }
    expect(() => loadPack(own)).toThrow(/comes only in a rush/)
  })
})

describe('the reward for a clean rush', () => {
  const rewards = (over: Partial<RushDef>, lose = false) => {
    const pack = loadPack(input(over))
    const sim = createSim(pack, 1)
    sim.enqueue({ type: 'buy', upgradeId: 'helper', level: 0 })
    sim.step(EVERY + 1)
    if (lose) {
      const world = structuredClone(sim.snapshot())
      world.counters['visits.lost'] = 1
      sim.restore(world)
    }
    const events = sim.step(LASTS + EVERY)
    const world = sim.snapshot()
    return { world, events, entries: world.ledger.filter((e) => e.id.startsWith('rush:')) }
  }

  it('is paid once when its crowd has gone, into the ledger and what was earned', () => {
    const plain = rewards({})
    const paid = rewards({ cleanReward: 60 })
    expect(paid.entries).toMatchObject([{ id: 'rush:1:clean', amount: 60, tick: EVERY + LASTS + EVERY - 1 }])
    expect(paid.world.wallet - plain.world.wallet).toBe(60)
    const earned = ({ counters }: typeof plain.world) => counters.earned ?? 0
    expect(earned(paid.world) - earned(plain.world)).toBe(60)
  })

  it('is not paid when somebody gave up, or when there is none', () => {
    expect(rewards({ cleanReward: 60 }, true).entries).toEqual([])
    expect(rewards({}).entries).toEqual([])
  })

  it('is told when it is paid, not when the rush ends', () => {
    const pack = loadPack(input({ cleanReward: 60 }))
    expect(toastFor({ type: 'rush', phase: 'clean' }, pack)).toEqual({
      icon: '⭐', text: `Everybody was happy! +60 ${pack.currency.label}`,
    })
    expect(toastFor({ type: 'rush', phase: 'over' }, pack)!.text).toBe('Phew! The rush is over.')
  })
})
