import { useFrame } from '@react-three/fiber'
import { useRef, type RefObject } from 'react'
import type { Material, Mesh } from 'three'
import { clamp01, noise, towards } from '../../../platform/three/motion'
import { DECK, isRed, rankOf, type Card } from '../engine/cards'
import { COLUMNS, isHome } from '../engine/table'
import { CARD, type Nook, type Place } from './layout'
import { CARD_SHAPES } from './models'

export interface Holding {
  pointer: number
  pile: number
  /** From the lowest card to the top one. */
  cards: readonly Card[]
  finger: Nook
  /** From the finger to the middle of the first card. */
  grab: Nook
  from: Nook
  moved: boolean
}

interface CardsProps {
  places: readonly Place[]
  holding: RefObject<Holding | null>
  /** Cards that could not go anywhere, and when they said so. */
  refused: RefObject<{ cards: readonly Card[]; at: number }>
  /** Under the mouse or the keyboard. */
  aimed: readonly Card[]
  hinted: readonly Card[]
  won: boolean
  /** Where the pack lies: cards are dealt from it. */
  pack: Nook
  /** How far the cards may jump at the end. */
  edge: { x: number; z: number }
  material: Material
  calm: boolean
}

interface Pose {
  x: number
  y: number
  z: number
  /** 0 lies face up, 1 face down. */
  flip: number
  pile: number
  /** When it came to the pile it is on. */
  since: number
  jump: { x: number; z: number; vx: number; vz: number } | null
}

/** Dealing: the time between two cards, and the time for all of them. */
const DEAL = 0.035
const FAN = 0.43
const JUMPS = { apart: 0.06, fall: 11, bounce: 0.8 }

/** All 52 cards. They glide to where the rules put them; the finger, the end and small joys come on top. */
export function Cards({ places, holding, refused, aimed, hinted, won, pack, edge, material, calm }: CardsProps) {
  const meshes = useRef<(Mesh | null)[]>([])
  const poses = useRef<Pose[]>([])
  const born = useRef(-1)
  const wonAt = useRef(-1)

  useFrame(({ clock }, rawDt) => {
    const now = clock.elapsedTime
    // After a pause the first picture must not leap.
    const dt = Math.min(rawDt, 0.05)
    if (born.current < 0) born.current = now
    if (!won) wonAt.current = -1
    else if (wonAt.current < 0) wonAt.current = now
    const held = holding.current

    for (let card = 0; card < DECK; card++) {
      const mesh = meshes.current[card]
      if (!mesh) continue
      const place = places[card]
      const pose = (poses.current[card] ??= calm
        ? { x: place.x, y: place.y, z: place.z, flip: place.up ? 0 : 1, pile: place.pile, since: -9, jump: null }
        : { x: pack.x, y: 0.3, z: pack.z, flip: 1, pile: place.pile, since: -9, jump: null })
      if (pose.pile !== place.pile) {
        pose.pile = place.pile
        pose.since = now
      }
      // The first cards of all columns come first, like a real dealer does it.
      // The other piles only have cards when a round goes on: those need no dealing.
      const wait = place.pile < COLUMNS ? (place.pile + (place.y / CARD.thick) * 5) * DEAL : 0
      const dealt = calm || now - born.current > wait
      const order = held?.moved ? held.cards.indexOf(card) : -1

      let [tilt, turn] = [0, 0]
      if (won && !calm && jump(pose, card, now - wonAt.current, dt, edge)) {
        mesh.position.set(pose.x, pose.y, pose.z)
        mesh.rotation.set(0, noise(card, 4) * 4 * (now - wonAt.current - 1), 0)
        continue
      }
      if (order >= 0 && held) {
        // Each card follows the one below it a little later, so a run swings behind the finger.
        const goal = { x: held.finger.x + held.grab.x, z: held.finger.z + held.grab.z + order * FAN }
        const speed = Math.max(9, 30 - order * 4)
        tilt = calm ? 0 : Math.max(-0.3, Math.min(0.3, (goal.x - pose.x) * -0.55))
        pose.x = towards(pose.x, goal.x, speed, dt, calm)
        pose.z = towards(pose.z, goal.z, speed, dt, calm)
        pose.y = towards(pose.y, 1 + order * CARD.thick * 1.5, 18, dt, calm)
        pose.since = now
      } else if (dealt) {
        const far = Math.abs(place.x - pose.x) + Math.abs(place.z - pose.z)
        pose.x = towards(pose.x, place.x, 13, dt, calm)
        pose.z = towards(pose.z, place.z, 13, dt, calm)
        // Cards on their way pass above those that lie.
        const lift = (aimed.includes(card) ? 0.12 : 0) + (far > 0.03 ? Math.min(0.9, 0.15 + far * 0.3) : 0)
        pose.y = towards(pose.y, place.y + lift, far > 0.03 ? 16 : 20, dt, calm)
        pose.flip = towards(pose.flip, place.up ? 0 : 1, 11, dt, calm)
      }

      let y = pose.y + Math.sin(pose.flip * Math.PI) * 0.55
      let scale = 1
      if (!calm) {
        const age = now - pose.since
        // A little hop when it comes home.
        if (isHome(pose.pile) && age > 0.22 && age < 0.72) {
          const t = (age - 0.22) / 0.5
          scale = 1 + Math.sin(t * Math.PI) * 0.16
          turn = Math.sin(t * Math.PI * 3) * (1 - t) * 0.14
        }
        const no = now - refused.current.at
        if (no < 0.45 && refused.current.cards.includes(card)) turn = Math.sin(no * 42) * 0.11 * (1 - no / 0.45)
        if (hinted.includes(card)) {
          const hop = Math.max(0, Math.sin(now * 5))
          y += hop * 0.35
          turn += Math.sin(now * 10) * 0.03 * hop
        }
        // Royals are alive: now and then one looks around.
        if (place.top && place.up && rankOf(card) > 9 && order < 0) turn += Math.sin(now * 9) * 0.05 * clamp01(Math.sin(now * 0.8 + card * 1.9) * 8 - 7)
      }
      mesh.position.set(pose.x, y, pose.z)
      mesh.rotation.set(0, turn, pose.flip * Math.PI + tilt)
      mesh.scale.setScalar(scale)
    }
  })

  return CARD_SHAPES.map((geometry, card) => (
    <mesh key={card} ref={(mesh) => void (meshes.current[card] = mesh)} geometry={geometry} material={material} castShadow receiveShadow />
  ))
}

/** At the end the cards leap off their piles, kings first, and bounce out of the picture. */
function jump(pose: Pose, card: Card, age: number, dt: number, edge: { x: number; z: number }): boolean {
  const order = (12 - rankOf(card)) * 4 + Math.floor(card / 13)
  if (age - 0.5 < order * JUMPS.apart) return false
  const way = noise(card, 1) < 0.68 ? -1 : 1
  pose.jump ??= { x: pose.x, z: pose.z, vx: way * (1.6 + noise(card, 2) * 3.4), vz: -2 - noise(card, 3) * 3 + (isRed(card) ? 0.6 : 0) }
  const own = pose.jump
  own.vz += JUMPS.fall * dt
  own.x += own.vx * dt
  own.z += own.vz * dt
  if (own.z > edge.z && own.vz > 0) {
    own.z = edge.z
    own.vz *= -JUMPS.bounce
  }
  pose.x = own.x
  pose.z = own.z
  pose.y = 1 + order * CARD.thick * 1.2
  return true
}
