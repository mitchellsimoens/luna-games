import { useFrame } from '@react-three/fiber'
import { useRef, useState, type RefObject } from 'react'
import type { Group, Material, Mesh } from 'three'
import { noise, pop, towards } from '../../../platform/three/motion'
import type { Side } from '../engine/match'
import { columnX, fallSeconds, heightAt, home, WAIT_Y } from './layout'
import { eyes, type Stuff } from './models'

/** Behind the frame while it falls, then the face comes forward through the window. */
const [Z_FALL, Z_SIT, Z_CHEER] = [-0.38, -0.13, 0.2]
const EYES_AT = [0, 0.045, 0.225] as const

export type Mood = 'calm' | 'worried' | 'cheering' | 'asleep'

/** The last cat that landed: the ones underneath feel it. */
export interface Thud {
  column: number
  y: number
  at: number
}

interface CatProps {
  square: number
  side: Side
  stuff: Stuff
  furry: Material
  mood: Mood
  /** Its place among the winners. */
  turn: number
  /** Dropped now, not there from the start. */
  fresh: boolean
  /** Where everybody looks, or null for straight ahead. */
  watch: number | null
  thud: RefObject<Thud | null>
  calm: boolean
  onLand(square: number): void
}

export function Cat({ square, side, stuff, furry, mood, turn, fresh, watch, thud, calm, onLand }: CatProps) {
  const body = useRef<Group>(null)
  const gaze = useRef<Mesh>(null)
  const [falls] = useState(fresh && !calm)
  const life = useRef({ born: -1, landed: !falls, cheerFrom: -1 })
  const [x, y] = home(square)
  const height = WAIT_Y - y

  useFrame(({ clock }, dt) => {
    if (!body.current || !gaze.current) return
    const now = clock.elapsedTime
    const own = life.current
    if (own.born < 0) own.born = now
    const age = now - own.born
    const up = falls ? heightAt(age, height) : 0
    const since = falls ? age - fallSeconds(height) : age
    if (!own.landed && since >= 0) {
      own.landed = true
      onLand(square)
    }

    // Flat on landing, and a little when another cat lands on top.
    let squash = falls && since > 0 ? Math.exp(-since * 9) * Math.cos(since * 26) * 0.24 : 0
    const hit = thud.current
    if (hit && hit.column === square % 7 && hit.y > y && !calm) {
      const t = now - hit.at - (hit.y - y) * 0.035
      if (t > 0 && t < 1) squash += Math.exp(-t * 8) * Math.cos(t * 24) * 0.14
    }

    if (mood !== 'cheering') own.cheerFrom = -1
    else if (own.cheerFrom < 0) own.cheerFrom = now
    const cheer = mood === 'cheering' ? now - own.cheerFrom - 0.55 - turn * 0.13 : -1
    const hop = cheer > 0 && !calm ? Math.abs(Math.sin(cheer * 5)) : 0
    const worry = mood === 'worried' ? (calm ? 0.2 : Math.sin(now * 13 + square) * 0.07) : 0
    const breath = calm ? 0 : Math.sin(now * 2 + square * 1.7) * 0.012

    const { position, rotation, scale } = body.current
    const goalZ = mood === 'cheering' && (calm || cheer > 0) ? Z_CHEER : falls && since < 0.12 ? Z_FALL : Z_SIT
    position.set(x, y + up + hop * 0.12 - squash * 0.3, towards(own.born === now ? goalZ : position.z, goalZ, 11, dt, calm))
    rotation.set(0, 0, worry + (cheer > 0 && !calm ? Math.sin(cheer * 5) * 0.22 : 0))
    // Cats that were there already pop in one after another.
    const size = calm || falls ? 1 : Math.max(0.001, pop((age - 0.1 - noise(square, 3) * 0.3) * 2.6))
    scale.set(size * (1 + squash * 0.7), size * (1 - squash + breath), size)

    const blinking = !calm && (now * 0.31 + noise(square, 7) * 3) % 1 < 0.035
    const open = mood === 'asleep' || blinking ? 0.12 : mood === 'worried' ? 1.18 : 1
    gaze.current.scale.set(1, towards(gaze.current.scale.y, open, 30, dt, calm), 1)
    const look = watch === null ? 0 : Math.max(-1, Math.min(1, (watch - x) / 2)) * 0.05
    gaze.current.position.set(towards(gaze.current.position.x, look, 9, dt, calm), EYES_AT[1], EYES_AT[2])
  })

  return (
    <group ref={body} position={[x, y, Z_SIT]}>
      <mesh geometry={stuff.heads[side]} material={furry} castShadow receiveShadow />
      <mesh ref={gaze} geometry={eyes} material={furry} position={EYES_AT} />
    </group>
  )
}

interface WaitingProps {
  side: Side
  /** The column it hovers over. */
  column: number
  /** Somebody is choosing with a finger, a mouse or the keyboard. */
  aiming: boolean
  shown: boolean
  stuff: Stuff
  furry: Material
  calm: boolean
}

/** The next cat, floating over the board. */
export function Waiting({ side, column, aiming, shown, stuff, furry, calm }: WaitingProps) {
  const body = useRef<Group>(null)
  const gaze = useRef<Mesh>(null)
  useFrame(({ clock }, dt) => {
    if (!body.current || !gaze.current) return
    const now = clock.elapsedTime
    const { position, rotation, scale } = body.current
    const goal = columnX(column)
    const nextX = towards(position.x, goal, 14, dt, calm)
    // It leans into the way it goes.
    rotation.set(0, 0, calm ? 0 : Math.max(-0.4, Math.min(0.4, (position.x - goal) * 0.35)) + Math.sin(now * 2.4) * 0.04)
    position.set(nextX, WAIT_Y + (calm ? 0 : Math.sin(now * 3) * (aiming ? 0.02 : 0.06)), 0)
    const size = towards(scale.x, shown ? 1.06 : 0.001, 16, dt, calm)
    scale.setScalar(size)
    // It looks down at where it is going.
    const blinking = !calm && (now * 0.37) % 1 < 0.04
    gaze.current.position.set(0, EYES_AT[1] - (aiming ? 0.035 : 0), EYES_AT[2])
    gaze.current.scale.set(1, blinking ? 0.12 : 1, 1)
  })
  return (
    <group ref={body} position={[columnX(column), WAIT_Y, 0]} scale={0.001}>
      <mesh geometry={stuff.heads[side]} material={furry} castShadow />
      <mesh ref={gaze} geometry={eyes} material={furry} position={EYES_AT} />
    </group>
  )
}
