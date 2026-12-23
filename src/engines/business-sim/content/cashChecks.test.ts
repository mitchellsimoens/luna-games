import { describe, expect, it } from 'vitest'
import { cashPackInput } from '../systems/testCashPack'
import { testPackInput } from '../systems/testPack'
import type { PackInput } from './schema'
import { loadPack, PackError } from './validate'

function problems(change: (input: PackInput) => void): string {
  const input = cashPackInput()
  change(input)
  try {
    loadPack(input)
  } catch (e) {
    return (e as PackError).message
  }
  return ''
}
const task = (p: PackInput, id: string) => p.tasks.find((t) => t.id === id)!

describe('money left behind: pack checks', () => {
  it('accepts a sound pack, and keeps settle paying at once by default', () => {
    expect(() => loadPack(cashPackInput())).not.toThrow()
    const settle = loadPack(testPackInput()).archetypes[0].stages.find((s) => s.kind === 'settle')
    expect(settle).toMatchObject({ leaves: false })
  })
  it('needs both jobs to exist and differ', () => {
    expect(problems((p) => (p.cash!.collect = 'nothing'))).toMatch(/unknown task "nothing"/)
    expect(problems((p) => (p.cash!.bank = 'gather'))).toMatch(/must differ/)
  })
  it('needs the player, and no role, to have the skill of both', () => {
    expect(problems((p) => (p.player.skills = p.player.skills.filter((s) => s !== 'money')))).toMatch(/the player cannot do task "gather"/)
    expect(problems((p) => p.roles![0].skills.push('money'))).toMatch(/role "helper" could do "stash"/)
  })
  it('keeps them plain jobs that only the money opens', () => {
    expect(problems((p) => (task(p, 'gather').handsOn = true))).toMatch(/"gather" must be a plain job/)
    expect(problems((p) => (task(p, 'stash').needs = [{ item: 'cloth', from: 'hands' }]))).toMatch(/"stash" must be a plain job/)
    expect(problems((p) => (p.archetypes[0].stages[6] = { id: 'done', kind: 'release', task: 'gather' }))).toMatch(/"gather" is used by something else/)
  })
  it('needs a till that is there from the start', () => {
    expect(problems((p) => (p.cash!.till = 'nowhere'))).toMatch(/unknown facility "nowhere"/)
    expect(problems((p) => (p.cash!.till = 'bay2'))).toMatch(/till "bay2" must be open from the start/)
  })
  it('only lets money be left with pack.cash and a place still held', () => {
    expect(problems((p) => delete p.cash)).toMatch(/leaves money, but the pack has no "cash"/)
    const stages = (p: PackInput) => p.archetypes[0].stages
    expect(problems((p) => stages(p).push(stages(p).splice(5, 1)[0]))).toMatch(/stage "pay" has no reserved place/)
  })
})
