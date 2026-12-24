import { describe, expect, it } from 'vitest'
import { gardenPackInput, kerbPackInput, outdoorPackInput } from '../systems/testOutdoorPack'
import { lanePackInput } from '../systems/testPack'
import type { PackInput } from './schema'
import { loadPack, PackError } from './validate'

const problems = (input: PackInput): string => {
  try {
    loadPack(input)
  } catch (e) {
    if (e instanceof PackError) return e.problems.join('\n')
    throw e
  }
  return ''
}
const changed = (make: () => PackInput, change: (p: PackInput) => void): string => {
  const input = make()
  change(input)
  return problems(input)
}
const facility = (p: PackInput, id: string) => p.facilities.find((f) => f.id === id)!

describe('upkeep and growing', () => {
  it('accepts the test packs', () => {
    expect(problems(outdoorPackInput())).toBe('')
    expect(problems(kerbPackInput())).toBe('')
    expect(problems(gardenPackInput())).toBe('')
  })

  it('refuses jobs that do not exist, or need what the place cannot hold', () => {
    expect(changed(outdoorPackInput, (p) => void (facility(p, 'bay1').upkeep!.task = 'nope'))).toContain('upkeep of "bay1" uses unknown task "nope"')
    expect(changed(outdoorPackInput, (p) => void (facility(p, 'plot').grows!.steps[0].task = 'nope'))).toContain('growing at "plot" uses unknown task "nope"')
    expect(changed(outdoorPackInput, (p) => void (facility(p, 'bay1').upkeep!.task = 'make'))).toContain('upkeep of "bay1" uses task "make", which needs "part" from a place that does not stock it')
    expect(changed(outdoorPackInput, (p) => void (facility(p, 'plot').grows!.again = 'skim'))).toContain('starts over at "skim", which is none of its steps')
  })

  it('counts bloomed for goals', () => {
    expect(changed(outdoorPackInput, (p) => void p.goals!.push({ id: 'flowers', label: 'Flowers', counter: 'bloomed', target: 2 }))).toBe('')
  })
})

type Stages = PackInput['archetypes'][number]['stages']
const stages = (change: (s: Stages) => Stages) => changed(kerbPackInput, (p) => void (p.archetypes[1].stages = change(p.archetypes[1].stages)))
const without = (id: string) => stages((s) => s.filter((x) => x.id !== id))

describe('getting out of a car', () => {
  it('is only for customers on a lane', () => {
    expect(changed(kerbPackInput, (p) => void p.archetypes[0].stages.splice(4, 0, { id: 'out', kind: 'getOut', to: { x: 8, y: 10 } }))).toContain('customer "stayer" stage "out" gets out, but does not come on a lane')
  })

  it('needs the car to be standing at its place', () => {
    expect(without('pullUp')).toContain('stage "out" gets out before the car has reached its place')
    expect(without('book')).toContain('has no reserved place')
  })

  it('needs a floor tile next to the place', () => {
    const to = (x: number, y: number) => stages((s) => s.map((x_) => (x_.kind === 'getOut' ? { ...x_, to: { x, y } } : x_)))
    expect(to(8, 9)).toContain('stage "out" gets out at 8,9, which is not next to the place at 8,11')
    expect(to(7, 11)).toContain('stage "out" gets out at 7,11, which is not floor')
  })

  it('may not be done twice, or only on some ways through', () => {
    expect(stages((s) => [...s.slice(0, 4), { id: 'again', kind: 'getOut', to: { x: 8, y: 10 } }, ...s.slice(4)])).toContain('stage "again" gets out when already on foot')
    expect(
      stages((s) => [
        ...s.slice(0, 3),
        { id: 'maybe', kind: 'choose', options: [{ weight: 1, goto: 'out' }, { weight: 1, goto: 'hello' }] },
        ...s.slice(3),
      ]),
    ).toContain('stage "hello" can be reached both in the car and on foot')
  })

  it('refuses another driver going past the place where a car may be left standing', () => {
    const out = changed(kerbPackInput, (p) => {
      p.facilities.push({ id: 'hatch', label: 'Hatch', icon: 'H', prop: 'box', tags: ['hatch'], at: { x: 9, y: 10 }, work: { x: 8, y: 9 }, slots: [{ x: 10, y: 11 }] })
      p.map.sections!.find((s) => s.id === 'side')!.doors = [{ id: 'north', tiles: [{ x: 5, y: 0 }] }]
      p.archetypes.push({
        ...p.archetypes[1], id: 'passer',
        stages: [
          { id: 'line', kind: 'queue', queue: 'lane', patient: true },
          { id: 'book', kind: 'reserve', tag: 'hatch' },
          { id: 'go', kind: 'walk' },
          { id: 'done', kind: 'release' },
        ],
      })
      facility(p, 'hatch').unlocked = false
      p.upgrades!.find((u) => u.id === 'side')!.effects.push({ kind: 'unlockFacility', facility: 'hatch' })
    })
    expect(out).toContain('customer "passer" would drive past 8,11, where a car may be left standing')
  })

  it('still wants a wall between floor and lane where nobody gets out', () => {
    const rows = ['##########', '#........#', '#........#', '########.#', '~~~~~~~~~~~~']
    expect(changed(lanePackInput, (p) => void (p.map.sections!.find((s) => s.id === 'side')!.rows = rows))).toContain('with no wall between them')
  })

  it('keeps places used on foot and places driven to apart', () => {
    const out = changed(kerbPackInput, (p) => void p.archetypes[0].stages.splice(1, 1, { id: 'book', kind: 'reserve', tag: 'window' }))
    expect(out).toContain('facility "window" is used by "rider" on the lane and "stayer" on foot')
  })
})
