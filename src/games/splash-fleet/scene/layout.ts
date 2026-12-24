/** Where things stand. One square is one unit; a board lies flat around its own middle. */
import { frame, type Point } from '../../../platform/three/camera'

export interface Place {
  x: number
  z: number
  scale: number
}

export interface Places {
  mine: Place
  theirs: Place
}

/** The rim of the tray around the squares. */
export const RIM = 0.45
/** Room for friends standing up and stars above them. */
const HEADROOM = 0.8
/** How big your own board may be next to theirs. */
const SMALL = [0.56, 0.62, 0.68, 0.74, 0.8] as const
/** Their board may be this much further away if that makes yours bigger. */
const GENEROUS = 1.02
const GAP = 0.5

/** Both boards, beside or above each other: whatever shows theirs biggest, and then yours. */
export function arrange(size: number, aspect: number, placing: boolean): Places {
  // While placing, their board waits below, out of sight.
  if (placing) return { mine: { x: 0, z: 0, scale: 1 }, theirs: { x: 0, z: 0, scale: 0 } }
  const options = SMALL.flatMap((scale) => {
    const reach = (size / 2 + RIM) * (1 + scale) + GAP
    return [{ x: -reach, z: 0, scale }, { x: 0, z: -reach, scale }].map((mine) => {
      const places: Places = { mine, theirs: { x: 0, z: 0, scale: 1 } }
      return { places, distance: frame(corners(places, size, false), aspect).distance }
    })
  })
  const nearest = Math.min(...options.map((o) => o.distance))
  const good = options.filter((o) => o.distance <= nearest * GENEROUS)
  return good.reduce((a, b) => (b.places.mine.scale > a.places.mine.scale ? b : a)).places
}

/** The corners of everything that has to be on screen. */
export function corners(places: Places, size: number, placing: boolean): Point[] {
  return (placing ? [places.mine] : [places.mine, places.theirs]).flatMap(({ x, z, scale }) => {
    const half = (size / 2 + RIM) * scale
    return [-1, 1].flatMap((sx) =>
      [-1, 1].flatMap((sz) => [0, HEADROOM * scale].map((y): Point => [x + sx * half, y, z + sz * half])),
    )
  })
}
