import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Object3D, type Group, type InstancedMesh, type Material, type Mesh } from 'three'
import { noise, pop, towards } from '../../../platform/three/motion'
import type { Round } from '../engine/round'
import { spotOf, TOP, type Spot3 } from './layout'
import type { Stuff } from './models'

interface BloomsProps {
  round: Round
  done: boolean
  stuff: Stuff
  painted: Material
  calm: boolean
}

/** Where the ground is free again something grows. At the end the whole garden dances. */
export function Blooms({ round, done, stuff, painted, calm }: BloomsProps) {
  const { board, there } = round
  const clock = useThree((s) => s.clock)
  const meshes = useRef<(InstancedMesh | null)[]>([])
  const grown = useRef<(number | null)[]>([])
  const dummy = useMemo(() => new Object3D(), [])
  const ground = useMemo(() => board.places.flatMap((p, tile) => (p.layer === 0 ? [{ tile, spot: spotOf(p) }] : [])), [board])
  const kinds = stuff.blooms.length
  const most = Math.ceil(ground.length / kinds)

  useFrame(() => {
    const now = clock.elapsedTime
    ground.forEach(({ tile, spot }, i) => {
      if (there[tile]) grown.current[i] = null
      // Not before the tile has flown off.
      else grown.current[i] ??= now + 0.35
      const since = grown.current[i]
      const age = since === null ? -1 : now - since
      const size = since === null ? 0 : calm ? 1 : Math.max(0, pop(age * 1.8))
      const sway = calm ? 0 : Math.sin(now * 1.6 + i * 1.3) * 0.07
      const dance = calm || !done ? 0 : Math.max(0, Math.sin(now * 5 - spot.x * 0.8 - spot.z * 0.6)) * 0.3
      dummy.position.set(spot.x, dance, spot.z)
      dummy.rotation.set(sway, noise(i, 3) * 0.8 - 0.4, sway)
      dummy.scale.setScalar(size * (0.95 + noise(i, 4) * 0.3))
      dummy.updateMatrix()
      meshes.current[i % kinds]?.setMatrixAt(Math.floor(i / kinds), dummy.matrix)
    })
    for (const mesh of meshes.current) if (mesh) mesh.instanceMatrix.needsUpdate = true
  })
  return stuff.blooms.map((geometry, i) => (
    <instancedMesh key={`${i}.${most}`} ref={(mesh) => void (meshes.current[i] = mesh)} args={[geometry, painted, Math.max(1, Math.ceil((ground.length - i) / kinds))]} frustumCulled={false} castShadow receiveShadow />
  ))
}

interface ButterflyProps {
  /** The tile it sits on, or null when it has nothing to wish for. */
  at: Spot3 | null
  /** Where it flies when there is no tile for it. */
  away: Spot3
  stuff: Stuff
  painted: Material
  calm: boolean
}

/** It sits on the corner of a tile, so the picture stays free, and flies on after every pair. */
export function Butterfly({ at, away, stuff, painted, calm }: ButterflyProps) {
  const whole = useRef<Group>(null)
  const wings = useRef<(Mesh | null)[]>([])
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => invalidate(), [at, invalidate])
  useFrame(({ clock }, rawDt) => {
    if (!whole.current) return
    const now = clock.elapsedTime
    const dt = Math.min(rawDt, 0.05)
    const goal = at ? { x: at.x + 0.19, y: at.y + TOP + 0.09, z: at.z - 0.27 } : away
    const { position, rotation } = whole.current
    // Without motion it is there at once, so there is no flight to rise for.
    const far = calm ? 0 : Math.hypot(goal.x - position.x, goal.z - position.z)
    position.x = towards(position.x, goal.x, 3.4, dt, calm)
    position.z = towards(position.z, goal.z, 3.4, dt, calm)
    position.y = towards(position.y, goal.y + Math.min(1.6, far * 0.6) + (calm || far < 0.1 ? 0 : Math.sin(now * 9) * 0.15), 6, dt, calm)
    rotation.y = calm ? -0.4 : -0.4 + Math.sin(now * 1.3) * 0.25 - Math.max(-0.9, Math.min(0.9, (goal.x - position.x) * 0.6))
    // Quick in the air; slow, with pauses, when it sits.
    const flap = calm ? 0.35 : far > 0.12 || !at ? Math.sin(now * 26) * 0.9 : 0.35 + Math.sin(now * 3.2) * 0.45
    wings.current.forEach((wing) => wing?.rotation.set(0, 0, flap))
  })
  return (
    <group ref={whole} position={[away.x, away.y, away.z]} scale={1}>
      <mesh geometry={stuff.bug} material={painted} castShadow />
      <mesh ref={(m) => void (wings.current[0] = m)} geometry={stuff.wing} material={painted} castShadow />
      <group scale-x={-1}>
        <mesh ref={(m) => void (wings.current[1] = m)} geometry={stuff.wing} material={painted} castShadow />
      </group>
    </group>
  )
}
