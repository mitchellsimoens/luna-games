import { readLot } from '../engine/lot'
import { carColor, carName, kindOf, LOOKS, PAINT_NAMES } from './looks'
import { LEVEL_IDS, PUZZLES } from './puzzles'

const LOTS = LEVEL_IDS.flatMap((id) => PUZZLES[id].map((p) => readLot(p.lot)!))

it('has a shade for every colour, and keeps the cat’s own to the cat', () => {
  for (const look of Object.values(LOOKS)) {
    expect(new Set(look.paints).size).toBe(PAINT_NAMES.length)
    expect(look.paints).not.toContain(look.hero)
  }
})
it('never calls two cars in a lot the same, or a hint could mean either', () => {
  for (const lot of LOTS) {
    const names = lot.map((_, i) => carName(lot, i))
    expect(new Set(names).size, names.join()).toBe(names.length)
  }
})
it('gives long cars long toys', () => {
  for (const lot of LOTS)
    lot.forEach((car, i) => {
      expect(['bus', 'truck'].includes(kindOf(lot, i))).toBe(car.length === 3)
      expect(carColor(LOOKS.cozy, i)).toMatch(/^#/)
    })
})
