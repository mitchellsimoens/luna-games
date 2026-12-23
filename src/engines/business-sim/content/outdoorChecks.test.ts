import { describe, expect, it } from 'vitest'
import { outdoorPackInput } from '../systems/testOutdoorPack'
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

