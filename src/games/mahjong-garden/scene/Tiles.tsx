import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { Color, Matrix4, Object3D, type BufferGeometry, type InstancedMesh, type Material } from 'three'
import { clamp01, noise, pop, smooth, towards } from '../../../platform/three/motion'
import { isFree } from '../engine/board'
import { isShuffle, type Round } from '../engine/round'
import { spotOf, TILE } from './layout'
import { FACE_SHAPES } from './models'

/** When two tiles meet in the air, and when they are gone, in seconds. */
export const MEET = 0.42
const GONE = 0.8
const AIR = 1.5
/** How long a tile turns over in a shuffle. */
const FLIP = 0.7
const NOWHERE = new Matrix4().makeScale(0, 0, 0)

interface TilesProps {
  round: Round
  /** Standing up: chosen, or shown by a hint. */
  raised: readonly number[]
  hinted: readonly number[]
  aim: number | null
  /** Tiles that cannot be taken, and when somebody tried. */
  refused: RefObject<{ tiles: readonly number[]; at: number }>
  /** Darken the tiles that are not free. */
  dims: boolean
  body: BufferGeometry
  bodyStuff: Material
  faceStuff: Material
  calm: boolean
}

interface Pose {
  lift: number
  dim: number
  /** When it was taken, and with which other tile. */
  taken: { at: number; partner: number } | null
  /** When it came (back). */
  born: number
  seen: boolean
}

/** All tiles: one draw call for the bodies and one for each picture. */
export function Tiles({ round, raised, hinted, aim, refused, dims, body, bodyStuff, faceStuff, calm }: TilesProps) {
  const { board, there, kinds, moves, shuffles } = round
  const clock = useThree((s) => s.clock)
  const bodies = useRef<InstancedMesh>(null)
  const faces = useRef<(InstancedMesh | null)[]>([])
  const poses = useRef<Pose[]>([])
  const [dummy, color] = useMemo(() => [new Object3D(), new Color()], [])
  const spots = useMemo(() => board.places.map(spotOf), [board])
  const free = useMemo(() => there.map((_, i) => isFree(board, there, i)), [board, there])
  /** For every tile its place among the tiles with the same picture. */
  const { slots, counts } = useMemo(() => {
    const counts: number[] = FACE_SHAPES.map(() => 0)
    return { slots: kinds.map((kind) => counts[kind]++), counts }
  }, [kinds])

  const mixed = useRef(-9)
  const shuffled = useRef(shuffles)
  /** The pictures before the last shuffle: a tile keeps its old one until it lies on its face. */
  const before = useRef({ kinds, slots })
  const newest = useRef({ kinds, slots })
  useLayoutEffect(() => {
    before.current = newest.current
    newest.current = { kinds, slots }
    if (shuffles > shuffled.current) mixed.current = clock.elapsedTime
    shuffled.current = shuffles
  }, [shuffles, kinds, slots, clock])

  useFrame((_, rawDt) => {
    if (!bodies.current) return
    const now = clock.elapsedTime
    const dt = Math.min(rawDt, 0.05)
    const last = moves.at(-1)
    for (let tile = 0; tile < there.length; tile++) {
      const spot = spots[tile]
      const { layer } = board.places[tile]
      const pose = (poses.current[tile] ??= { lift: 0, dim: 0, taken: null, born: now, seen: there[tile] })
      if (there[tile] && !pose.seen) Object.assign(pose, { seen: true, taken: null, born: now - 9 + 0.001, lift: 0.8 })
      if (!there[tile] && pose.seen) {
        pose.seen = false
        pose.taken = calm || !last || isShuffle(last) || !last.includes(tile) ? null : { at: now, partner: last[0] === tile ? last[1] : last[0] }
      }
      let [x, y, z, scale, turnX, turnY] = [spot.x, spot.y, spot.z, 1, 0, 0]
      const mix = now - mixed.current - noise(tile, 6) * 0.3
      const old = !calm && mix < FLIP / 2

      if (there[tile]) {
        const goal = raised.includes(tile) ? 0.3 : aim === tile && free[tile] ? 0.08 : 0
        pose.lift = towards(pose.lift, goal, 16, dt, calm)
        pose.dim = towards(pose.dim, dims && !free[tile] ? 1 : 0, 7, dt, calm)
        y += pose.lift
        if (!calm) {
          // The pile is built from the ground up.
          const t = clamp01((now - pose.born - 0.1 - layer * 0.28 - noise(tile, 2) * 0.35) / 0.38)
          y += (1 - smooth(t)) * 5
          scale = t === 0 ? 0 : 1
          if (goal === 0.3) turnY = Math.sin(now * 7) * 0.05
          if (hinted.includes(tile)) y += Math.max(0, Math.sin(now * 5)) * 0.25
          const no = now - refused.current.at
          if (no < 0.45 && refused.current.tiles.includes(tile)) x += Math.sin(no * 44) * 0.05 * (1 - no / 0.45)
          if (mix > 0 && mix < FLIP) {
            const u = mix / FLIP
            y += Math.sin(u * Math.PI) * 1.3
            turnX = smooth(u) * Math.PI * 2
          }
        }
      } else if (pose.taken && now - pose.taken.at < GONE) {
        const age = now - pose.taken.at
        const other = spots[pose.taken.partner]
        const side = spot.x < other.x || (spot.x === other.x && tile < pose.taken.partner) ? -1 : 1
        const t = smooth(clamp01(age / MEET))
        const high = Math.max(spot.y, other.y) + AIR
        x += ((spot.x + other.x) / 2 + side * TILE.width * 0.5 - spot.x) * t
        z += ((spot.z + other.z) / 2 - spot.z) * t
        y += pose.lift + (high - spot.y) * Math.sin((t * Math.PI) / 2)
        const u = clamp01((age - MEET) / (GONE - MEET))
        // They bump, spin and are gone.
        x += side * Math.sin(u * Math.PI) * 0.12
        turnY = side * u * u * 3
        scale = 1 + Math.sin(Math.min(1, u * 3) * Math.PI) * 0.15 - pop(u) * u
        scale = Math.max(0, scale)
      } else scale = 0

      dummy.position.set(x, y, z)
      dummy.rotation.set(turnX, turnY, 0)
      dummy.scale.setScalar(scale)
      dummy.updateMatrix()
      bodies.current.setMatrixAt(tile, dummy.matrix)
      const face = faces.current[kinds[tile]]
      const was = before.current
      // The second half of every mesh is for the pictures from before the shuffle.
      const oldFace = faces.current[was.kinds[tile]]
      const oldSlot = counts[was.kinds[tile]] + was.slots[tile]
      face?.setMatrixAt(slots[tile], old ? NOWHERE : dummy.matrix)
      oldFace?.setMatrixAt(oldSlot, old ? dummy.matrix : NOWHERE)
      color.setScalar(1 - pose.dim * 0.4)
      bodies.current.setColorAt(tile, color)
      face?.setColorAt(slots[tile], color)
      oldFace?.setColorAt(oldSlot, color)
    }
    for (const mesh of [bodies.current, ...faces.current]) {
      if (!mesh) continue
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  })

  return (
    <>
      <instancedMesh ref={bodies} args={[body, bodyStuff, there.length]} frustumCulled={false} castShadow receiveShadow />
      {counts.map((count, kind) => count > 0 && (
        <instancedMesh key={`${kind}.${count}`} ref={(mesh) => void (faces.current[kind] = mesh)} args={[FACE_SHAPES[kind], faceStuff, count * 2]} frustumCulled={false} receiveShadow />
      ))}
    </>
  )
}
