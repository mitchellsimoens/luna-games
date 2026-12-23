import { OrthographicCamera } from 'three'
import { describe, expect, it } from 'vitest'
import { loadPack } from '../content/validate'
import { decorPackInput } from '../systems/testDecorPack'
import { FollowCamera } from './camera'
import { tileUnder, viewOf } from './focus'

const spot = loadPack(decorPackInput()).decorating!.spots[0]

/** Where the middle of the area ends up on screen, -1 to 1. */
function onScreen(width: number, height: number, cover: { bottom: number; right: number }) {
  const eye = new FollowCamera(false)
  eye.resize(width, height)
  const to = viewOf(spot, eye.camera, cover)
  eye.follow(to.x, to.z, null, 1, to.zoom)
  const tiles = [
    tileUnder(eye.camera, -cover.right, cover.bottom),
    tileUnder(eye.camera, 0, 0),
  ]
  return { tiles, zoom: eye.camera.zoom }
}

describe('looking at a spot', () => {
  it.each([
    ['a phone with a sheet below', 390, 844, { bottom: 0.5, right: 0 }],
    ['a low screen with a sheet beside', 844, 390, { bottom: 0, right: 0.5 }],
  ])('puts it in the middle of what is left on %s, and a little closer', (_name, width, height, cover) => {
    const { tiles, zoom } = onScreen(width, height, cover)
    const middle = tiles[0]
    expect(middle.x).toBe(Math.floor(spot.area.x + spot.area.w / 2))
    expect(Math.abs(middle.y - (spot.area.y + spot.area.h / 2))).toBeLessThanOrEqual(1)
    expect(zoom).toBeGreaterThan(1)
  })

  it('finds the tile under a point', () => {
    const camera = new OrthographicCamera(-5, 5, 5, -5, 0.1, 80)
    camera.position.set(3.5, 15, 15.5)
    camera.lookAt(3.5, 0, 2.5)
    expect(tileUnder(camera, 0, 0)).toEqual({ x: 3, y: 2 })
  })
})
