// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { testPackInput } from '../systems/testPack'
import type { PackInput } from './schema'
import { loadPack, PackError } from './validate'

type Endless = NonNullable<PackInput['endlessGoals']>[number]
const base: Endless = { id: 'walk', label: 'Walk {n}', counter: 'moved', target: 2, most: 4, reward: 5 }

function problems(...goals: Endless[]): string[] {
  try {
    loadPack({ ...testPackInput(), endlessGoals: goals })
    return []
  } catch (err) {
    return (err as PackError).problems
  }
}

describe('endless goal checks', () => {
  it('accepts counters that can always go up', () => {
    const counters = ['moved', 'visits.done', 'visits.done.stayer', 'earned', 'task.greet']
    expect(problems(...counters.map((counter, i) => ({ ...base, id: `g${i}`, counter, needs: ['shoes'] })))).toEqual([])
  })

  it.each([
    ['an unknown counter', { counter: 'nothing' }, 'endless goal "walk" watches unknown counter "nothing"'],
    ['a counter of hires', { counter: 'hired' }, 'endless goal "walk" watches "hired", which cannot go up for ever'],
    ['a counter of purchases', { counter: 'bought' }, 'endless goal "walk" watches "bought", which cannot go up for ever'],
    ['a counter of one upgrade', { counter: 'buy.shoes' }, 'endless goal "walk" watches "buy.shoes", which cannot go up for ever'],
    ['an unknown upgrade', { needs: ['nothing'] }, 'endless goal "walk" needs unknown upgrade "nothing"'],
    ['a first target above the most', { target: 5 }, 'endless goal "walk" starts above its most'],
  ])('refuses %s', (_, over, message) => {
    expect(problems({ ...base, ...over })).toEqual([message])
  })

  it('refuses the same id twice', () => {
    expect(problems(base, base)).toEqual(['duplicate endless goal id "walk"'])
  })
})
