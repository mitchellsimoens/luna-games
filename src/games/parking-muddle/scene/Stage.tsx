import { useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { MeshBasicMaterial, MeshStandardMaterial, Plane, Vector3 } from 'three'
import { Bits, type BitsHandle } from '../../../platform/three/Bits'
import { frame } from '../../../platform/three/camera'
import { Drift } from '../../../platform/three/Drift'
import { CameraRig, GameCanvas, useReleaseGraphics, type Opening } from '../../../platform/three/GameCanvas'
import { noise } from '../../../platform/three/motion'
import { usePointerLost } from '../../../platform/three/usePointerLost'
import type { ThemeId } from '../../../platform/storage/schemas'
import { LOOKS } from '../content/looks'
import type { Lot, Move } from '../engine/lot'
import { Barrier, CarToy, Guide, type Knock } from './Cars'
import { pull, release, take, type Holding } from './drag'
import { CORNERS, EXIT_Z, HALF, inTheWay, ROOF, TILT, type Nook } from './layout'
import { paper, STUFF } from './models'

export interface StageProps {
  lot: Lot
  out: boolean
  theme: ThemeId
  picked: number | null
  hint: Move | null
  calm: boolean
  onPick(car: number | null): void
  onDrive(move: Move): void
  onBump(): void
}

const ROOFS = new Plane(new Vector3(0, 1, 0), -ROOF)
/** Bigger than any screen, so a finger never slides off it. */
const TOUCH_SIZE = 80

const plain = new MeshBasicMaterial({ toneMapped: false })

function pointUnder(event: ThreeEvent<PointerEvent>): Nook | null {
  const point = event.ray.intersectPlane(ROOFS, new Vector3())
  return point && { x: point.x, z: point.z }
}

function Scene({ opening, ...props }: StageProps & { opening: Opening }) {
  const { lot, out, theme, picked, hint, calm, onPick, onDrive, onBump } = props
  const invalidate = useThree((s) => s.invalidate)
  const clock = useThree((s) => s.clock)
  const aspect = opening.width / opening.height
  const goal = useMemo(() => frame(CORNERS, aspect, TILT), [aspect])
  const look = LOOKS[theme]
  const stuff = STUFF[theme]
  const painted = useMemo(() => new MeshStandardMaterial({ ...stuff.finish, vertexColors: true }), [stuff])
  useReleaseGraphics()
  useEffect(() => () => painted.dispose(), [painted])
  // With reduced motion frames are only drawn when something changed.
  useEffect(() => invalidate())

  // ---- driving ----
  // The finger moves many times a second, so it lives outside React; only a finished move is told.
  const holding = useRef<Holding | null>(null)
  const knock = useRef<Knock | null>(null)
  const letGo = () => {
    holding.current = null
    invalidate()
  }
  // Undo or a new start under the finger: the cars stand elsewhere now, so let go.
  useEffect(() => {
    if (holding.current && holding.current.lot !== lot) holding.current = null
  }, [lot])
  usePointerLost((pointer) => {
    if (holding.current?.pointer === pointer) letGo()
  })
  const pointers = {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      const at = pointUnder(e)
      if (!at || holding.current || out) return
      const held = take(lot, at, e.pointerId)
      if (!held) {
        onPick(null)
        return
      }
      ;(e.target as Element).setPointerCapture(e.pointerId)
      holding.current = held
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      const held = holding.current
      const at = pointUnder(e)
      if (!at || held?.pointer !== e.pointerId) return
      const next = pull(held, at)
      if (next.bumped && !held.bumped) {
        const other = inTheWay(lot, held.car, next.off > 0 ? 1 : -1)
        knock.current = { car: other ?? held.car, at: clock.elapsedTime }
        onBump()
      }
      holding.current = next
      invalidate()
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => {
      const held = holding.current
      if (held?.pointer !== e.pointerId) return
      letGo()
      const move = release(held)
      if (move) onDrive(move)
      else onPick(held.car)
    },
  }

  // ---- out! ----
  const party = useRef<BitsHandle>(null)
  useEffect(() => {
    if (!out || calm) return
    const colors = LOOKS[theme].party
    party.current?.throwBits(
      Array.from({ length: 170 }, (_, i) => ({
        delay: 0.5 + noise(i, 1) * 0.6, life: 2.4, gravity: 5, size: 0.7 + noise(i, 5) * 0.8, color: colors[i % colors.length],
        from: [HALF + 0.2, 0.6, EXIT_Z + (noise(i, 2) - 0.5)] as const,
        speed: [-1 - noise(i, 3) * 5.5, 3.5 + noise(i, 4) * 4, (noise(i, 6) - 0.4) * 5] as const,
      })),
    )
  }, [out, calm, theme])

  const width = HALF * 1.7
  return (
    <>
      <CameraRig goal={goal} opening={opening} calm={calm} tilt={TILT} />
      <hemisphereLight args={[look.light, look.shade, 1.9]} />
      <directionalLight
        position={[-5, 14, 4]}
        intensity={1.9}
        color={look.light}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-width}
        shadow-camera-right={width}
        shadow-camera-top={width}
        shadow-camera-bottom={-width}
        shadow-bias={-0.0006}
        shadow-normalBias={0.03}
      />
      <Drift {...stuff.drift} colors={look.drift} reach={6} calm={calm} count={30} />
      <mesh geometry={stuff.lot} material={painted} receiveShadow />
      <Barrier stuff={stuff} painted={painted} open={out} calm={calm} />
      {lot.map((_, i) => (
        <CarToy
          key={i} lot={lot} index={i} theme={theme} stuff={stuff} painted={painted} picked={picked === i || hint?.car === i}
          out={out} holding={holding} knock={knock} calm={calm}
        />
      ))}
      {hint && !out && <Guide lot={lot} hint={hint} color={look.glow} calm={calm} />}
      <Bits ref={party} geometry={paper} material={plain} room={180} />
      <mesh rotation-x={-Math.PI / 2} position-y={ROOF} {...pointers}>
        <planeGeometry args={[TOUCH_SIZE, TOUCH_SIZE]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </>
  )
}

/** The 3D picture. It shows the lot and reports touches; the rules live in the engine. */
export default function Stage(props: StageProps) {
  return <GameCanvas calm={props.calm}>{(opening) => <Scene {...props} opening={opening} />}</GameCanvas>
}
