import type { Mesh } from 'three'
import { describe, expect, it } from 'vitest'
import { sceneKit } from './kit'
import { build, drawnBy, meshesIn, show } from './testProp'

const SIZES = [
  ['pool', 6, 3], ['poolChair', 1, 2], ['parasol', 1, 1], ['flowerBed', 2, 1], ['fountain', 2, 2], ['parkBench', 2, 1],
  ['tree', 1, 1], ['entranceCanopy', 6, 3], ['spinningDoor', 2, 1], ['valetStand', 1, 1], ['luggageCart', 1, 1],
] as const

describe('the things outdoors', () => {
  it.each(SIZES)('draws a %s as one mesh that keeps to its tiles', (name, w, h) => {
    const model = build(sceneKit.props, name, w, h)
    expect(meshesIn(model)).toBe(1)
    const { geometry } = model.object as Mesh
    geometry.computeBoundingBox()
    const { min, max } = geometry.boundingBox!
    expect(Math.max(-min.x, max.x)).toBeLessThan(w / 2 + 0.15)
    expect(Math.max(-min.z, max.z)).toBeLessThan(h / 2 + 0.15)
    expect(max.y).toBeLessThan(2.1)
  })

  it('shows a pool with leaves in it differently from a clear one', () => {
    const pool = build(sceneKit.props, 'pool', 6, 3)
    const unasked = drawnBy(pool)
    const clear = show(pool, [], { untidy: false })
    expect(unasked).toBe(clear)
    expect(show(pool, [], { untidy: true })).not.toBe(clear)
    expect(show(pool, [], { untidy: false })).toBe(clear)
  })

  it('shows soil, a sprout, a bud and a bloom', () => {
    const bed = build(sceneKit.props, 'flowerBed', 2, 1)
    const at = (step: number, phase: 'need' | 'wait' | 'bloom') => show(bed, [], { untidy: false, grow: { step, phase } })
    const [soil, sprout, bud, bloom] = [at(0, 'need'), at(0, 'wait'), at(1, 'wait'), at(1, 'bloom')]
    expect(new Set([soil, sprout, bud, bloom]).size).toBe(4)
    // Waiting for its second job, it still looks like a sprout.
    expect(at(1, 'need')).toBe(sprout)
  })

  it('is in bloom when nothing says how it grows', () => {
    const bed = build(sceneKit.props, 'flowerBed', 2, 1)
    const unasked = drawnBy(bed)
    expect(show(bed, [], { untidy: false, grow: { step: 0, phase: 'bloom' } })).toBe(unasked)
    expect(show(bed)).toBe(unasked)
  })
})
