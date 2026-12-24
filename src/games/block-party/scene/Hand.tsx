import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { Color, MeshBasicMaterial, Object3D, SphereGeometry, type InstancedMesh, type MeshStandardMaterial } from 'three'
import { pop, towards } from '../../../platform/three/motion'
import { paintColor, type Look } from '../content/looks'
import { fitsSomewhere, HAND, type Cells, type Hand as HandOf } from '../engine/game'
import { paintOf, shapeOf } from '../engine/shapes'
import { heldAt, WAITING, type Nook, type Plan } from './layout'
import { BLOCK_HEIGHT, type Stuff } from './stuff'

const MOST = 9
const whites = new SphereGeometry(0.15, 14, 10)
const pupils = new SphereGeometry(0.09, 10, 8)
const whiteMaterial = new MeshBasicMaterial({ color: '#ffffff' })
const pupilMaterial = new MeshBasicMaterial({ color: '#241a2e' })
const ASH = new Color('#9a94a3')

export interface Holding {
  slot: number
  pointer: number
  touch: boolean
  finger: Nook
}

interface HandProps {
  hand: HandOf
  deals: number
  cells: Cells
  size: number
  plan: Plan
  holding: RefObject<Holding | null>
  /** Slots standing up: picked with a tap, or under the keyboard. */
  raised: readonly (number | null)[]
  look: Look
  stuff: Stuff
  material: MeshStandardMaterial
  calm: boolean
}

interface Pose {
  x: number
  y: number
  z: number
  scale: number
  gray: number
}

/** The three waiting blocks. They look at you, blink, and fall asleep when they do not fit. */
export function Hand({ hand, deals, cells, size, plan, holding, raised, look, stuff, material, calm }: HandProps) {
  const blocks = useRef<InstancedMesh>(null)
  const eyes = useRef<InstancedMesh>(null)
  const dots = useRef<InstancedMesh>(null)
  const clock = useThree((s) => s.clock)
  const dummy = useMemo(() => new Object3D(), [])
  const mix = useMemo(() => new Color(), [])
  const poses = useRef<(Pose | null)[]>([])
  const dealtAt = useRef(-1)

  const waiting = useMemo(
    () =>
      hand.map((id) => {
        if (!id) return null
        const shape = shapeOf(id)
        const parts = shape.cells.map(([x, y]) => [x + 0.5 - shape.w / 2, y + 0.5 - shape.h / 2] as const)
        // The face goes on the part nearest the middle.
        const face = parts.reduce((a, b) => (b[0] ** 2 + b[1] ** 2 < a[0] ** 2 + a[1] ** 2 ? b : a))
        return { shape, parts, face, color: new Color(paintColor(look, paintOf(shape))), fits: fitsSomewhere(cells, size, shape) }
      }),
    [hand, cells, size, look],
  )

  useEffect(() => {
    poses.current = []
    dealtAt.current = clock.elapsedTime
  }, [deals, clock])

  useFrame((_, dt) => {
    if (!blocks.current || !eyes.current || !dots.current) return
    const now = clock.elapsedTime
    for (let slot = 0; slot < HAND; slot++) {
      const block = waiting[slot]
      const nook = plan.nooks[slot]
      const held = holding.current?.slot === slot ? holding.current : null
      if (!block) poses.current[slot] = null
      const at = block && held ? heldAt(held.finger, block.shape, plan, held.touch) : nook
      const up = raised.includes(slot)
      const bob = calm || held ? 0 : Math.sin(now * 2 + slot * 2.1) * 0.06
      const goal: Pose = {
        ...at,
        y: held ? 0.95 : up ? 0.7 : 0,
        scale: held ? 1 : up ? WAITING * 1.18 : WAITING,
        gray: block?.fits === false ? 0.72 : 0,
      }
      const from = poses.current[slot] ?? { ...goal, gray: goal.gray }
      const speed = held ? 26 : 11
      const pose: Pose = {
        x: towards(from.x, goal.x, speed, dt, calm),
        y: towards(from.y, goal.y, speed, dt, calm),
        z: towards(from.z, goal.z, speed, dt, calm),
        scale: towards(from.scale, goal.scale, 16, dt, calm),
        gray: towards(from.gray, goal.gray, 6, dt, calm),
      }
      if (block) poses.current[slot] = pose
      const arrive = calm ? 1 : Math.max(0, pop((now - dealtAt.current - 0.22 - slot * 0.1) / 0.4))
      const scale = pose.scale * arrive
      const lean = calm ? 0 : Math.max(-0.35, Math.min(0.35, (goal.x - pose.x) * 0.5))

      const put = (mesh: InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) => {
        dummy.position.set(pose.x + x * scale, pose.y + bob + y * scale, pose.z + z * scale)
        dummy.rotation.set(0, 0, -lean)
        dummy.scale.set(sx * scale, sy * scale, sz * scale)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      }

      for (let i = 0; i < MOST; i++) {
        const part = block?.parts[i]
        const index = slot * MOST + i
        put(blocks.current, index, part?.[0] ?? 0, BLOCK_HEIGHT / 2, part?.[1] ?? 0, part ? 1 : 0)
        if (block) blocks.current.setColorAt(index, mix.copy(block.color).lerp(ASH, pose.gray))
      }

      const awake = block?.fits ?? false
      const blink = !calm && (now + slot * 1.7) % 3.9 < 0.13
      const open = !block ? 0 : awake && !blink ? 1 : 0.14
      const [fx, fz] = block?.face ?? [0, 0]
      // A held block looks where it is going; the others look around.
      const lookX = held ? Math.max(-0.05, Math.min(0.05, (goal.x - pose.x) * 0.3)) : calm ? 0 : Math.sin(now * 0.9 + slot) * 0.035
      const lookZ = held ? -0.05 : 0.015
      for (const side of [0, 1]) {
        const ex = fx + (side ? 0.19 : -0.19)
        put(eyes.current, slot * 2 + side, ex, BLOCK_HEIGHT, fz - 0.04, block ? 1 : 0, 0.5, open)
        put(dots.current, slot * 2 + side, ex + lookX, BLOCK_HEIGHT + 0.06, fz - 0.04 + lookZ, awake && !blink ? 1 : 0, 0.4)
      }
    }
    for (const mesh of [blocks.current, eyes.current, dots.current]) mesh.instanceMatrix.needsUpdate = true
    if (blocks.current.instanceColor) blocks.current.instanceColor.needsUpdate = true
  })

  return (
    <>
      <instancedMesh ref={blocks} args={[stuff.block, material, HAND * MOST]} frustumCulled={false} castShadow />
      <instancedMesh ref={eyes} args={[whites, whiteMaterial, HAND * 2]} frustumCulled={false} />
      <instancedMesh ref={dots} args={[pupils, pupilMaterial, HAND * 2]} frustumCulled={false} />
    </>
  )
}
