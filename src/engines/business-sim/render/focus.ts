/** Looking closely at one spot while a sheet covers part of the screen, and finding what was tapped. */
import { Vector3, type OrthographicCamera } from 'three'
import type { DecorSpot } from '../content/schema'
import type { Tile } from '../core/types'
import { SQUEEZE } from './angle'

/** The shares of the screen something covers, from the bottom and from the right. */
export interface Cover {
  bottom: number
  right: number
}

export interface View {
  x: number
  z: number
  zoom: number
}

const MOST_ZOOM = 1.8
/** Tiles kept free around the area, so the walls and what is beside them show. */
const AROUND = { w: 1.6, h: 2.2 }

/** Where to look so that the area sits in the middle of what is left uncovered. */
export function viewOf({ area }: DecorSpot, camera: OrthographicCamera, cover: Cover): View {
  const free = {
    w: 2 * camera.right * (1 - cover.right),
    h: (2 * camera.top * (1 - cover.bottom)) / SQUEEZE,
  }
  const zoom = Math.max(1, Math.min(MOST_ZOOM, free.w / (area.w + AROUND.w), free.h / (area.h + AROUND.h)))
  return {
    x: area.x + area.w / 2 + (camera.right * cover.right) / zoom,
    z: area.y + area.h / 2 + (camera.top * cover.bottom) / zoom / SQUEEZE,
    zoom,
  }
}

/** The floor tile under a point of the screen, given from -1 to 1 across and up. */
export function tileUnder(camera: OrthographicCamera, x: number, y: number): Tile {
  camera.updateMatrixWorld()
  const from = new Vector3(x, y, -1).unproject(camera)
  const way = camera.getWorldDirection(new Vector3())
  const at = from.addScaledVector(way, -from.y / way.y)
  return { x: Math.floor(at.x), y: Math.floor(at.z) }
}
