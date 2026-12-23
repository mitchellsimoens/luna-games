import { describe, expect, it } from 'vitest'
import { partnerPackInput } from '../systems/partnerPack'
import type { PackInput } from './schema'
import { loadPack, PackError } from './validate'

type Facility = PackInput['facilities'][number]

const problems = (input: PackInput): string => {
  try {
    loadPack(input)
  } catch (e) {
    if (e instanceof PackError) return e.problems.join('\n')
    throw e
  }
  return ''
}

const changed = (id: string, change: Partial<Facility>): PackInput => {
  const input = partnerPackInput({ sold: true })
  return { ...input, facilities: input.facilities.map((f) => (f.id === id ? { ...f, ...change } : f)) }
}

describe('partner checks', () => {
  it('accepts partners, sold or open from the start', () => {
    expect(problems(partnerPackInput())).toBe('')
    expect(problems(partnerPackInput({ sold: true }))).toBe('')
  })

  it.each([
    ['bay1', { partner: 'nowhere' }, 'unknown partner "nowhere"'],
    ['bay1', { slots: [{ x: 6, y: 1 }, { x: 6, y: 2 }] }, 'exactly one customer spot'],
    ['nook1', { slots: [] }, 'exactly one customer spot'],
    ['nook1', { tags: ['bay'] }, 'can be reserved'],
    ['bay2', { partner: 'nook1' }, 'partner of more than one'],
    ['nook1', { partner: 'nook2' }, 'cannot have a partner of its own'],
    ['bay1', { partner: 'nook2' }, 'same section'],
    ['nook1', { partnerTask: undefined }, 'needs a "partnerTask"'],
    ['nook1', { partnerTask: 'nothing' }, 'unknown task "nothing"'],
    ['front', { partnerTask: 'tidy' }, 'is nobody\'s partner'],
  ])('rejects %s with %o', (id, change, message) => {
    expect(problems(changed(id, change))).toContain(message)
  })

  it('rejects a job for a partner that is done by hand', () => {
    const input = partnerPackInput()
    const tasks = input.tasks.map((t) => (t.id === 'tidy' ? { ...t, handsOn: true } : t))
    expect(problems({ ...input, tasks })).toContain('hands-on')
  })

  it('rejects an extra for an unknown upgrade, or paid with no place held', () => {
    const input = partnerPackInput()
    const [stayer] = input.archetypes
    const withStages = (stages: typeof stayer.stages) => ({ ...input, archetypes: [{ ...stayer, stages }] })
    const unknown = stayer.stages.map((s) => (s.kind === 'settle' ? { ...s, extra: { upgrade: 'nope', amount: 1 } } : s))
    expect(problems(withStages(unknown))).toContain('unknown upgrade "nope"')
    const late = [...stayer.stages, { id: 'more', kind: 'settle' as const, amount: 1, reason: 'More', extra: { upgrade: 'nooks', amount: 1 } }]
    expect(problems(withStages(late))).toContain('has no reserved place')
  })
})
