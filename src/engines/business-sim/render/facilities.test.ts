import { describe, expect, it } from 'vitest'
import { showsLock } from './facilities'

describe('the lock over a closed place', () => {
  it('is shown until the place is open', () => {
    expect(showsLock({}, false)).toBe(true)
    expect(showsLock({}, true)).toBe(false)
  })

  it('is left off a partner, which shows nothing until it is bought', () => {
    expect(showsLock({ partnerTask: 'tidy' }, false)).toBe(false)
  })
})
