import { Matrix4, Object3D, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { showsLock, showsPlan, spin } from './facilities'
import { Rings } from './rings'

describe('the lock over a closed place', () => {
  it('is shown until the place is open', () => {
    expect(showsLock({}, false)).toBe(true)
    expect(showsLock({}, true)).toBe(false)
  })

  it('is left off scenery, which is not a thing to buy by itself', () => {
    expect(showsLock({ tags: ['scenery'] }, false)).toBe(false)
  })

  it('is left off a partner', () => {
    expect(showsLock({ partnerTask: 'tidy' }, false)).toBe(false)
  })
})

describe('the marked floor where a partner will stand', () => {
  it('is there until it is bought, because nobody can walk through it', () => {
    expect(showsPlan({ partnerTask: 'tidy', solid: true }, false)).toBe(true)
    expect(showsPlan({ partnerTask: 'tidy', solid: true }, true)).toBe(false)
  })

  it('is not drawn where people can walk, or for a place with a lock', () => {
    expect(showsPlan({ partnerTask: 'tidy', solid: false }, false)).toBe(false)
    expect(showsPlan({ solid: true }, false)).toBe(false)
  })
})

describe('a prop with a part that turns', () => {
  it('turns with time, and not at all when motion is reduced', () => {
    const turns = new Object3D()
    spin({ object: turns, turns }, 0.5, true)
    expect(turns.rotation.y).toBeGreaterThan(0)
    const still = new Object3D()
    spin({ object: still, turns: still }, 0.5, false)
    expect(still.rotation.y).toBe(0)
    expect(() => spin({ object: still }, 0.5, true)).not.toThrow()
  })
})

describe('the rings where jobs wait', () => {
  it('are all drawn as one, only where there is a job', () => {
    const rings = new Rings(4)
    rings.show([{ x: 1, y: 2 }, { x: 5, y: 6 }], 1.5)
    expect(rings.mesh.count).toBe(2)
    const at = new Matrix4()
    rings.mesh.getMatrixAt(1, at)
    expect(new Vector3().setFromMatrixPosition(at).distanceTo(new Vector3(5.5, 0.02, 6.5))).toBeLessThan(1e-6)
    rings.show([], 1)
    expect(rings.mesh.count).toBe(0)
    rings.dispose()
  })
})
