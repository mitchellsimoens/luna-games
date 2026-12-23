import { describe, expect, it } from 'vitest'
import { showsLock, showsPlan } from './facilities'

describe('the lock over a closed place', () => {
  it('is shown until the place is open', () => {
    expect(showsLock({}, false)).toBe(true)
    expect(showsLock({}, true)).toBe(false)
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
