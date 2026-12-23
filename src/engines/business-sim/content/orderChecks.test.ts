import { describe, expect, it } from 'vitest'
import { orderPackInput } from '../systems/orderPack'
import type { PackInput } from './schema'
import { loadPack, PackError } from './validate'

type Stage = PackInput['archetypes'][number]['stages'][number]
const stage = <K extends Stage['kind']>(input: PackInput, kind: K) =>
  input.archetypes[0].stages.find((s) => s.kind === kind) as Extract<Stage, { kind: K }>

function problems(change: (input: PackInput) => void): string {
  const input = structuredClone(orderPackInput())
  change(input)
  try {
    loadPack(input)
    return ''
  } catch (err) {
    if (err instanceof PackError) return err.problems.join('\n')
    throw err
  }
}

describe('orders in a pack', () => {
  it('accepts the order pack', () => expect(problems(() => {})).toBe(''))

  it('refuses a smallest order above the largest', () => {
    expect(problems((p) => Object.assign(stage(p, 'order'), { min: 4 }))).toContain('asks for at least 4 but at most 3')
  })

  it('refuses unknown items and upgrades', () => {
    const found = problems((p) =>
      stage(p, 'order').options.push({ item: 'nope', weight: 1 }, { item: 'gadget', weight: 1, needs: 'nothing' }),
    )
    expect(found).toContain('orders unknown item "nope"')
    expect(found).toContain('waits for unknown upgrade "nothing"')
  })

  it('needs one option that is always available', () => {
    expect(problems((p) => Object.assign(stage(p, 'order').options[0], { needs: 'extra' }))).toContain(
      'needs one option that is always available',
    )
  })

  it('refuses a price for something not ordered earlier', () => {
    expect(problems((p) => Object.assign(stage(p, 'settle'), { prices: { widget: 2 } }))).toContain(
      'prices "widget", which this customer cannot have ordered',
    )
    expect(
      problems((p) => {
        const stages = p.archetypes[0].stages
        const at = stages.findIndex((s) => s.kind === 'order')
        stages.splice(stages.length, 0, ...stages.splice(at, 1))
      }),
    ).toContain('prices "gadget"')
  })

  it('counts what is made only for items some order can ask for', () => {
    const goal = (counter: string) => (p: PackInput) => void p.goals!.push({ id: 'g', label: 'G', counter, target: 1 })
    expect(problems(goal('made.gadget'))).toBe('')
    expect(problems(goal('made.widget'))).toContain('watches unknown counter "made.widget"')
  })
})

describe('hands-on jobs in a pack', () => {
  it('refuses one used for restocking', () => {
    expect(problems((p) => Object.assign(p.tasks.find((t) => t.id === 'refill')!, { handsOn: true }))).toContain(
      'task "refill" is hands-on, so it cannot restock',
    )
  })

  it('refuses one left behind by a release', () => {
    expect(problems((p) => Object.assign(p.tasks.find((t) => t.id === 'reset')!, { handsOn: true }))).toContain(
      'task "reset" is hands-on, so no "release" can leave it',
    )
  })

  it('refuses a role that could never do anything', () => {
    expect(problems((p) => Object.assign(p.roles![0], { skills: ['assemble'] }))).toContain('role "helper" only has hands-on jobs')
  })
})
