import type { Mesh } from 'three'
import { describe, expect, it } from 'vitest'
import { describeKit, trianglesOf } from '../../../../tests/packs/describeKit'
import { loadHarborHouse } from '../pack/pack'
import { sceneKit } from './kit'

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
})
