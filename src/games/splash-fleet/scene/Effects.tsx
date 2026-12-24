import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  BoxGeometry, CapsuleGeometry, Color, MeshBasicMaterial, MeshStandardMaterial, Object3D, OctahedronGeometry, SphereGeometry,
  type BufferGeometry, type InstancedMesh,
} from 'three'
import { PARTY, type World } from '../content/worlds'
import type { Hit } from '../engine/board'
import { clamp01, noise } from './motion'

type Point = readonly [x: number, y: number, z: number]

const ballGeometry = new SphereGeometry(0.26, 18, 12)
const ARC = 3.2

interface BallsProps {
  /** Changes with every throw. */
  id: number
  from: Point
  to: readonly Point[]
  seconds: number
  color: string
}

/** What is being thrown, on its way over. */
export function Balls({ id, from, to, seconds, color }: BallsProps) {
  const mesh = useRef<InstancedMesh>(null)
  const clock = useThree((s) => s.clock)
  const dummy = useMemo(() => new Object3D(), [])
  const start = useRef(-1)
  useEffect(() => {
    start.current = clock.elapsedTime
  }, [id, clock])
  useFrame(() => {
    if (!mesh.current || start.current < 0) return
    const t = clamp01((clock.elapsedTime - start.current) / seconds)
    to.forEach(([x, y, z], i) => {
      dummy.position.set(from[0] + (x - from[0]) * t, from[1] + (y - from[1]) * t + Math.sin(t * Math.PI) * ARC, from[2] + (z - from[2]) * t)
      const wobble = Math.sin(t * 26 + i) * 0.14
      dummy.scale.set(1 + wobble, 1 - wobble, 1 + wobble)
      dummy.updateMatrix()
      mesh.current?.setMatrixAt(i, dummy.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh key={to.length} ref={mesh} args={[ballGeometry, undefined, to.length]} frustumCulled={false} castShadow>
      <meshStandardMaterial color={color} roughness={0.25} />
    </instancedMesh>
  )
}

const BITS = 260
const bitGeometry = new BoxGeometry(0.17, 0.17, 0.03)
const dropGeometry = new SphereGeometry(0.1, 8, 6)
const bitMaterial = new MeshBasicMaterial({ toneMapped: false })

interface Bit {
  at: number
  life: number
  from: Point
  speed: Point
  size: number
}

export interface Boom {
  id: number
  hits: readonly { at: Point; kind: Hit['kind']; scale: number }[]
}

interface BitsProps {
  boom: Boom | null
  party: boolean
  /** Half the width of what is on screen. */
  reach: number
  world: World
}

/** Drops for a splash, confetti for a friend, and a party at the end. */
export function Bits({ boom, party, reach, world }: BitsProps) {
  const drops = useRef<InstancedMesh>(null)
  const confetti = useRef<InstancedMesh>(null)
  const clock = useThree((s) => s.clock)
  const dummy = useMemo(() => new Object3D(), [])
  const live = useRef<{ drops: Bit[]; confetti: Bit[]; next: { drops: number; confetti: number } }>({
    drops: [], confetti: [], next: { drops: 0, confetti: 0 },
  })

  useEffect(() => {
    const now = clock.elapsedTime
    const add = (kind: 'drops' | 'confetti', bit: Bit, color: string) => {
      const mesh = kind === 'drops' ? drops.current : confetti.current
      const slot = live.current.next[kind]++ % BITS
      live.current[kind][slot] = bit
      mesh?.setColorAt(slot, new Color(color))
      if (mesh?.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    if (boom)
      for (const { at, kind, scale } of boom.hits) {
        const n = kind === 'found' ? 46 : kind === 'hit' ? 18 : 14
        const colors = kind === 'splash' ? world.colors.drops : PARTY
        for (let i = 0; i < n; i++) {
          const angle = (i / n) * Math.PI * 2 + noise(i, boom.id)
          const out = (kind === 'found' ? 1.4 + noise(i, 2) * 2.6 : 0.8 + noise(i, 2) * 1.2) * scale
          add(
            kind === 'splash' ? 'drops' : 'confetti',
            {
              at: now, life: 0.9 + noise(i, 4) * 0.5, from: at, size: scale * (0.7 + noise(i, 5) * 0.7),
              speed: [Math.cos(angle) * out, (3.4 + noise(i, 3) * 3) * scale, Math.sin(angle) * out],
            },
            colors[i % colors.length],
          )
        }
      }
    if (party)
      for (let i = 0; i < 200; i++)
        add(
          'confetti',
          {
            at: now + noise(i, 1) * 1.8, life: 3.2, size: 0.8 + noise(i, 5) * 0.7,
            from: [(noise(i, 2) - 0.5) * 2.4 * reach, 7, (noise(i, 3) - 0.6) * 2 * reach],
            speed: [(noise(i, 4) - 0.5) * 1.5, 0.5, (noise(i, 6) - 0.5) * 1.5],
          },
          PARTY[i % PARTY.length],
        )
  }, [boom, party, reach, world, clock])

  useFrame(() => {
    const now = clock.elapsedTime
    for (const [mesh, bits, gravity] of [
      [drops.current, live.current.drops, 11],
      [confetti.current, live.current.confetti, party ? 1.6 : 9],
    ] as const) {
      if (!mesh) continue
      for (let i = 0; i < BITS; i++) {
        const bit = bits[i]
        const t = bit ? now - bit.at : -1
        if (!bit || t < 0 || t > bit.life) dummy.scale.setScalar(0)
        else {
          const left = 1 - t / bit.life
          dummy.position.set(bit.from[0] + bit.speed[0] * t, bit.from[1] + bit.speed[1] * t - (gravity * t * t) / 2, bit.from[2] + bit.speed[2] * t)
          dummy.rotation.set(t * 7 + i, t * 5, 0)
          dummy.scale.setScalar(bit.size * Math.min(1, left * 3))
        }
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <>
      <instancedMesh ref={drops} args={[dropGeometry, bitMaterial, BITS]} frustumCulled={false} />
      <instancedMesh ref={confetti} args={[bitGeometry, bitMaterial, BITS]} frustumCulled={false} />
    </>
  )
}

const DRIFTERS = 44
const DRIFT: Readonly<Record<World['id'], { geometry: BufferGeometry; opacity: number; speed: number }>> = {
  lagoon: { geometry: new SphereGeometry(0.3, 14, 10), opacity: 0.4, speed: 0.5 },
  candy: { geometry: new CapsuleGeometry(0.11, 0.34, 4, 10), opacity: 0.9, speed: 0.35 },
  space: { geometry: new OctahedronGeometry(0.16), opacity: 0.95, speed: 0.12 },
}

/** Bubbles, sprinkles or stars floating by underneath the boards. */
export function Drift({ world, reach, calm }: { world: World; reach: number; calm: boolean }) {
  const mesh = useRef<InstancedMesh>(null)
  const { geometry, opacity, speed } = DRIFT[world.id]
  const dummy = useMemo(() => new Object3D(), [])
  const material = useMemo(() => new MeshStandardMaterial({ transparent: true, opacity, roughness: 0.2 }), [opacity])
  useEffect(() => () => material.dispose(), [material])
  useEffect(() => {
    for (let i = 0; i < DRIFTERS; i++) mesh.current?.setColorAt(i, new Color(world.colors.drift[i % world.colors.drift.length]))
    if (mesh.current?.instanceColor) mesh.current.instanceColor.needsUpdate = true
  }, [world])
  useFrame(({ clock }) => {
    if (!mesh.current) return
    const now = calm ? 0 : clock.elapsedTime
    const span = reach * 3
    for (let i = 0; i < DRIFTERS; i++) {
      const along = (noise(i, 1) * span + now * speed * (0.5 + noise(i, 2))) % span
      dummy.position.set((noise(i, 3) - 0.5) * 3.4 * reach + Math.sin(now * 0.6 + i) * 0.3, -2.6 - noise(i, 4) * 2, span / 2 - along)
      dummy.rotation.set(now * 0.3 + i, now * 0.2 + i * 2, i)
      dummy.scale.setScalar((0.5 + noise(i, 5) * 1.1) * (1 + Math.sin(now * 2 + i * 3) * 0.12))
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh key={world.id} ref={mesh} args={[geometry, material, DRIFTERS]} frustumCulled={false} />
}
