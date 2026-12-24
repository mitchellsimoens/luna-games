import { frame, project } from '../../../platform/three/camera'
import { readLot } from '../engine/lot'
import { carAt, CORNERS, inTheWay, middleOf, TILT } from './layout'

const LOT = readLot(['..B...', '..B...', 'AAB...', '......', 'CCC..D', '.....D'].join(''))!

it('knows the middle of a car, and which car is under a finger', () => {
  expect(middleOf(LOT[0])).toEqual({ x: -2, z: -0.5 })
  expect(middleOf(LOT[1], 2)).toEqual({ x: -0.5, z: 0.5 })
  LOT.forEach((car, i) => expect(carAt(LOT, middleOf(car))).toBe(i))
  expect(carAt(LOT, { x: 0.5, z: 0.5 })).toBeNull()
  for (const at of [{ x: -3.2, z: 0 }, { x: 0, z: 3.1 }, { x: 9, z: 9 }]) expect(carAt(LOT, at)).toBeNull()
})

it('knows what a car runs into', () => {
  expect(inTheWay(LOT, 0, 1)).toBe(1)
  expect(inTheWay(LOT, 0, -1)).toBeNull()
  expect(inTheWay(LOT, 1, 1)).toBe(2)
  expect(inTheWay(LOT, 2, 1)).toBe(3)
  expect(inTheWay(LOT, 3, -1)).toBeNull()
})

it.each([0.5, 1, 2.2])('shows the whole lot at %f times as wide as high', (aspect) => {
  const camera = frame(CORNERS, aspect, TILT)
  for (const corner of CORNERS) for (const at of project(corner, camera, aspect, TILT)) expect(Math.abs(at)).toBeLessThanOrEqual(1)
})
