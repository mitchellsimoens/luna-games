import { Object3D } from 'three'
import { describe, expect, it } from 'vitest'
import { showsLock, showsPlan, spin } from './facilities'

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
