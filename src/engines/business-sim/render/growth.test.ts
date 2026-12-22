import { describe, expect, it } from 'vitest'
import { loadPack } from '../content/validate'
import { threeSectionInput } from '../systems/testPack'
import { Growth, GROW_SECONDS } from './growth'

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
