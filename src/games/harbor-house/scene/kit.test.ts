import type { Mesh } from 'three'
import { describe, expect, it } from 'vitest'
import { describeKit, trianglesOf } from '../../../../tests/packs/describeKit'
import { loadHarborHouse } from '../pack/pack'
import { sceneKit } from './kit'

type Slot = 'free' | 'inUse' | 'blocked'

describe('the hotel furniture', () => {
  describeKit(loadHarborHouse(), sceneKit)

  it('shows a bed that needs making differently', () => {
    const { object, update } = sceneKit.props.bed({ w: 1, h: 2 })
    const drawn = (slot: 'free' | 'blocked') => {
      update!({ id: 'bed', unlocked: true, slots: [slot], stock: {} })
      return trianglesOf(object as Mesh)
    }
    expect(drawn('blocked')).not.toBe(drawn('free'))
  })

  const drawn = (prop: string, slots: Slot[], stock: Record<string, number> = {}) => {
    const { object, update } = sceneKit.props[prop]({ w: 5, h: 1 })
    update!({ id: prop, unlocked: true, slots, stock })
    return trianglesOf(object as Mesh)
  }
  it('shows a laid table, one in use and one that needs clearing differently', () => {
    const looks = (['free', 'inUse', 'blocked'] as const).map((s) => drawn('diningTable', [s]))
    expect(new Set(looks).size).toBe(3)
  })
  it.each(['spaghetti', 'pancakes'])('shows each plate of %s waiting on the shelf', (dish) => {
    const plates = [0, 1, 2, 3, 4].map((n) => drawn('pass', [], { [dish]: n }))
    plates.slice(1).forEach((n, i) => expect(n).toBeGreaterThan(plates[i]))
  })
})
