import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { MeshBasicMaterial, MeshStandardMaterial, Plane, RingGeometry, Vector3, type Mesh } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Bits, type BitsHandle } from '../../../platform/three/Bits'
import { frame } from '../../../platform/three/camera'
import { Drift } from '../../../platform/three/Drift'
import { CameraRig, GameCanvas, useReleaseGraphics, type Opening } from '../../../platform/three/GameCanvas'
import { noise } from '../../../platform/three/motion'
import { usePointerLost } from '../../../platform/three/usePointerLost'
import type { ThemeId } from '../../../platform/storage/schemas'
import { LOOKS } from '../content/looks'
import { LEVELS } from '../engine/levels'
import { crabAbout, crabIn, type Round } from '../engine/round'
import { Crab } from './Crab'
import { beach, cornersOf, crabHome, nookOf, squareAt, TILT, TOUCH, type Nook } from './layout'
import { paper, STUFF } from './models'
import { Shell } from './Shell'

export interface StageProps {
  round: Round
  /** Where every shell is to be seen now. */
  places: readonly number[]
  /** Which shells are open now. */
  open: readonly boolean[]
  /** The crab is moving shells. */
  crabWorks: boolean
  aim: number | null
  /** The square the keyboard is on. */
  focus: number | null
  theme: ThemeId
  calm: boolean
  onAim(square: number | null): void
  onOpen(square: number): void
  /** Everything can be seen. */
  onReady(): void
}

const TOUCHED = new Plane(new Vector3(0, 1, 0), -TOUCH)
/** Bigger than any screen, so a finger never slides off it. */
const TOUCH_SIZE = 80
const plain = new MeshBasicMaterial({ toneMapped: false })
const wideRing = new RingGeometry(0.42, 0.53, 40)
const thinRing = new RingGeometry(0.46, 0.52, 40)
/** The shells pop in first. */
const READY_MS = 900

function pointUnder(event: ThreeEvent<PointerEvent>): Nook | null {
  const point = event.ray.intersectPlane(TOUCHED, new Vector3())
  return point && { x: point.x, z: point.z }
}

/** Small waves around the sand. */
function Foam({ round, theme, calm }: Pick<StageProps, 'round' | 'theme' | 'calm'>) {
  const foam = useRef<Mesh>(null)
  const look = LOOKS[theme]
  const { z, width, depth } = beach(LEVELS[round.level])
  const [sand, edge] = useMemo(() => [new RoundedBoxGeometry(width, 0.3, depth, 3, 0.14), new RoundedBoxGeometry(width + 0.3, 0.2, depth + 0.3, 3, 0.09)], [width, depth])
  useEffect(() => () => [sand, edge].forEach((g) => g.dispose()), [sand, edge])
  useFrame(({ clock }) => {
    const wave = calm ? 0 : Math.sin(clock.elapsedTime * 1.1)
    foam.current?.scale.set(1 + wave * 0.012, 1, 1 + wave * 0.014)
  })
  return (
    <group position-z={z}>
      <mesh geometry={sand} position-y={-0.15} receiveShadow><meshStandardMaterial color={look.sand} roughness={0.95} /></mesh>
      <mesh ref={foam} geometry={edge} position-y={-0.24}><meshStandardMaterial color={look.foam} roughness={0.4} /></mesh>
      <mesh geometry={edge} position-y={-0.42} scale={[1.03, 1.4, 1.04]}><meshStandardMaterial color={look.wet} roughness={0.8} /></mesh>
    </group>
  )
}

/** Drawn over everything, so no shell can hide it. */
function Ring({ at, color, wide }: { at: Nook; color: string; wide?: boolean }) {
  return (
    <mesh geometry={wide ? wideRing : thinRing} position={[at.x, 0.02, at.z]} rotation-x={-Math.PI / 2} renderOrder={5}>
      <meshBasicMaterial color={color} transparent depthTest={false} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

function Scene({ opening, ...props }: StageProps & { opening: Opening }) {
  const { round, places, open, crabWorks, aim, focus, theme, calm, onAim, onOpen, onReady } = props
  const invalidate = useThree((s) => s.invalidate)
  const clock = useThree((s) => s.clock)
  const size = LEVELS[round.level]
  const aspect = opening.width / opening.height
  const goal = useMemo(() => frame(cornersOf(size), aspect, TILT), [size, aspect])
  const look = LOOKS[theme]
  const stuff = STUFF[theme]
  const painted = useMemo(() => new MeshStandardMaterial({ ...stuff.finish, vertexColors: true }), [stuff])
  useReleaseGraphics()
  useEffect(() => () => painted.dispose(), [painted])
  // With reduced motion frames are only drawn when something changed.
  useEffect(() => invalidate())

  const ready = useRef(onReady)
  useEffect(() => {
    ready.current = onReady
  })
  useEffect(() => {
    const timer = setTimeout(() => ready.current(), READY_MS)
    return () => clearTimeout(timer)
  }, [])

  // ---- the crab ----
  const visit = useRef(-9)
  const tickled = useRef(-9)
  // Before the first picture of the visit, or the shells would show at their goal for a moment.
  useLayoutEffect(() => {
    if (crabWorks) visit.current = clock.elapsedTime
  }, [crabWorks, clock])
  const moving = crabWorks ? round.swap : null
  const work = useMemo(() => {
    if (!moving) return null
    const [a, b] = moving.from.map((square) => nookOf(square, size))
    return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }
  }, [moving, size])
  const home = crabHome(size)
  /** Without the walk to watch, the rings stay until the next shell is opened. */
  const marked = moving ?? (calm && places === round.at ? round.swap : null)

  // ---- opening ----
  const pressed = useRef<{ pointer: number; square: number } | null>(null)
  usePointerLost((pointer) => {
    if (pressed.current?.pointer !== pointer) return
    pressed.current = null
    onAim(null)
  })
  const pointers = {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      const at = pointUnder(e)
      if (!at || pressed.current) return
      const square = squareAt(at, size)
      if (square === null) {
        // Tickle the crab, and it hops.
        if (Math.abs(at.z - home.z) < 0.6 && Math.abs(at.x) < size.columns / 2) tickled.current = clock.elapsedTime
        return
      }
      // Only a finger on a shell counts, so a thumb that rests beside them is in nobody's way.
      ;(e.target as Element).setPointerCapture(e.pointerId)
      pressed.current = { pointer: e.pointerId, square }
      if (square !== aim) onAim(square)
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      if (e.pointerType !== 'mouse' || pressed.current) return
      const at = pointUnder(e)
      const square = at && squareAt(at, size)
      if (square !== aim) onAim(square)
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => {
      const down = pressed.current
      if (down?.pointer !== e.pointerId) return
      pressed.current = null
      const at = pointUnder(e)
      if (e.pointerType !== 'mouse') onAim(null)
      if (at && squareAt(at, size) === down.square) onOpen(down.square)
    },
  }

  // ---- sparkles ----
  const bits = useRef<BitsHandle>(null)
  const { last, done } = round
  useEffect(() => {
    if (!last?.pair || calm) return
    const { party } = LOOKS[theme]
    bits.current?.throwBits(
      last.shells.flatMap((shell) => {
        const { x, z } = nookOf(places[shell], size)
        return Array.from({ length: 16 }, (_, i) => ({
          delay: 0.15 + noise(i, shell) * 0.1, life: 0.9, gravity: 6, size: 0.5 + noise(i, 5) * 0.6, color: party[i % party.length],
          from: [x, 0.35, z] as const, speed: [(noise(i, shell + 1) - 0.5) * 4, 2 + noise(i, shell + 2) * 2, (noise(i, shell + 3) - 0.5) * 4] as const,
        }))
      }),
    )
    // Only a new turn throws sparkles, not a shell that moves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last, calm])
  useEffect(() => {
    if (!done || calm) return
    const { party } = LOOKS[theme]
    bits.current?.throwBits(
      Array.from({ length: 170 }, (_, i) => ({
        delay: 0.5 + noise(i, 1) * 0.9, life: 2.6, gravity: 4.5, size: 0.8 + noise(i, 5), color: party[i % party.length],
        from: [(noise(i, 2) - 0.5) * size.columns, 0.3, (noise(i, 3) - 0.5) * size.rows] as const,
        speed: [(noise(i, 4) - 0.5) * 3, 4 + noise(i, 6) * 3, (noise(i, 7) - 0.5) * 3] as const,
      })),
    )
  }, [done, calm, theme, size])

  const width = Math.max(size.columns, size.rows) * 0.85 + 0.6
  const aimed = aim === null ? -1 : places.indexOf(aim)
  return (
    <>
      <CameraRig goal={goal} opening={opening} calm={calm} tilt={TILT} />
      <hemisphereLight args={[look.light, look.shade, 1.9]} />
      <directionalLight
        position={[-5, 14, 5]} intensity={1.8} color={look.light} castShadow shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-width} shadow-camera-right={width} shadow-camera-top={width} shadow-camera-bottom={-width}
        shadow-bias={-0.0006} shadow-normalBias={0.03}
      />
      <Drift {...stuff.drift} colors={look.drift} reach={size.columns} calm={calm} count={30} />
      <Foam round={round} theme={theme} calm={calm} />
      {marked?.from.map((square) => <Ring key={square} at={nookOf(square, size)} color={look.mark} wide />)}
      {focus !== null && <Ring at={nookOf(focus, size)} color={look.mark} />}
      {round.treasure.map((treasure, shell) => {
        const taken = moving ? moving.shells.indexOf(shell) : -1
        return (
          <Shell
            key={shell} index={shell} place={nookOf(places[shell], size)} from={moving && taken >= 0 ? nookOf(moving.from[taken], size) : null} visit={visit}
            treasure={treasure} open={open[shell]} found={round.found[shell]} aimed={aimed === shell && !crabWorks} held={calm && taken >= 0} done={done} stuff={stuff} painted={painted} calm={calm}
          />
        )
      })}
      <Crab
        home={home} roam={size.columns / 2 - 0.3} work={work} visit={visit} tickled={tickled} eager={crabIn(round) === 1 && crabAbout(round)}
        asleep={!crabAbout(round)} done={done} stuff={stuff} painted={painted} calm={calm}
      />
      <Bits ref={bits} geometry={paper} material={plain} room={210} />
      <mesh rotation-x={-Math.PI / 2} position-y={TOUCH} {...pointers}>
        <planeGeometry args={[TOUCH_SIZE, TOUCH_SIZE]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </>
  )
}

/** The 3D picture. It shows the beach and reports touches; the rules live in the engine. */
export default function Stage(props: StageProps) {
  return <GameCanvas calm={props.calm}>{(opening) => <Scene {...props} opening={opening} />}</GameCanvas>
}
