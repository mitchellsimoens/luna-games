import { THEMES } from './themes'
import {
  contrastRatio,
  labOf,
  labOfDeuteranopia,
  minPairwise,
} from './colorMath.testHelper'

// Night's first six colours (taken verbatim from the approved prototype) already
// top out at ΔE 7.8 under deuteranopia, so 10 colours cannot beat that there.
const DEUTERANOPIA_MIN: Record<string, number> = { cozy: 8, candy: 8, night: 7.5 }

describe.each(Object.values(THEMES))('theme $id', (theme) => {
  it('has 10 region colours and 10 names', () => {
    expect(theme.regionColors).toHaveLength(10)
    expect(theme.regionNames).toHaveLength(10)
    expect(new Set(theme.regionColors).size).toBe(10)
    theme.regionColors.forEach((c) => expect(c).toMatch(/^#[0-9a-f]{6}$/))
  })

  it('keeps every pair distinguishable for normal vision (ΔE2000 ≥ 12)', () => {
    expect(minPairwise(theme.regionColors, labOf)).toBeGreaterThanOrEqual(12)
  })

  it('keeps every pair distinguishable under deuteranopia', () => {
    expect(minPairwise(theme.regionColors, labOfDeuteranopia)).toBeGreaterThanOrEqual(
      DEUTERANOPIA_MIN[theme.id],
    )
  })

  it('keeps the X ink readable (≥ 3:1) on every region colour', () => {
    theme.regionColors.forEach((c) =>
      expect(contrastRatio(theme.xInk, c)).toBeGreaterThanOrEqual(3),
    )
  })
})

it('offers the three themes with labels', () => {
  expect(Object.keys(THEMES).sort()).toEqual(['candy', 'cozy', 'night'])
  expect(THEMES.cozy.label).toBe('Cozy')
})
