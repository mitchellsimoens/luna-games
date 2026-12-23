import { describe, expect, it } from 'vitest'
import { effectivePack, layoutKey } from '../content/layouts'
import { levelAt } from '../content/levels'
import type { PackInput } from '../content/schema'
import { loadPack, PackError } from '../content/validate'
import { tileCentre, tileOf } from '../core/grid'
import { randomInt } from '../core/rng'
import { TICKS_PER_SECOND, type Command, type World } from '../core/types'
import { bonusPercent } from './decor'
import { checkInvariants } from './invariants'
import { nextCommands } from './policy'
import { createSim, parseWorld } from './sim'
import { kit, play, type Kit } from './testKit'
import { towerPackInput } from './testTowerPack'

const pack = loadPack(towerPackInput())
const THREE_MINUTES = 3 * 60 * TICKS_PER_SECOND
const levelOf = (w: World, id: string) => levelAt(pack, tileOf(w.actors.find((a) => a.id === id)!.pos))

function problems(change: (input: PackInput) => void): string {
  const input = structuredClone(towerPackInput())
  change(input)
  try {
    loadPack(input)
    return ''
  } catch (err) {
    if (!(err instanceof PackError)) throw err
    return err.problems.join('\n')
  }
}
const spotIn = (input: PackInput, id: string) => input.decorating!.spots.find((s) => s.id === id)!

describe('spots and levels', () => {
  it('keeps a spot on one level', () => {
    expect(problems((i) => void (spotIn(i, 'loft').area = { x: 8, y: 1, w: 11, h: 3 }))).toMatch(/spot "loft" covers more than one level/)
  })

  it('never lets a layout cover a lift', () => {
    const onStop = { at: { x: 23, y: 4 }, work: { x: 24, y: 4 }, slots: [{ x: 24, y: 3 }] }
    const found = problems((i) => {
      spotIn(i, 'attic').area = { x: 23, y: 1, w: 4, h: 4 }
      spotIn(i, 'attic').layouts![1].facilities!.bay3 = onStop
    })
    expect(found).toMatch(/spot "attic", layout "swap": "bay3" covers a lift/)
  })

  it('checks upstairs layouts all the way from the entrance, ride included', () => {
    // The work spot ends up under the bay itself.
    const shut = { at: { x: 18, y: 1 }, work: { x: 18, y: 1 }, slots: [{ x: 17, y: 1 }] }
    expect(problems((i) => void (spotIn(i, 'loft').layouts![1].facilities!.bay2 = shut))).toMatch(/layout "swap".*cannot be reached/)
  })
})

/** Everything bought, the top floor swapped and painted. */
function decorated(): Kit {
  const k = kit(towerPackInput())
  k.edit((w) => void (w.wallet = 1000))
  const commands: Command[] = [
    { type: 'buy', upgradeId: 'upper', level: 0 },
    { type: 'buy', upgradeId: 'helper', level: 0 },
    { type: 'arrange', spotId: 'loft', layout: 1 },
    { type: 'decorate', spotId: 'loft', partId: 'floor', option: 2 },
  ]
  for (const c of commands) k.sim.enqueue(c)
  k.run(1)
  return k
}

describe('upstairs with a changed layout', () => {
  it('does its jobs, leaves money in piles, tidies the partner and pays the bonus', () => {
    const k = decorated()
    expect(k.world().counters[layoutKey('loft')]).toBe(1)
    expect(bonusPercent(k.world(), pack, 'bay2')).toBe(10)
    const done = new Set<string>()
    const piles: number[] = []
    play(pack, {
      ticks: 4000,
      from: k.world(),
      onTick: (_w, events) => {
        for (const e of events) {
          if (e.type === 'taskDone') done.add(`${e.defId}@${e.facilityId}`)
          if (e.type === 'leftMoney' && e.facilityId === 'bay2') {
            expect(e.at).toEqual(tileCentre({ x: 18, y: 2 }))
            piles.push(e.amount)
          }
        }
      },
    })
    expect([...done]).toEqual(expect.arrayContaining(['reset@bay2', 'tidy@nook2', 'gather@bay2']))
    // 24 and a tenth more.
    expect(piles).toContain(26)
  })

  it('loads a save with people upstairs and keeps them where they are', () => {
    const k = decorated()
    k.put('player', { x: 18, y: 2 })
    const loaded = parseWorld(structuredClone(k.world()), pack)
    expect(levelOf(loaded, 'player')).toBe(1)
    expect(tileOf(loaded.actors[0].pos)).toEqual({ x: 18, y: 2 })
    expect(checkInvariants(loaded, pack)).toEqual([])
  })

  it('keeps only a few layouts worked out, and never a stale one', () => {
    const counters = (a: number, b: number) => ({ [layoutKey('loft')]: a, [layoutKey('attic')]: b })
    const moved = effectivePack(pack, counters(1, 0))
    expect(effectivePack(pack, counters(1, 0))).toBe(moved)
    expect(moved.facilities.find((f) => f.id === 'bay2')!.at).toEqual({ x: 18, y: 1 })
    expect(moved.map).toBe(pack.map)
    expect(levelAt(moved, { x: 18, y: 1 })).toBe(1)
    const back = effectivePack(moved, counters(0, 1))
    expect(back.facilities.find((f) => f.id === 'bay2')!.at).toEqual({ x: 16, y: 1 })
  })
})

/** A command a restless child might send: decorate, arrange or take the lift. */
function whim(rng: { rng: number }): Command {
  const spots = pack.decorating!.spots
  const spot = spots[randomInt(rng, spots.length)]
  const kind = randomInt(rng, 3)
  if (kind === 0) return { type: 'arrange', spotId: spot.id, layout: randomInt(rng, spot.layouts.length) }
  if (kind === 1) return { type: 'ride', liftId: 'car', level: randomInt(rng, 3) }
  const partId = spot.parts[randomInt(rng, spot.parts.length)]
  const options = pack.decorating!.parts.find((p) => p.id === partId)!.options.length
  return { type: 'decorate', spotId: spot.id, partId, option: randomInt(rng, options) }
}

function session(seed: number): { world: World; moved: number } {
  const sim = createSim(pack, seed)
  const rng = { rng: seed * 7 + 1 }
  let moved = 0
  for (let tick = 0; tick < THREE_MINUTES; tick++) {
    const shoppingList = ['upper', 'helper', 'top', 'runner']
    for (const c of nextCommands(sim.snapshot(), pack, { shoppingList, works: true })) sim.enqueue(c)
    if (tick % 30 === 0) sim.enqueue(whim(rng))
    const events = sim.step()
    moved += events.filter((e) => e.type === 'command' && e.ok && e.command.type === 'arrange' && e.command.spotId !== 'nook').length
    const broken = checkInvariants(sim.snapshot(), pack)
    if (broken.length > 0) throw new Error(`seed ${seed}, tick ${sim.snapshot().tick}: ${broken.join('; ')}`)
  }
  return { world: sim.snapshot(), moved }
}

describe('many layout changes', () => {
  it('forgets old combinations and still works each one out rightly', () => {
    const input = towerPackInput()
    for (const spot of input.decorating!.spots.slice(1))
      spot.layouts!.push(...['c', 'd', 'e'].map((id) => ({ id, label: id })))
    const many = loadPack(input)
    const choose = (a: number, b: number) => effectivePack(many, { [layoutKey('loft')]: a, [layoutKey('attic')]: b })
    const first = choose(1, 0)
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) choose(a, b)
    const again = choose(1, 0)
    expect(again).not.toBe(first)
    expect(again.facilities).toEqual(first.facilities)
    expect(effectivePack(first, {})).toBe(many)
  })
})

describe('a decorated tower played at random', () => {
  it.each([1, 6, 11, 16])('seeds from %i break no rules', (from) => {
    let moved = 0
    for (let seed = from; seed < from + 5; seed++) {
      const run = session(seed)
      moved += run.moved
      expect(run.world.counters['visits.done'] ?? 0, `seed ${seed}`).toBeGreaterThan(0)
    }
    expect(moved).toBeGreaterThan(0)
  }, 90_000)
})
