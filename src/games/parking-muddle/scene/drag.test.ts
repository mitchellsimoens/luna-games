import { drive, readLot } from '../engine/lot'
import { pull, release, take } from './drag'
import { middleOf } from './layout'

const LOT = readLot(['..B...', '..B...', 'AAB...', '......', 'CCC...', '......'].join(''))!
const hold = (car: number, lot = LOT) => take(lot, middleOf(lot[car]), 1)!
const at = (car: number, off: number, lot = LOT) => middleOf(lot[car], off)

it('takes the car under the finger, or none', () => {
  expect(hold(2)).toMatchObject({ car: 2, back: 0, forward: 3, moved: false })
  expect(take(LOT, { x: 2.5, z: -2.5 }, 1)).toBeNull()
})
it('drives to the nearest square', () => {
  expect(release(pull(hold(2), at(2, 1.6)))).toEqual({ car: 2, by: 2 })
})
it.each([0, 0.1, 0.3, 0.49])('takes a finger that wobbles %f squares for a tap', (off) => {
  expect(release(pull(hold(2), at(2, off)))).toBeNull()
})
it('stops where something is in the way, and bumps', () => {
  const far = pull(hold(1), at(1, 4))
  expect(far.off).toBeLessThan(1.1)
  expect(far.bumped).toBe(true)
  expect(release(far)).toEqual({ car: 1, by: 1 })
  expect(pull(hold(1), at(1, 1.2)).bumped).toBe(false)
})
it('never bumps the cat on its way out', () => {
  const clear = drive(drive(LOT, { car: 2, by: 3 })!, { car: 1, by: 3 })!
  const out = pull(hold(0, clear), at(0, 9, clear))
  expect(out.bumped).toBe(false)
  expect(release(out)).toEqual({ car: 0, by: 4 })
  expect(pull(hold(0, clear), at(0, -2, clear)).bumped).toBe(true)
  expect(pull(hold(0), at(0, 2)).bumped).toBe(true)
})
