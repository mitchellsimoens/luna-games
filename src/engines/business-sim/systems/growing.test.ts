import { describe, expect, it } from 'vitest'
import type { PackInput } from '../content/schema'
import { loadPack } from '../content/validate'
import type { World } from '../core/types'
import { placeSigns } from '../render/signsOfPlace'
import { decorBonus } from './decor'
import { bloomPercent, growOf, totalPercent } from './growing'
import { levelPackInput } from './levelPack'
import { parseWorld } from './sim'
import { kit, openTaskOf, play, type Kit } from './testKit'
import { outdoorPackInput, plot } from './testOutdoorPack'
import { testPackInput } from './testPack'

const quiet = (change: (p: PackInput) => void = () => {}) => {
  const input = outdoorPackInput()
  input.arrivals.firstTick = 1_000_000
  input.facilities.find((f) => f.id === 'bay1')!.upkeep = undefined
  change(input)
  return kit(input)
}
const pack = loadPack(outdoorPackInput())
const at = (w: World) => growOf(w, pack, 'plot')!
const doTask = (k: Kit, defId: string) => {
  k.sim.enqueue({ type: 'goToTask', taskId: openTaskOf(k.world(), defId)!.id })
  expect(k.run(300, (w) => !openTaskOf(w, defId))).toBe(true)
}

describe('growing', () => {
  it('is planted, watered, blooms for a while, and starts over at its last step', () => {
    const k = quiet()
    k.run(1)
    expect(at(k.world())).toEqual({ step: 0, phase: 'need' })
    expect(openTaskOf(k.world(), 'plant')!.key).toBe('grow:plot')
    doTask(k, 'plant')
    expect(at(k.world())).toEqual({ step: 0, phase: 'wait' })
    const planted = k.world().tick
    k.run(200, (w) => at(w).phase === 'need')
    expect(k.world().tick - planted).toBe(60)
    expect(at(k.world())).toEqual({ step: 1, phase: 'need' })
    doTask(k, 'water')
    k.run(200, (w) => at(w).phase === 'bloom')
    expect(k.world().counters.bloomed).toBe(1)
    expect(bloomPercent(k.world(), pack)).toBe(20)
    const bloomed = k.world().tick
    k.run(300, (w) => at(w).phase !== 'bloom')
    expect(k.world().tick - bloomed).toBe(200)
    expect(at(k.world())).toEqual({ step: 1, phase: 'need' })
    expect(bloomPercent(k.world(), pack)).toBe(0)
  })

  it('can start over at an earlier step, and never dies while left alone', () => {
    const k = quiet((p) => void (p.facilities.find((f) => f.id === 'plot')!.grows!.again = 'plant'))
    k.run(3000)
    expect(at(k.world())).toEqual({ step: 0, phase: 'need' })
    doTask(k, 'plant')
    k.run(100, (w) => at(w).phase === 'need')
    doTask(k, 'water')
    k.run(400, (w) => openTaskOf(w, 'plant') !== undefined)
    expect(at(k.world())).toEqual({ step: 0, phase: 'need' })
  })

  it('adds at most 25 for all places together, and never more than 40 with decorating', () => {
    expect(totalPercent(0, 0)).toBe(0)
    expect(totalPercent(10, 20)).toBe(30)
    expect(totalPercent(25, 25)).toBe(40)
    expect(totalPercent(50, 25)).toBe(50)
    expect(totalPercent(50, 0)).toBe(50)
    const two = outdoorPackInput()
    two.facilities.push(plot('plot2', 4, 6))
    const k = kit(two)
    k.run(1)
    k.edit((w) => {
      for (const id of ['plot', 'plot2']) Object.assign(w.counters, { [`grow.${id}`]: 5, [`growAt.${id}`]: 9999 })
    })
    expect(bloomPercent(k.world(), loadPack(two))).toBe(25)
    expect(decorBonus(k.world(), loadPack(two), 'bay1', 24)).toBe(6)
    expect(decorBonus(k.world(), loadPack(two), undefined, 24)).toBe(6)
  })

  it('pays more on payments while in bloom', () => {
    const k = quiet((p) => void (p.arrivals.firstTick = 5))
    k.run(1)
    k.edit((w) => void Object.assign(w.counters, { 'grow.plot': 5, 'growAt.plot': 1_000_000 }))
    k.put('player', { x: 3, y: 2 })
    k.run(1200, (w) => w.ledger.some((e) => e.reason === 'Stay'))
    expect(k.world().ledger.find((e) => e.reason === 'Stay')!.amount).toBe(29)
  })

  it('is looked after by a helper and comes back from a save in every state', () => {
    const k = quiet()
    k.sim.enqueue({ type: 'buy', upgradeId: 'helper', level: 0 })
    const seen = new Set<string>()
    k.run(900, (w) => {
      const state = w.counters['grow.plot']
      if (state !== undefined && !seen.has(String(state))) {
        seen.add(String(state))
        expect(parseWorld(JSON.parse(JSON.stringify(w)), pack)).toEqual(w)
      }
      return false
    })
    expect(seen.size).toBeGreaterThanOrEqual(5)
    expect(k.world().counters.bloomed).toBeGreaterThan(1)
  })

  it('starts again from the first step when a save names a step that is gone', () => {
    const k = quiet()
    k.run(1)
    k.edit((w) => void (w.counters['grow.plot'] = 99))
    expect(at(k.world())).toEqual({ step: 0, phase: 'need' })
  })

  it('works upstairs too, done by the scripted player', () => {
    const input = levelPackInput()
    input.player.skills.push('garden')
    input.tasks.push({ id: 'water', label: 'Water', icon: 'W', skill: 'garden', ticks: 10, priority: 6 })
    input.facilities.find((f) => f.id === 'bay2')!.grows = { steps: [{ task: 'water', ticks: 50 }], bonus: 10, lasts: 100 }
    const world = play(loadPack(input), { ticks: 2400, shoppingList: ['upper'] })
    expect(world.counters.bloomed).toBeGreaterThan(1)
  })

  it('leaves a pack without it exactly as before', () => {
    const plain = play(loadPack(testPackInput()), { ticks: 1500, shoppingList: ['helper'] })
    const input = testPackInput()
    input.tasks.push({ id: 'water', label: 'Water', icon: 'W', skill: 'reset', ticks: 10, priority: 2 })
    input.facilities.find((f) => f.id === 'bay2')!.grows = { steps: [{ task: 'water', ticks: 50 }], bonus: 10, lasts: 100 }
    expect(play(loadPack(input), { ticks: 1500, shoppingList: ['helper'] })).toEqual(plain)
  })
})

describe('telling a thirsty bloom from a young plant', () => {
  it('remembers that a place has been in bloom', () => {
    const k = quiet()
    k.run(1)
    expect(placeSigns(k.world(), pack, 'plot').grow?.again).toBeFalsy()
    doTask(k, 'plant')
    k.run(200, (w) => at(w).phase === 'need')
    expect(placeSigns(k.world(), pack, 'plot').grow?.again).toBeFalsy()
    doTask(k, 'water')
    k.run(200, (w) => at(w).phase === 'bloom')
    k.run(400, (w) => at(w).phase === 'need')
    expect(placeSigns(k.world(), pack, 'plot').grow).toEqual({ step: 1, phase: 'need', again: true })
  })
})
