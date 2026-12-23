import { describe, expect, it } from 'vitest'
import { testPackInput } from '../systems/testPack'
import type { PackInput, RushDef } from './schema'
import { loadPack, PackError } from './validate'

const rush: RushDef = {
  label: 'Surge', icon: 'S', everyTicks: 300, warnTicks: 60, lastTicks: 200,
  arrivals: 100, grow: 0, tipPercent: 30, cleanReward: 0, after: {},
}

const problems = (input: PackInput): string[] => {
  try {
    loadPack(input)
    return []
  } catch (err) {
    if (err instanceof PackError) return err.problems
    throw err
  }
}

describe('a pack with rushes', () => {
  it('loads', () => {
    expect(problems({ ...testPackInput(), rush: { ...rush, after: { hired: 1 } } })).toEqual([])
  })

  it('must warn later than the last rush ended', () => {
    expect(problems({ ...testPackInput(), rush: { ...rush, warnTicks: 300 } })).toEqual([
      'the rush warns no sooner than it starts: "warnTicks" must be less than "everyTicks"',
    ])
  })

  it('must wait only for counters that exist', () => {
    expect(problems({ ...testPackInput(), rush: { ...rush, after: { nothing: 1 } } })).toEqual([
      'the rush watches unknown counter "nothing"',
    ])
  })

  it.each(['rushes', 'rushes.clean', 'tips'])('lets a goal watch "%s"', (counter) => {
    const base = testPackInput()
    const goals = [...base.goals!, { id: 'surge', label: 'Surge', counter, target: 1 }]
    expect(problems({ ...base, goals })).toEqual([])
  })
})
