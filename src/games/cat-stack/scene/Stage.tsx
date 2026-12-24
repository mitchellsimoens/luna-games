import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BoxGeometry, CircleGeometry, MeshBasicMaterial, MeshStandardMaterial, Plane, Vector3, type Mesh } from 'three'
import { Bits, type BitsHandle } from '../../../platform/three/Bits'
import { frame } from '../../../platform/three/camera'
import { Drift } from '../../../platform/three/Drift'
import { CameraRig, GameCanvas, useReleaseGraphics, type Opening } from '../../../platform/three/GameCanvas'
import { noise } from '../../../platform/three/motion'
import { usePointerLost } from '../../../platform/three/usePointerLost'
import type { ThemeId } from '../../../platform/storage/schemas'
import { LOOKS } from '../content/looks'
import { COLUMNS, landing, lastSquare, ROWS, type Match, type Side } from '../engine/match'
import { Cat, Waiting, type Mood, type Thud } from './Cats'
import { columnAt, columnX, CORNERS, FOOT_Y, home, LAY_DOWN, TILT } from './layout'
import { back, front, heart, puff, STUFF } from './models'

export interface StageProps {
  match: Match
  /** How many cats were there when this picture opened. */
  before: number
  theme: ThemeId
  myTurn: boolean
  /** The column somebody is choosing, or null. */
  aim: number | null
  /** Cats close to four. */
  worried: readonly number[]
  calm: boolean
  onAim(column: number | null): void
  onDrop(column: number): void
}

const FRONT = new Plane(new Vector3(0, 1, 0), 0)
/** Bigger than any screen, so a finger never slides off it. */
const TOUCH_SIZE = 80

const plain = new MeshBasicMaterial({ toneMapped: false })
const foot = new BoxGeometry(1.5, 0.35, 1.5)
const strip = new BoxGeometry(0.96, ROWS, 0.02)
const spot = new CircleGeometry(0.3, 28)

const columnUnder = (event: ThreeEvent<PointerEvent>): number | null => {
  const point = event.ray.intersectPlane(FRONT, new Vector3())
  // The frame lies on its back: up on it is away from the player here.
  return point && columnAt(point.x, -point.z)
}

/** Lights up the column, and the place where the cat would sit. */
function Target({ column, square, color, calm }: { column: number; square: number; color: string; calm: boolean }) {
  const mark = useRef<Mesh>(null)
  const material = useMemo(() => new MeshBasicMaterial({ color, transparent: true, opacity: 0.3, depthWrite: false }), [color])
  useEffect(() => () => material.dispose(), [material])
  useFrame(({ clock }) => mark.current?.scale.setScalar(calm ? 1 : 1 + Math.sin(clock.elapsedTime * 6) * 0.14))
  const [x, y] = home(square)
  return (
    <>
      <mesh geometry={strip} material={material} position={[columnX(column), 0, -0.6]} />
      <mesh ref={mark} geometry={spot} material={material} position={[x, y - 0.03, -0.5]} />
    </>
  )
}

function Scene({ opening, ...props }: StageProps & { opening: Opening }) {
  const { match, before, theme, myTurn, aim, worried, calm, onAim, onDrop } = props
  const invalidate = useThree((s) => s.invalidate)
  const clock = useThree((s) => s.clock)
  const aspect = opening.width / opening.height
  const goal = useMemo(() => frame(CORNERS, aspect, TILT), [aspect])
  const look = LOOKS[theme]
  const stuff = STUFF[theme]
  const [furry, wood, well] = useMemo(() => [
    new MeshStandardMaterial({ ...stuff.finish, vertexColors: true }),
    new MeshStandardMaterial({ ...stuff.finish, color: look.frame }),
    new MeshStandardMaterial({ roughness: 0.9, color: look.well }),
  ], [stuff, look])
  useReleaseGraphics()
  useEffect(() => () => [furry, wood, well].forEach((m) => m.dispose()), [furry, wood, well])
  // With reduced motion frames are only drawn when something changed.
  useEffect(() => invalidate())

  // ---- choosing: aim with a finger or the mouse, let go to drop ----
  const holding = useRef<number | null>(null)
  usePointerLost((pointer) => {
    if (holding.current !== pointer) return
    holding.current = null
    onAim(null)
  })
  const pointers = {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      if (holding.current !== null || !myTurn) return
      ;(e.target as Element).setPointerCapture(e.pointerId)
      holding.current = e.pointerId
      onAim(columnUnder(e))
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      if (holding.current === null ? e.pointerType === 'mouse' : holding.current === e.pointerId) onAim(columnUnder(e))
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => {
      if (holding.current !== e.pointerId) return
      holding.current = null
      const column = columnUnder(e)
      onAim(e.pointerType === 'mouse' ? column : null)
      if (column !== null) onDrop(column)
    },
    onPointerOut: () => {
      if (holding.current === null) onAim(null)
    },
  }

  // ---- what the cats are up to ----
  const thud = useRef<Thud | null>(null)
  const bits = useRef<BitsHandle>(null)
  const hearts = useRef<BitsHandle>(null)
  const land = (square: number) => {
    const [x, y] = home(square)
    thud.current = { column: square % COLUMNS, y, at: clock.elapsedTime }
    bits.current?.throwBits(
      Array.from({ length: 9 }, (_, i) => ({
        life: 0.55, gravity: 3, size: 0.6 + noise(i, square) * 0.7, color: look.cats[match.cells[square] ?? 'me'].soft,
        from: [x, y - 0.3, 0.2] as const,
        speed: [(i - 4) * 0.55, 0.8 + noise(i, 2) * 1.2, 0.6 + noise(i, 4)] as const,
      })),
    )
  }
  const { line, status } = match
  const newest = lastSquare(match)
  useEffect(() => {
    if (line.length === 0 || calm) return
    const colors = LOOKS[theme].party
    // Hearts from the winners, once they have landed and begin to dance.
    hearts.current?.throwBits(
      line.flatMap((square, n) => {
        const [x, y] = home(square)
        return Array.from({ length: 22 }, (_, i) => ({
          delay: 0.7 + n * 0.13 + noise(i, n) * 0.9, life: 1.8, gravity: -0.6, size: 0.7 + noise(i, 5 + n) * 0.9, color: colors[(i + n) % colors.length],
          from: [x + (noise(i, 8 + n) - 0.5) * 0.7, y, 0.4] as const,
          speed: [(noise(i, 2 + n) - 0.5) * 3.2, 0.8 + noise(i, 3 + n) * 2, 1 + noise(i, 4 + n)] as const,
        }))
      }),
    )
  }, [line, calm, theme])

  const moodOf = (square: number): Mood => {
    if (line.includes(square)) return 'cheering'
    if (status === 'draw') return 'asleep'
    return worried.includes(square) ? 'worried' : 'calm'
  }
  const winners = line.length > 0 ? line.reduce((sum, i) => sum + home(i)[0], 0) / line.length : null
  const watch = winners ?? (aim === null ? null : columnX(aim))
  const square = aim === null || status !== 'playing' ? null : landing(match.cells, aim)
  const [rest, setRest] = useState(3)
  if (aim !== null && aim !== rest) setRest(aim)

  const reach = 6.2
  return (
    <>
      <CameraRig goal={goal} opening={opening} calm={calm} tilt={TILT} />
      <hemisphereLight args={[look.light, look.shade, 2]} />
      <directionalLight
        position={[-5, 11, -7]}
        intensity={1.9}
        color={look.light}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={reach}
        shadow-camera-bottom={-reach}
        shadow-bias={-0.0006}
        shadow-normalBias={0.03}
      />
      <Drift {...stuff.drift} colors={look.drift} reach={7} calm={calm} count={30} />
      <group rotation={LAY_DOWN}>
        <mesh geometry={front} material={wood} castShadow receiveShadow />
        <mesh geometry={back} material={well} position-z={-0.72} receiveShadow />
        {[-1, 1].map((side) => (
          <mesh key={side} geometry={foot} material={wood} position={[side * 2.7, FOOT_Y + 0.17, -0.3]} />
        ))}
        {aim !== null && square !== null && <Target column={aim} square={square} color={look.glow} calm={calm} />}
        {match.cells.map((side: Side | null, i) => side && (
          <Cat
            key={i} square={i} side={side} stuff={stuff} furry={furry} mood={moodOf(i)} turn={line.indexOf(i)}
            fresh={match.columns.length > before && i === newest} watch={watch} thud={thud} calm={calm} onLand={land}
          />
        ))}
        <Waiting
          key={match.turn} side={match.turn} column={rest} aiming={aim !== null} shown={status === 'playing' && (myTurn || aim !== null)}
          stuff={stuff} furry={furry} calm={calm}
        />
        <Bits ref={bits} geometry={puff} material={plain} room={60} />
        <Bits ref={hearts} geometry={heart} material={plain} room={200} />
      </group>
      <mesh rotation-x={-Math.PI / 2} {...pointers}>
        <planeGeometry args={[TOUCH_SIZE, TOUCH_SIZE]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </>
  )
}

/** The 3D picture. It shows the match and reports touches; the rules live in the engine. */
export default function Stage(props: StageProps) {
  return <GameCanvas calm={props.calm}>{(opening) => <Scene {...props} opening={opening} />}</GameCanvas>
}
