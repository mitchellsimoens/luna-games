import type { Mesh } from 'three'
import { describe, expect, it } from 'vitest'
import { sceneKit } from './kit'
import { build, meshesIn } from './testProp'

describe('the lift and the upstairs hall', () => {
  it.each(['lift', 'hallTable', 'hallLamp'])('draws a %s as one mesh that stays on its tile', (name) => {
    const model = build(sceneKit.props, name, 1, 1)
    expect(meshesIn(model)).toBe(1)
    const { geometry } = model.object as Mesh
    geometry.computeBoundingBox()
    const { min, max } = geometry.boundingBox!
    expect(Math.max(-min.x, max.x, -min.z, max.z)).toBeLessThan(0.56)
    expect(max.y).toBeLessThan(1.7)
  })

  it('leaves room to stand in front of the lift doors', () => {
    const { geometry } = build(sceneKit.props, 'lift', 1, 1).object as Mesh
    const at = geometry.attributes.position
    for (let i = 0; i < at.count; i++) if (at.getY(i) > 0.1) expect(at.getZ(i)).toBeLessThan(-0.25)
  })
})
