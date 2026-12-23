import { OrthographicCamera, Vector3 } from 'three'
import { levelAt, levelOfSection } from '../content/levels'
import type { Pack } from '../content/schema'
import { MAIN, planTiles } from '../content/sections'
import { CAMERA_OFFSET, SQUEEZE } from './angle'
import { signsFor } from './signs'

/** Tiles that must fit across a narrow screen, and up a short one. */
export const MIN_WIDTH = 8.6
const MIN_HEIGHT = 12
/** Tiles the view may slide past the edge, so the buttons on top never hide a corner. */
const OVERSCROLL = 1.8
const SIDE_OVERSCROLL = 0.5

export interface Bounds {
  left: number
  right: number
  top: number
  bottom: number
}

/** The part of the map worth looking at: the open sections, and the signs beside them. */
export function viewBounds(pack: Pack, open: readonly string[], level = 0): Bounds {
  const tiles = planTiles(pack).filter(
    (t) => levelOfSection(pack, t.sections[0]) === level && t.sections.some((s) => s === MAIN || open.includes(s)),
  )
  const signs = signsFor(pack, open).filter((s) => levelAt(pack, s.door) === level)
  const areas: Bounds[] = [...tiles.map((t) => ({ left: t.x, right: t.x + 1, top: t.y, bottom: t.y + 1 })), ...signs]
  return {
    left: Math.min(...areas.map((a) => a.left)),
    right: Math.max(...areas.map((a) => a.right)),
    top: Math.min(...areas.map((a) => a.top)),
    bottom: Math.max(...areas.map((a) => a.bottom)),
  }
}

/** Keeps the edges of the view inside from..to, or centres it when everything fits. */
export function clampTo(value: number, from: number, to: number, half: number, over: number): number {
  if (half * 2 >= to - from + over * 2) return (from + to) / 2
  return Math.min(Math.max(value, from - over + half), to + over - half)
}

/** Looks down at the building from a fixed angle and glides after whatever it is told to follow. */
export class FollowCamera {
  readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 80)
  private readonly focus = new Vector3(Number.NaN, 0, 0)
  private readonly glides: boolean

  constructor(glides: boolean) {
    this.glides = glides
  }

  resize(width: number, height: number): void {
    const { camera } = this
    camera.top = Math.max(MIN_HEIGHT / 2, (MIN_WIDTH / 2) * (height / width))
    camera.bottom = -camera.top
    camera.right = (camera.top * width) / height
    camera.left = -camera.right
    camera.updateProjectionMatrix()
  }

  /** Centres on this spot, but never drifts so far that the building leaves the screen. With no bounds it goes where told. */
  follow(x: number, z: number, bounds: Bounds | null, seconds: number, zoom = 1): void {
    const { camera, focus } = this
    const tx = bounds ? clampTo(x, bounds.left, bounds.right, camera.right, SIDE_OVERSCROLL) : x
    const tz = bounds ? clampTo(z, bounds.top, bounds.bottom, camera.top / SQUEEZE, OVERSCROLL) : z
    const first = Number.isNaN(focus.x)
    const blend = first || !this.glides ? 1 : 1 - Math.exp(-seconds * 6)
    focus.x = first ? tx : focus.x + (tx - focus.x) * blend
    focus.z = first ? tz : focus.z + (tz - focus.z) * blend
    const closer = first ? zoom : camera.zoom + (zoom - camera.zoom) * blend
    if (closer !== camera.zoom) {
      camera.zoom = closer
      camera.updateProjectionMatrix()
    }
    camera.position.copy(focus).add(CAMERA_OFFSET)
    camera.lookAt(focus)
  }

  /** The next follow jumps straight there. */
  reset(): void {
    this.focus.x = Number.NaN
  }
}
