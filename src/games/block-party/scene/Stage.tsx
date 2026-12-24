import { useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BoxGeometry, MeshBasicMaterial, Plane, Vector3 } from 'three'
import { Bits, type BitsHandle } from '../../../platform/three/Bits'
import { cellAt, frame } from '../../../platform/three/camera'
import { Drift } from '../../../platform/three/Drift'
import { CameraRig, GameCanvas, useReleaseGraphics, type Opening } from '../../../platform/three/GameCanvas'
import { noise } from '../../../platform/three/motion'
import { usePointerLost } from '../../../platform/three/usePointerLost'
import type { ThemeId } from '../../../platform/storage/schemas'
import { LOOKS } from '../content/looks'
import { LEVELS, preview, spots, type Cells, type Game, type Lines, type Spot } from '../engine/game'
import { paintOf, shapeOf } from '../engine/shapes'
import type { LastMove } from '../ui/useRound'
import { Blocks } from './Blocks'
import { Hand, type Holding } from './Hand'
import { arrange, heldAt, nookAt, snap, TILT, type Nook } from './layout'
import { STUFF } from './stuff'

export interface StageProps {
  game: Game
  last: LastMove | null
  theme: ThemeId
  /** The waiting block chosen with a tap or a key. */
  picked: number | null
  focused: number | null
  /** Where the picked block would go. */
  aimed: { cells: Cells; covered: readonly number[]; lines: Lines } | null
  /** Something to celebrate happened with the last move. */
  party: boolean
  calm: boolean
  onDrop(slot: number, at: Spot): boolean
  /** Let go over the board where it does not fit. */
  onMiss(): void
  onPick(slot: number): void
  onAim(square: number | null): void
  onSquare(square: number): void
}

const GROUND = new Plane(new Vector3(0, 1, 0), 0)
/** Bigger than any screen, so a finger never slides off it. */
const TOUCH_SIZE = 80
/** Less than this is a tap, not a drag. */
const TAP = 0.45

const confetti = new BoxGeometry(0.18, 0.18, 0.03)
const plain = new MeshBasicMaterial({ toneMapped: false })

function groundUnder(event: ThreeEvent<PointerEvent>): Nook | null {
  const point = event.ray.intersectPlane(GROUND, new Vector3())
  return point && { x: point.x, z: point.z }
}

function Scene({ opening, ...props }: StageProps & { opening: Opening }) {
  const { game, last, theme, picked, focused, aimed, party, calm, onDrop, onMiss, onPick, onAim, onSquare } = props
  const aspect = opening.width / opening.height
  const invalidate = useThree((s) => s.invalidate)
  const { size } = LEVELS[game.level]
  const look = LOOKS[theme]
  const stuff = STUFF[theme]
  const material = useMemo(() => stuff.makeMaterial(), [stuff])
  const plan = useMemo(() => arrange(size, aspect), [size, aspect])
  const goal = useMemo(() => frame(plan.corners, aspect, TILT), [plan, aspect])
  const over = game.status === 'over'
  const bits = useRef<BitsHandle>(null)
  const paper = useRef<BitsHandle>(null)

  useReleaseGraphics()
  useEffect(() => () => {
    material.map?.dispose()
    material.dispose()
  }, [material])
  // With reduced motion frames are only drawn when something changed.
  useEffect(() => invalidate())

  // ---- dragging ----
  // The finger moves many times a second, so it lives outside React; only a new target is drawn anew.
  const holding = useRef<(Holding & { from: Nook; moved: boolean }) | null>(null)
  const [target, setTarget] = useState<{ slot: number; at: Spot } | null>(null)
  const letGo = () => {
    holding.current = null
    setTarget(null)
    invalidate()
  }
  usePointerLost((pointer) => {
    if (holding.current?.pointer === pointer) letGo()
  })
  const targetOf = (held: Holding): { slot: number; at: Spot } | null => {
    const id = game.hand[held.slot]
    if (!id) return null
    const shape = shapeOf(id)
    const at = snap(heldAt(held.finger, shape, plan, held.touch), shape, size, spots(game.cells, size, shape))
    return at && { slot: held.slot, at }
  }

  const pointers = {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      const at = groundUnder(e)
      if (!at || holding.current || over) return
      const slot = nookAt(plan, at.x, at.z)
      ;(e.target as Element).setPointerCapture(e.pointerId)
      if (slot !== null && game.hand[slot])
        holding.current = { slot, pointer: e.pointerId, touch: e.pointerType !== 'mouse', finger: at, from: at, moved: false }
      else onAim(cellAt(at.x, at.z, size))
      invalidate()
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      const at = groundUnder(e)
      const held = holding.current
      if (!at) return
      if (!held) {
        if (picked !== null) onAim(cellAt(at.x, at.z, size))
        return
      }
      if (held.pointer !== e.pointerId) return
      const moved = held.moved || Math.abs(at.x - held.from.x) + Math.abs(at.z - held.from.z) > TAP
      holding.current = { ...held, finger: at, moved }
      const next = moved ? targetOf(holding.current) : null
      if (next?.at.x !== target?.at.x || next?.at.y !== target?.at.y) setTarget(next)
      invalidate()
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => {
      const held = holding.current
      if (!held) {
        const at = groundUnder(e)
        const square = at && cellAt(at.x, at.z, size)
        if (square !== null) onSquare(square)
        if (e.pointerType !== 'mouse') onAim(null)
        return
      }
      if (held.pointer !== e.pointerId) return
      const goes = held.moved ? targetOf(held) : null
      letGo()
      if (!held.moved) onPick(held.slot)
      else if (goes) onDrop(goes.slot, goes.at)
      else if (cellAt(held.finger.x, held.finger.z, size) !== null) onMiss()
    },
    onPointerOut: () => {
      if (!holding.current) onAim(null)
    },
  }

  const shown = useMemo(() => {
    const id = target && game.hand[target.slot]
    if (target && id) {
      const shape = shapeOf(id)
      const there = preview(game.cells, size, shape, target.at)
      return there && { covered: there.covered, lines: there.lines, paint: paintOf(shape) }
    }
    const chosen = picked === null ? null : game.hand[picked]
    return aimed && chosen ? { covered: aimed.covered, lines: aimed.lines, paint: paintOf(shapeOf(chosen)) } : null
  }, [target, game, size, aimed, picked])

  useEffect(() => {
    if (!party || calm || !last) return
    const colors = LOOKS[theme].paints
    paper.current?.throwBits(
      Array.from({ length: 150 }, (_, i) => ({
        delay: noise(i, 1) * 0.7, life: 2.6, gravity: 2, size: 0.8 + noise(i, 5) * 0.8, color: colors[i % colors.length],
        from: [(noise(i, 2) - 0.5) * size * 1.6, 6, (noise(i, 3) - 0.7) * size * 1.3] as const,
        speed: [(noise(i, 4) - 0.5) * 2, 0.5, (noise(i, 6) - 0.5) * 2] as const,
      })),
    )
    // Once per move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last])

  const reach = size * 0.95
  return (
    <>
      <CameraRig goal={goal} opening={opening} calm={calm} tilt={TILT} />
      <hemisphereLight args={[look.light, look.shade, 1.8]} />
      <directionalLight
        position={[-5, 14, 4]}
        intensity={1.9}
        color={look.light}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={reach}
        shadow-camera-bottom={-reach}
        shadow-bias={-0.0006}
        shadow-normalBias={0.04}
      />
      <Drift {...stuff.drift} colors={look.drift} reach={size} calm={calm} count={30} />
      <Blocks size={size} cells={game.cells} last={last} aimed={shown} over={over} look={look} stuff={stuff} material={material} bits={bits} calm={calm} />
      <Hand
        hand={game.hand} deals={game.deals} cells={game.cells} size={size} plan={plan} holding={holding}
        raised={[picked, focused]} look={look} stuff={stuff} material={material} calm={calm}
      />
      <Bits ref={bits} geometry={stuff.bit} material={plain} />
      <Bits ref={paper} geometry={confetti} material={plain} room={160} />
      <mesh rotation-x={-Math.PI / 2} {...pointers}>
        <planeGeometry args={[TOUCH_SIZE, TOUCH_SIZE]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </>
  )
}

/** The 3D picture. It shows the round and reports touches; the rules live in the engine. */
export default function Stage(props: StageProps) {
  return <GameCanvas calm={props.calm}>{(opening) => <Scene {...props} opening={opening} />}</GameCanvas>
}
