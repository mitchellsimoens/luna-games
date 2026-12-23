import { describe, expect, it } from 'vitest'
import { sceneKit } from './kit'
import { build, drawnBy, meshesIn, show } from './testProp'

const bath = () => build(sceneKit.props, 'bathCorner', 1, 2)

describe('the bathroom corner', () => {
  it('is one mesh', () => expect(meshesIn(bath())).toBe(1))

  it('looks different once it has been used, and clean again after', () => {
    const model = bath()
    const clean = show(model, ['free'])
    expect(show(model, ['blocked'])).not.toBe(clean)
    expect(show(model, ['inUse'])).not.toBe(clean)
    expect(show(model, ['free'])).toBe(clean)
  })

  it('is drawn clean before anything has happened', () => {
    expect(drawnBy(bath())).toBe(show(bath(), ['free']))
  })
})
