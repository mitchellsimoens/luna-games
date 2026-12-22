// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { testPack } from './testHelpers'
import { toastFor } from './words'

describe('toastFor', () => {
  it('tells a lost customer from one who only skipped an extra stop', () => {
    const gaveUp = (scored: boolean, happy: boolean) => toastFor({ type: 'gaveUp', visitId: 'v1', scored, happy }, testPack())
    expect(gaveUp(false, false)).toEqual({ icon: '💨', text: 'A customer got tired of waiting.' })
    expect(gaveUp(true, true)).toEqual({ icon: '👋', text: 'A customer left early, but was still happy.' })
    expect(gaveUp(true, false)).toEqual({ icon: '👋', text: 'A customer left early.' })
  })
  it('says what was put back', () => {
    const pack = testPack()
    const cloth = pack.items.find((i) => i.id === 'cloth')!
    expect(toastFor({ type: 'putBack', item: 'cloth', qty: 2 }, pack)).toEqual({
      icon: cloth.icon, text: `You put back: ${cloth.label.toLowerCase()}`,
    })
  })
})
