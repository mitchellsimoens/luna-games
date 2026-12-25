import { useFrame } from '@react-three/fiber'
import { useRef, type RefObject } from 'react'
import type { Group, Material } from 'three'
import { towards } from '../../../platform/three/motion'
import type { Nook } from './layout'
import type { Stuff } from './models'
import { RUN, TRAVEL } from './Shell'

interface CrabProps {
  home: Nook
  /** How far it walks to each side of home. */
  roam: number
  /** Between the two shells it is moving. */
  work: Nook | null
  visit: RefObject<number>
  /** When it was tapped last, on the scene's clock. */
  tickled: RefObject<number>
  /** One more miss and it comes. */
  eager: boolean
  /** Nothing left to swap. */
  asleep: boolean
  done: boolean
  stuff: Stuff
  painted: Material
  calm: boolean
}

export function Crab({ home, roam, work, visit, tickled, eager, asleep, done, stuff, painted, calm }: CrabProps) {
  const whole = useRef<Group>(null)
  const claws = useRef<Group>(null)
  const legs = useRef<Group>(null)
  const walk = useRef({ steps: 0, along: 0 })

  useFrame(({ clock }, dt) => {
    if (!whole.current || !claws.current || !legs.current) return
    const now = clock.elapsedTime
    const own = walk.current
    const working = work !== null && now - visit.current < RUN + TRAVEL
    const { position, rotation, scale } = whole.current
    if (!calm && !asleep && !working) own.along += dt * (eager ? 1.5 : 0.5)
    const goal = working ? work : { x: calm ? 0 : Math.sin(own.along) * roam, z: home.z }
    const before = position.x + position.z
    const laugh = now - tickled.current
    const hop = calm || laugh > 0.9 ? 0 : Math.abs(Math.sin(laugh * 10)) * 0.35 * (1 - laugh / 0.9)
    const cheer = calm || !done ? 0 : Math.abs(Math.sin(now * 6)) * 0.25
    // It climbs over the shells on its way.
    const high = Math.max(0, Math.min(1, (home.z - position.z) * 2)) * 0.42
    position.set(towards(position.x, goal.x, 7, dt, calm), towards(position.y, high, 12, dt, calm) + (hop + cheer) * 0.3, towards(position.z, goal.z, 7, dt, calm))
    own.steps += Math.min(1, Math.abs(position.x + position.z - before) * 9)
    rotation.set(0, 0, calm ? 0 : Math.sin(own.steps * 2) * 0.09)
    scale.set(1, asleep && !done ? 0.86 : 1 + (calm ? 0 : Math.sin(now * 3) * 0.02), 1)
    legs.current.children.forEach((leg, i) => leg.rotation.set(calm ? 0 : Math.sin(own.steps * 2.4 + i * Math.PI) * 0.35, i * Math.PI, 0))
    const raised = asleep && !done ? 1.5 : eager || working || done || hop > 0 ? 0.25 : 0.7
    const snap = calm ? 0 : Math.sin(now * (eager || working || done ? 13 : 2.5)) * 0.12
    claws.current.children.forEach((claw, i) => {
      const side = i === 0 ? 1 : -1
      claw.rotation.set(0.25, 0, towards(claw.rotation.z, -side * (raised + snap), 12, dt, calm))
    })
  })

  return (
    <group ref={whole} position={[home.x, 0, home.z]}>
      <mesh geometry={stuff.crab} material={painted} castShadow />
      <group ref={legs}>
        {[0, 1].map((i) => <mesh key={i} geometry={stuff.legs} material={painted} position-y={0.15} castShadow />)}
      </group>
      <group ref={claws}>
        {[1, -1].map((side) => <mesh key={side} geometry={stuff.claw} material={painted} position={[side * 0.28, 0.24, 0.06]} castShadow />)}
      </group>
    </group>
  )
}
