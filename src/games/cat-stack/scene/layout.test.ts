import { cameraPosition, frame, project } from '../../../platform/three/camera'
import { columnAt, columnX, CORNERS, fallSeconds, heightAt, home, onTable, TILT } from './layout'

it('puts the first square top left and the last bottom right', () => {
  expect(home(0)).toEqual([-3, 2.5])
  expect(home(41)).toEqual([3, -2.5])
})

it('finds the column under a finger, and forgives a little beside the board', () => {
  for (let c = 0; c < 7; c++) for (const off of [-0.49, 0, 0.49]) expect(columnAt(columnX(c) + off)).toBe(c)
  expect([columnAt(-4), columnAt(4)]).toEqual([0, 6])
  expect([columnAt(0, 4.2), columnAt(0, -4.2)]).toEqual([3, 3])
  expect([columnAt(0, 5), columnAt(0, -5)]).toEqual([null, null])
  expect([columnAt(-4.3), columnAt(4.3), columnAt(NaN)]).toEqual([null, null, null])
})

it.each([0.5, 1, 2.2])('shows the whole frame, right side up, at %f times as wide as high', (aspect) => {
  const camera = frame(CORNERS, aspect, TILT)
  for (const corner of CORNERS) for (const at of project(corner, camera, aspect, TILT)) expect(Math.abs(at)).toBeLessThanOrEqual(1)
  const seen = (x: number, y: number) => project(onTable([x, y, 0]), camera, aspect, TILT)
  expect(seen(0, 2)[1]).toBeGreaterThan(seen(0, -2)[1])
  expect(seen(2, 0)[0]).toBeGreaterThan(seen(-2, 0)[0])
  // The player looks from a little above the middle.
  expect(cameraPosition(camera, TILT)[2]).toBeLessThan(camera.z)
})

it('lets a cat fall, bounce and come to rest', () => {
  expect(heightAt(0, 5)).toBe(5)
  const down = fallSeconds(5)
  expect(heightAt(down, 5)).toBeCloseTo(0)
  expect(heightAt(down + 0.08, 5)).toBeGreaterThan(0.05)
  for (let t = 0; t < 3; t += 0.01) expect(heightAt(t, 5)).toBeGreaterThanOrEqual(-1e-9)
  expect(heightAt(3, 5)).toBe(0)
})
