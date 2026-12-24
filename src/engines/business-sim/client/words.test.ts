// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { testPack } from './testHelpers'
import { lockedText, toastFor } from './words'

describe('toastFor', () => {
  it('tells a lost customer from one who only skipped an extra stop', () => {
    const gaveUp = (scored: boolean, happy: boolean) => toastFor({ type: 'gaveUp', visitId: 'v1', scored, happy }, testPack())
    expect(gaveUp(false, false)).toEqual({ icon: '💨', text: 'A customer got tired of waiting.' })
    expect(gaveUp(true, true)).toEqual({ icon: '👋', text: 'A customer left early, but was still happy.' })
    expect(gaveUp(true, false)).toEqual({ icon: '👋', text: 'A customer left early.' })
  })
  it('says where somebody asks for a job that has news, and nothing for any other', () => {
    const plain = testPack()
    const [def] = plain.tasks
    const pack = { ...plain, tasks: [{ ...def, news: 'Ring ring! {place} needs you.' }] }
    const place = plain.facilities[0]
    const asked = { type: 'asked' as const, defId: def.id, facilityId: place.id }
    expect(toastFor(asked, pack)).toEqual({ icon: def.icon, text: `Ring ring! ${place.label} needs you.` })
    expect(toastFor(asked, plain)).toBeNull()
  })
  it('says what was put back', () => {
    const pack = testPack()
    const cloth = pack.items.find((i) => i.id === 'cloth')!
    expect(toastFor({ type: 'putBack', item: 'cloth', qty: 2 }, pack)).toEqual({
      icon: cloth.icon, text: `You put back: ${cloth.label.toLowerCase()}`,
    })
  })
})

describe('lockedText', () => {
  const locked = (counter: string, have: number, need: number) =>
    lockedText({ missingUpgrades: [], missingCounters: [{ counter, have, need }] } as never, testPack())

  it('says how many more times a job has to be done', () => {
    const task = testPack().tasks[0]
    expect(locked(`task.${task.id}`, 1, 3)).toBe(`${task.label}: 2 more times`)
    expect(locked(`task.${task.id}`, 2, 3)).toBe(`${task.label}: 1 more time`)
  })
})
