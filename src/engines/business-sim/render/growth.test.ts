import { describe, expect, it } from 'vitest'
import { loadPack } from '../content/validate'
import { threeSectionInput } from '../systems/testPack'
import { Growth, GROW_SECONDS, LINGER_SECONDS } from './growth'

const pack = loadPack(threeSectionInput())
const near = { x: 10, y: 4 }
const far = { x: 11, y: 10 }
const make = (animated = true) => new Growth(pack, animated)

describe('Growth', () => {
  it('shows what is open in a loaded game at once', () => {
    const g = make()
    g.update(['annex'], 0)
    expect(g.rise('annex', far)).toBe(1)
    expect(g.rise('main', near)).toBe(1)
    expect(g.rise('yard', near)).toBe(0)
    expect(g.rising()).toBeNull()
  })

  it('raises a section opened during play, starting at its door, and is done after a second', () => {
    const g = make()
    g.update([], 0.05)
    g.update(['annex'], 0.05)
    expect(g.rising()).toBe('annex')
    g.update(['annex'], GROW_SECONDS * 0.4)
    expect(g.rise('annex', near)).toBeGreaterThan(g.rise('annex', far))
    expect(g.rise('annex', far)).toBeLessThan(1)
    g.update(['annex'], GROW_SECONDS * 0.6)
    expect(g.rise('annex', near)).toBe(1)
    expect(g.rise('annex', far)).toBe(1)
    g.update(['annex'], 1)
    expect(g.rising()).toBeNull()
  })

  it('starts from the door to the open building, not from doors that lead onward', () => {
    const g = make()
    g.update([], 0)
    g.update(['annex'], GROW_SECONDS * 0.3)
    // Next to the annex's other door, which leads to the yard.
    expect(g.rise('annex', { x: 10, y: 8 })).toBeLessThan(g.rise('annex', near))
    const after = make()
    after.update(['yard'], 0)
    after.update(['yard', 'annex'], GROW_SECONDS * 0.3)
    expect(after.rise('annex', { x: 10, y: 8 })).toBeGreaterThan(g.rise('annex', { x: 10, y: 8 }))
  })

  it('raises two sections bought together one after the other', () => {
    const g = make()
    const both = ['annex', 'yard']
    g.update([], 0)
    g.update(['annex'], 0)
    g.update(both, 0)
    expect(g.rising()).toBe('annex')
    g.update(both, GROW_SECONDS)
    expect(g.rise('annex', far)).toBe(1)
    expect(g.rise('yard', { x: 5, y: 8 })).toBe(0)
    g.update(both, LINGER_SECONDS)
    expect(g.rising()).toBe('yard')
    g.update(both, GROW_SECONDS)
    expect(g.rise('yard', { x: 8, y: 10 })).toBe(1)
    const gap = make()
    gap.update([], 0)
    gap.update(both, 600)
    expect(gap.rise('yard', { x: 8, y: 10 })).toBe(1)
    expect(gap.rising()).toBeNull()
  })

  it('stops asking to be looked at once somebody looks away, but still finishes', () => {
    const g = make()
    g.update([], 0)
    g.update(['annex'], 0.1)
    g.lookAway()
    g.update(['annex'], 0.1)
    expect(g.rising()).toBeNull()
    g.update(['annex', 'yard'], 2)
    expect(g.rise('annex', far)).toBe(1)
    expect(g.rising()).toBe('yard')
  })

  it('waits while no time passes, then ends fully built after a long gap', () => {
    const g = make()
    g.update([], 0)
    g.update(['annex'], 0)
    g.update(['annex'], 0)
    expect(g.rise('annex', near)).toBe(0)
    g.update(['annex'], 600)
    expect(g.rise('annex', far)).toBe(1)
    expect(g.rising()).toBeNull()
  })

  it('never replays after a reset, and forgets sections that are gone', () => {
    const g = make()
    g.update([], 0)
    g.update(['annex'], 0.1)
    g.reset()
    g.update(['annex', 'yard'], 0)
    expect(g.rise('annex', far)).toBe(1)
    expect(g.rise('yard', far)).toBe(1)
    g.reset()
    g.update([], 0)
    expect(g.rise('annex', near)).toBe(0)
  })

  it('simply appears when motion is reduced', () => {
    const g = make(false)
    g.update([], 0)
    g.update(['annex'], 0)
    expect(g.rise('annex', far)).toBe(1)
    expect(g.rising()).toBeNull()
  })
})
