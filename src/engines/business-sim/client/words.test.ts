// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { testPack } from './testHelpers'
import { toastFor } from './words'

describe('toastFor', () => {
  it('says what was put back', () => {
    const pack = testPack()
    const cloth = pack.items.find((i) => i.id === 'cloth')!
    expect(toastFor({ type: 'putBack', item: 'cloth', qty: 2 }, pack)).toEqual({
      icon: cloth.icon, text: `You put back: ${cloth.label.toLowerCase()}`,
    })
  })
})
