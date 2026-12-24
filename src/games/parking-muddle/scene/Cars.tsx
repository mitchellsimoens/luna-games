import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { AdditiveBlending, MeshBasicMaterial, PlaneGeometry, type Group, type Material, type Mesh } from 'three'
import { noise, pop, towards } from '../../../platform/three/motion'
import type { ThemeId } from '../../../platform/storage/schemas'
import { carColor, kindOf, LOOKS } from '../content/looks'
import type { Lot, Move } from '../engine/lot'
import type { Holding } from './drag'
import { along, EXIT_Z, HALF, middleOf } from './layout'
import { arrow, axlesOf, beam, carShape, WHEEL_RADIUS, type Stuff } from './models'

/** Somebody bumped into this car. */
export interface Knock {
  car: number
  at: number
}

/** How far headlights reach, in squares. */
const BEAM = 1.5
const headlights = new MeshBasicMaterial({ vertexColors: true, blending: AdditiveBlending, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false })

interface CarProps {
  lot: Lot
  index: number
  theme: ThemeId
  stuff: Stuff
  painted: Material
  picked: boolean
  out: boolean
  holding: RefObject<Holding | null>
  knock: RefObject<Knock | null>
  calm: boolean
}

export function CarToy({ lot, index, theme, stuff, painted, picked, out, holding, knock, calm }: CarProps) {
  const car = lot[index]
  const body = useRef<Group>(null)
  const shell = useRef<Mesh>(null)
  const wheels = useRef<Group>(null)
  const lights = useRef<Mesh>(null)
  const life = useRef({ born: -1, outAt: -1, at: NaN, speed: 0 })
  // Cars down the lot look up or down; the cat's car always looks at the exit.
  const turned = car.across ? (index > 0 && index % 2 ? Math.PI : 0) : index % 2 ? Math.PI / 2 : -Math.PI / 2
  const nose = car.across ? (turned === 0 ? 1 : -1) : turned > 0 ? -1 : 1
  const axles = axlesOf(car.length)

  useFrame(({ clock }, dt) => {
    if (!body.current || !shell.current || !wheels.current) return
    const now = clock.elapsedTime
    const own = life.current
    if (own.born < 0) own.born = now
    const age = now - own.born
    if (!out) own.outAt = -1
    else if (own.outAt < 0) own.outAt = now
    const since = out ? now - own.outAt : -1

    const held = holding.current?.car === index && holding.current.lot === lot ? holding.current : null
    const place = middleOf(car, held?.moved ? held.off : 0)
    let goal = along(car, place)
    // The cat waits for the barrier, and off it goes.
    const leaving = out && index === 0 && !calm ? Math.max(0, since - 0.5) : 0
    if (leaving > 0) goal += leaving * leaving * 9
    const was = Number.isNaN(own.at) ? goal : own.at
    const at = leaving > 0 ? goal : towards(was, goal, held ? 32 : 16, dt, calm)
    const speed = dt > 0 ? (at - was) / dt : 0
    own.speed = towards(own.speed, Math.max(-9, Math.min(9, speed)), 12, dt, calm)
    own.at = at

    const hit = knock.current?.car === index && !calm ? now - knock.current.at : -1
    const shake = hit >= 0 && hit < 0.6 ? Math.sin(hit * 38) * Math.exp(-hit * 7) : 0
    // Everybody else hoots and hops, one after another.
    const cheer = out && index > 0 && !calm ? since - 0.7 - index * 0.09 : -1
    const hop = cheer > 0 ? Math.max(0, Math.sin(cheer * 9)) * Math.exp(-cheer * 0.9) * 0.28 : 0
    const lift = picked && !out ? 0.12 : 0
    const { position, rotation, scale } = body.current
    position.set(
      car.across ? at : place.x,
      towards(position.y, lift, 14, dt, calm) * (hop > 0 ? 0 : 1) + hop,
      car.across ? place.z : at,
    )
    rotation.set(shake * 0.1, turned, 0)
    // They drive in one after another.
    scale.setScalar(calm ? 1 : Math.max(0.001, pop((age - 0.1 - noise(index, 3) * 0.4) * 2.4)))
    // The body leans back when it speeds up, and hums a little when it stands.
    shell.current.rotation.set(0, 0, calm ? 0 : own.speed * nose * 0.018)
    shell.current.position.set(0, calm ? 0 : Math.sin(now * 16 + index * 2) * (picked || held ? 0.012 : 0.004), 0)
    // Walls stop the light; the cat's shines out of the exit.
    const room = index === 0 ? BEAM : HALF - at * nose - car.length / 2 + 0.1
    lights.current?.scale.set(Math.min(BEAM, Math.max(0.001, room)), 1, 1)
    for (const axle of wheels.current.children) axle.rotation.set(0, 0, (-at * nose) / WHEEL_RADIUS)
  })

  return (
    <group ref={body}>
      <mesh ref={shell} geometry={carShape(theme, kindOf(lot, index), carColor(LOOKS[theme], index))} material={painted} castShadow receiveShadow />
      <group ref={wheels}>
        {axles.map((x) => <mesh key={x} geometry={stuff.axle} material={painted} position={[x, WHEEL_RADIUS, 0]} castShadow />)}
      </group>
      {theme === 'night' && <mesh ref={lights} geometry={beam} material={headlights} position={[car.length / 2 - 0.1, 0.03, 0]} />}
    </group>
  )
}

/** Lifts when the way is free. */
export function Barrier({ stuff, painted, open, calm }: { stuff: Stuff; painted: Material; open: boolean; calm: boolean }) {
  const arm = useRef<Mesh>(null)
  useFrame((_, dt) => arm.current?.rotation.set(towards(arm.current.rotation.x, open ? -1.35 : 0, 9, dt, calm), 0, 0))
  return <mesh ref={arm} geometry={stuff.barrier} material={painted} position={[HALF + 0.18, 0.42, EXIT_Z - 0.55]} castShadow />
}

const pad = new PlaneGeometry(1, 1)

interface GuideProps {
  lot: Lot
  /** Shows this move. */
  hint: Move
  color: string
  calm: boolean
}

/** A hint: a glow where the car should go, and an arrow flying there. */
export function Guide({ lot, hint, color, calm }: GuideProps) {
  const pointer = useRef<Mesh>(null)
  const [glow, bright] = useMemo(() => [
    new MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false }),
    new MeshBasicMaterial({ color, toneMapped: false }),
  ], [color])
  useEffect(() => () => [glow, bright].forEach((m) => m.dispose()), [glow, bright])
  const car = lot[hint.car]
  const [from, to] = [middleOf(car), middleOf(car, hint.by)]
  const way = Math.sign(hint.by)
  useFrame(({ clock }) => {
    const t = calm ? 0.6 : (clock.elapsedTime * 0.8) % 1
    pointer.current?.position.set(from.x + (to.x - from.x) * t, 1.15, from.z + (to.z - from.z) * t)
  })
  return (
    <>
      <mesh geometry={pad} material={glow} position={[to.x, 0.02, to.z]} rotation-x={-Math.PI / 2} scale={car.across ? [car.length - 0.1, 0.9, 1] : [0.9, car.length - 0.1, 1]} />
      <mesh ref={pointer} geometry={arrow} material={bright} rotation={[-Math.PI / 2, 0, car.across ? (way > 0 ? 0 : Math.PI) : way > 0 ? -Math.PI / 2 : Math.PI / 2]} />
    </>
  )
}
