import type { Mesh } from 'three'
import { describe, expect, it } from 'vitest'
import { describeKit, trianglesOf } from '../../../../tests/packs/describeKit'
import { loadCornerCafe } from '../pack/pack'
import { sceneKit } from './kit'

const pack = loadCornerCafe()

describe('the café furniture', () => {
  describeKit(pack, sceneKit)

  const drawn = (prop: string, stock: Record<string, number>, slots: 'free' | 'inUse' | 'blocked' = 'free', served: string[] = []) => {
    const { object, update } = sceneKit.props[prop]({ w: 1, h: 1 })
    update!({ id: prop, unlocked: true, slots: [slots], stock }, served)
    return trianglesOf(object as Mesh)
  }
  it.each([
    ['machine', { coffeeMix: 6 }],
    ['machine', { cocoaMix: 6 }],
    ['case', { pastry: 5 }],
    ['shelf', { coffee: 4 }],
    ['shelf', { cocoa: 4 }],
  ])('shows more on the %s with %o than when empty', (prop, stock) => {
    const [[item, full]] = Object.entries(stock)
    const amounts = [0, Math.ceil(full / 2), full].map((n) => drawn(prop, { [item]: n }))
    expect(amounts[1]).toBeGreaterThan(amounts[0])
    expect(amounts[2]).toBeGreaterThan(amounts[1])
  })
  it.each(['coffee', 'cocoa'])('shows a %s on the table while it is drunk, and none before it comes', (drink) => {
    expect(drawn('table', {}, 'inUse')).toBe(drawn('table', {}))
    expect(drawn('table', {}, 'inUse', [drink])).toBeGreaterThan(drawn('table', {}, 'inUse'))
  })
  it('shows a used table differently', () => {
    expect(drawn('table', {}, 'blocked')).not.toBe(drawn('table', {}))
  })
})
