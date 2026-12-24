import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { MeshStandardMaterial, type Group } from 'three'
import type { WorldId } from '../content/worlds'
import { boxOf, type Placement } from '../engine/shapes'
import { friendGeometry } from './models'
import { noise, pop, towards, turnTowards } from '../../../platform/three/motion'

const LOOKS = {
  happy: new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }),
  /** Does not fit where it is held now. */
  wrong: new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, color: '#ff8a8a', emissive: '#c01030', emissiveIntensity: 0.35 }),
  /** Already found: a little faded. */
  resting: new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, color: '#b9b4c4', transparent: true, opacity: 0.8 }),
} as const

interface FriendProps {
  world: WorldId
  size: number
  place: Placement
  look?: keyof typeof LOOKS
  /** In the player's hand. */
  held?: boolean
  /** Chosen, so it hops to say so. */
  picked?: boolean
  /** Each new number shakes its head. */
  refused?: number
  /** Seconds to wait before popping up; without it the friend was there all along. */
  popIn?: number
  calm: boolean
}

export function Friend({ world, size, place, look = 'happy', held = false, picked = false, refused = 0, popIn, calm }: FriendProps) {
  const group = useRef<Group>(null)
  const clock = useThree((s) => s.clock)
  const { w, h } = boxOf(place.id, place.turn)
  const goal = { x: place.x + w / 2 - size / 2, z: place.y + h / 2 - size / 2, angle: (-place.turn * Math.PI) / 2 }

  const born = useRef(-1)
  const shaken = useRef({ count: refused, at: -100 })
  const cheered = useRef({ look, at: -100 })
  useEffect(() => {
    if (shaken.current.count !== refused) shaken.current = { count: refused, at: clock.elapsedTime }
  }, [refused, clock])
  useEffect(() => {
    if (cheered.current.look !== look) cheered.current = { look, at: look === 'resting' ? clock.elapsedTime : -100 }
  }, [look, clock])

  const phase = noise(place.id.length * 7 + place.id.charCodeAt(0), 3) * 6
  useFrame((_, dt) => {
    const g = group.current
    if (!g) return
    const now = clock.elapsedTime
    if (born.current < 0) {
      born.current = now + (popIn ?? 0)
      g.position.set(goal.x, 0, goal.z)
      g.rotation.y = goal.angle
    }
    g.position.x = towards(g.position.x, goal.x, 18, dt, calm)
    g.position.z = towards(g.position.z, goal.z, 18, dt, calm)
    g.rotation.y = turnTowards(g.rotation.y, goal.angle, 14, dt, calm)
    g.rotation.z = 0
    if (calm) {
      g.position.y = held ? 0.3 : 0
      g.scale.setScalar(1)
      return
    }
    const breathing = look === 'resting' ? 0 : Math.sin(now * 2 + phase)
    let y = held ? 0.55 : 0.03 + breathing * 0.03
    if (picked && !held) y += Math.abs(Math.sin(now * 5)) * 0.12
    const age = now - born.current
    let grow = 1
    if (popIn !== undefined && age < 2.6) {
      grow = Math.max(0.001, pop(age / 0.55))
      // Out it comes: a big jump with a twirl, then two small hops.
      if (age > 0) {
        y += Math.abs(Math.sin(age * 3.6)) * 1.3 * Math.exp(-age * 1.3)
        g.rotation.y = goal.angle + Math.PI * 2 * Math.max(0, 1 - age / 0.8) ** 2
      }
    }
    const hop = now - cheered.current.at
    if (hop < 1) y += Math.sin(hop * Math.PI) * 0.8
    const shake = now - shaken.current.at
    if (picked && shake < 0.5) g.position.x += Math.sin(shake * 45) * 0.09 * (1 - shake * 2)
    g.rotation.z = look === 'resting' ? 0 : Math.sin(now * 1.6 + phase) * 0.035
    g.position.y = towards(g.position.y, y, 22, dt, false)
    g.scale.set(grow * (1 - breathing * 0.012), grow * (1 + breathing * 0.025), grow * (1 - breathing * 0.012))
  })

  return (
    <group ref={group}>
      <mesh geometry={friendGeometry(world, place.id)} material={LOOKS[look]} castShadow receiveShadow />
    </group>
  )
}
