import { describe, expect, it } from 'vitest'
import { randomInt } from '../core/rng'
import { planPackInput } from '../systems/testPlanPack'
import { inPlan } from './plans'
import { packSchema, type PackInput } from './schema'
import { unreachable } from './sectionChecks'
import { loadPack, PackError } from './validate'

const SECTIONS = ['upper', 'top', 'sky']

function refused(input: PackInput): boolean {
  try {
    loadPack(input)
    return false
  } catch (err) {
    if (!(err instanceof PackError)) throw err
    return true
  }
}

/** Every one of the 27 ways the three levels could be built, each walked through as a whole. */
function someCombinationFails(input: PackInput): boolean {
  const written = packSchema.parse(input)
  return Array.from({ length: 27 }, (_, n) => [n % 3, Math.floor(n / 3) % 3, Math.floor(n / 9)]).some((chosen) => {
    const laid = SECTIONS.reduce((pack, id, i) => inPlan(pack, id, chosen[i]), written)
    return unreachable(laid).length > 0
  })
}

/** The test pack with a few more walls inside some plans. */
function walledIn(seed: number): PackInput {
  const input = structuredClone(planPackInput())
  const rng = { rng: seed }
  for (let i = 0; i < 1 + randomInt(rng, 4); i++) {
    const id = SECTIONS[randomInt(rng, 3)]
    const section = input.map.sections!.find((s) => s.id === id)!
    const rows = section.plans![1 + randomInt(rng, 2)].rows!
    const [x, y] = [1 + randomInt(rng, 4), 1 + randomInt(rng, 6)]
    // The stop has checks of its own, and so has a facility standing on a wall.
    if ((x === 1 && y === 4) || (x === 4 && (y === 1 || y === 6))) continue
    rows[y] = `${rows[y].slice(0, x)}#${rows[y].slice(x + 1)}`
  }
  return input
}

describe('checking each plan alone', () => {
  it('refuses exactly what checking every combination would', () => {
    const verdicts = Array.from({ length: 60 }, (_, i) => walledIn(i + 1)).map((input) => {
      const alone = refused(input)
      expect(alone).toBe(someCombinationFails(input))
      return alone
    })
    // Both answers came up, so the comparison says something.
    expect(new Set(verdicts).size).toBe(2)
  })

  it('asks every plan to join the lift stops, so that a way through a level does not depend on it', () => {
    const input = planPackInput()
    input.map.lifts!.push({
      id: 'back', label: 'Back',
      stops: [
        { level: 1, tile: { x: 18, y: 6 }, section: 'upper' },
        { level: 2, tile: { x: 26, y: 6 }, section: 'top' },
      ],
    })
    const upper = input.map.sections!.find((s) => s.id === 'upper')!
    // The second stop is shut off from the first, though everything else is still reachable.
    upper.plans![1].rows = ['######', '#....#', '#....#', '##.###', '#::::#', '#::###', '#::#:#', '######']
    expect(() => loadPack(input)).toThrow(/plan "hall": a lift stop at 18,6 cannot be reached/)
  })
})
