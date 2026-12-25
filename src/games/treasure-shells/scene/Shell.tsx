import { useFrame } from '@react-three/fiber'
import { useRef, type RefObject } from 'react'
import type { Group, Material, Mesh } from 'three'
import { clamp01, noise, pop, smooth, towards } from '../../../platform/three/motion'
import type { TreasureId } from '../content/treasures'
import { onTheWay, type Nook } from './layout'
import { TREASURE_SHAPES, type Stuff } from './models'

/** The crab's visit, in seconds: it runs up, the shells travel, it runs home. */
export const RUN = 0.6
export const TRAVEL = 1.2

interface ShellProps {
  index: number
  place: Nook
  /** Where the crab took it from, while it is being moved. */
  from: Nook | null
  /** When the crab came, on the scene's clock. */
  visit: RefObject<number>
  treasure: TreasureId
  open: boolean
  found: boolean
  aimed: boolean
  /** The crab moved it: held up for a moment when nothing may move. */
  held: boolean
  /** The round is over: everything dances. */
  done: boolean
  stuff: Stuff
  painted: Material
  calm: boolean
}

export function Shell({ index, place, from, visit, treasure, open, found, aimed, held, done, stuff, painted, calm }: ShellProps) {
  const whole = useRef<Group>(null)
  const lid = useRef<Group>(null)
  const prize = useRef<Mesh>(null)
  const life = useRef({ born: -1, open: 0, foundAt: -1 })

  useFrame(({ clock }, dt) => {
    if (!whole.current || !lid.current || !prize.current) return
    const now = clock.elapsedTime
    const own = life.current
    if (own.born < 0) own.born = now
    if (!found) own.foundAt = -1
    else if (own.foundAt < 0) own.foundAt = now

    const { position, rotation, scale } = whole.current
    if (from && !calm) {
      const t = smooth(clamp01((now - visit.current - RUN) / TRAVEL))
      const at = onTheWay(from, place, t)
      position.set(at.x, at.y, at.z)
      rotation.set(0, 0, Math.sin(t * Math.PI * 4) * 0.12)
    } else {
      const first = now === own.born
      const lift = held ? 0.3 : aimed && !open ? 0.1 : 0
      position.set(
        towards(position.x, place.x, 14, dt, calm || first), towards(position.y, lift, 14, dt, calm), towards(position.z, place.z, 14, dt, calm || first),
      )
      // A closed shell breathes a little, each in its own time.
      rotation.set(0, 0, 0)
    }
    scale.setScalar(calm ? 1 : Math.max(0.001, pop((now - own.born - 0.1 - noise(index, 3) * 0.45) * 2.4)))

    own.open = towards(own.open, open ? 1 : 0, open ? 11 : 15, dt, calm)
    const breath = calm || open ? 0 : Math.max(0, Math.sin(now * 0.9 + index * 2.4) - 0.93) * 1.2
    lid.current.rotation.set(-own.open * 1.6 - breath, 0, 0)
    // Open lids get small, or they would hide the treasure in the row behind.
    lid.current.scale.setScalar(1 - own.open * 0.62)

    const age = now - own.foundAt
    // A pair hops for joy; at the end they all do, in a wave.
    const joy = calm || !found ? 0 : Math.abs(Math.sin(age * 7)) * Math.exp(-age * 2.2) * 0.45
    const dance = calm || !done ? 0 : Math.max(0, Math.sin(now * 5 - place.x * 0.9 - place.z * 0.6)) * 0.22
    prize.current.visible = own.open > 0.03
    prize.current.position.set(0, 0.22 + own.open * 0.12 + joy + dance, 0.02)
    prize.current.rotation.set(-0.85, 0, calm ? 0 : Math.sin(now * 2.2 + index) * 0.12 + (found ? Math.sin(age * 9) * Math.exp(-age * 2) * 0.5 : 0))
    prize.current.scale.setScalar(Math.max(0.001, own.open * 0.66))
  })

  return (
    <group ref={whole}>
      <group position-z={-0.44}>
        <mesh geometry={stuff.bed} material={painted} receiveShadow />
        <group ref={lid} position-y={0.1}>
          <mesh geometry={stuff.lid} material={painted} castShadow receiveShadow />
          <mesh geometry={stuff.lining} material={painted} />
        </group>
      </group>
      <mesh ref={prize} geometry={TREASURE_SHAPES[treasure]} material={painted} castShadow visible={false} />
    </group>
  )
}
