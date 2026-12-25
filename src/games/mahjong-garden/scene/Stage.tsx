import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { MeshBasicMaterial, MeshStandardMaterial, Plane, Vector3, type Group } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Bits, type BitsHandle } from '../../../platform/three/Bits'
import { frame } from '../../../platform/three/camera'
import { Drift } from '../../../platform/three/Drift'
import { CameraRig, GameCanvas, useReleaseGraphics, type Opening } from '../../../platform/three/GameCanvas'
import { noise } from '../../../platform/three/motion'
import { makeSheet, PICTURES } from '../../../platform/three/sheet'
import { usePointerLost } from '../../../platform/three/usePointerLost'
import type { ThemeId } from '../../../platform/storage/schemas'
import { SHOWS_FREE } from '../content/levels'
import { LOOKS } from '../content/looks'
import { TILE_SETS, type SetId } from '../content/tiles'
import { isDone, isShuffle, type Move, type Round } from '../engine/round'
import { Blooms, Butterfly } from './Garden'
import { bedOf, cornersOf, spotOf, tileAt, TILT, TOP, type Nook, type Spot3 } from './layout'
import { BODIES, FACES, GLOW, GLOW_EDGE, petal, STUFF } from './models'
import { MEET, Tiles } from './Tiles'

export interface StageProps {
  round: Round
  set: SetId
  theme: ThemeId
  chosen: number | null
  hint: Move | null
  /** Where the keyboard is. */
  focus: number | null
  aim: number | null
  /** Tiles that cannot be taken. A new list each time. */
  refused: readonly number[]
  calm: boolean
  onAim(tile: number | null): void
  onTap(tile: number): void
}

/** Bigger than any screen, so a finger never slides off it. */
const TOUCH_SIZE = 90
const plain = new MeshBasicMaterial({ toneMapped: false })
const flat = new Plane()
const UP = new Vector3(0, 1, 0)

/** Where the line of sight through a finger crosses a height. */
const sightOf = (event: ThreeEvent<PointerEvent>) => (height: number): Nook | null => {
  const point = event.ray.intersectPlane(flat.set(UP, -height), new Vector3())
  return point && { x: point.x, z: point.z }
}

function Glow({ at, color, edge, lift, calm }: { at: Spot3; color: string; edge: string; lift: number; calm: boolean }) {
  const group = useRef<Group>(null)
  useFrame(({ clock }) => void group.current?.scale.setScalar(calm ? 1 : 1.03 + Math.sin(clock.elapsedTime * 7) * 0.03))
  return (
    <group ref={group} position={[at.x, at.y + TOP + lift + 0.012, at.z]}>
      <mesh geometry={GLOW_EDGE} renderOrder={5}><meshBasicMaterial color={edge} transparent depthTest={false} depthWrite={false} toneMapped={false} /></mesh>
      <mesh geometry={GLOW} renderOrder={6}><meshBasicMaterial color={color} transparent depthTest={false} depthWrite={false} toneMapped={false} /></mesh>
    </group>
  )
}

function Scene({ opening, ...props }: StageProps & { opening: Opening }) {
  const { round, set, theme, chosen, hint, focus, aim, refused, calm, onAim, onTap } = props
  const { board, there, level, moves, wish, chain } = round
  const invalidate = useThree((s) => s.invalidate)
  const clock = useThree((s) => s.clock)
  const aspect = opening.width / opening.height
  const goal = useMemo(() => frame(cornersOf(board), aspect, TILT), [board, aspect])
  const { width, depth } = useMemo(() => bedOf(board), [board])
  const look = LOOKS[theme]
  const stuff = STUFF[theme]

  const sheet = useMemo(() => {
    const { pictures } = TILE_SETS[set]
    return makeSheet(FACES, (pen, cell) => {
      pen.font = `116px ${PICTURES}`
      pen.fillText(pictures[cell].emoji, FACES.width / 2, FACES.height / 2 + 6)
    }, invalidate)
  }, [set, invalidate])
  const faceStuff = useMemo(() => new MeshStandardMaterial({ map: sheet.texture, transparent: true, alphaTest: 0.02, roughness: 0.6 }), [sheet])
  const painted = useMemo(() => new MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }), [])
  const [bed, rim] = useMemo(() => [0, 0.36].map((by) => new RoundedBoxGeometry(width + by, 0.3, depth + by, 4, 0.14)), [width, depth])
  useReleaseGraphics()
  // Before the first picture, or the tiles would show blank for a moment.
  useLayoutEffect(() => {
    sheet.paint()
    return sheet.release
  }, [sheet])
  useEffect(() => () => faceStuff.dispose(), [faceStuff])
  useEffect(() => () => painted.dispose(), [painted])
  useEffect(() => () => [bed, rim].forEach((g) => g.dispose()), [bed, rim])
  // With reduced motion frames are only drawn when something changed.
  useEffect(() => invalidate())

  const shaken = useRef<{ tiles: readonly number[]; at: number }>({ tiles: [], at: -9 })
  useEffect(() => {
    shaken.current = { tiles: refused, at: refused.length > 0 ? clock.elapsedTime : -9 }
  }, [refused, clock])

  // ---- taps ----
  const pressed = useRef<{ pointer: number; tile: number } | null>(null)
  usePointerLost((pointer) => {
    if (pressed.current?.pointer !== pointer) return
    pressed.current = null
    onAim(null)
  })
  const under = (e: ThreeEvent<PointerEvent>) => tileAt(sightOf(e), board, there)
  const pointers = {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      // The newest finger counts: a thumb may rest on a tile while the other hand plays.
      const tile = under(e)
      // Only a finger on a tile counts, so a thumb that rests beside them is in nobody's way.
      if (tile === null) return
      ;(e.target as Element).setPointerCapture(e.pointerId)
      pressed.current = { pointer: e.pointerId, tile }
      if (tile !== aim) onAim(tile)
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      if (e.pointerType !== 'mouse' || pressed.current) return
      const tile = under(e)
      if (tile !== aim) onAim(tile)
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => {
      const down = pressed.current
      if (down?.pointer !== e.pointerId) return
      pressed.current = null
      if (e.pointerType !== 'mouse') onAim(null)
      // The tile may be gone by now, or the finger may have changed its mind.
      if (under(e) === down.tile) onTap(down.tile)
    },
  }

  // ---- sparkles ----
  const bits = useRef<BitsHandle>(null)
  const done = isDone(round)
  const count = useRef(moves.length)
  useEffect(() => {
    const more = moves.length > count.current
    count.current = moves.length
    const last = moves.at(-1)
    if (!more || !last || isShuffle(last) || calm) return
    const [a, b] = last.map((tile) => spotOf(board.places[tile]))
    const wished = chain > 0
    bits.current?.throwBits(
      Array.from({ length: wished ? 34 : 16 }, (_, i) => ({
        delay: MEET + noise(i, 1) * 0.08, life: 0.9, gravity: 5, size: 0.5 + noise(i, 5) * 0.7, color: look.party[i % look.party.length],
        from: [(a.x + b.x) / 2, Math.max(a.y, b.y) + 1.7, (a.z + b.z) / 2] as const,
        speed: [(noise(i, a.x + 7) - 0.5) * (wished ? 7 : 5), 1.5 + noise(i, 2) * 2, (noise(i, b.z + 8) - 0.5) * (wished ? 7 : 5)] as const,
      })),
    )
  }, [moves, board, chain, look, calm])
  useEffect(() => {
    if (!done || calm) return
    bits.current?.throwBits(
      Array.from({ length: 180 }, (_, i) => ({
        delay: 0.7 + noise(i, 1) * 1.8, life: 2.8, gravity: 1.2, size: 0.8 + noise(i, 5), color: look.party[i % look.party.length],
        from: [(noise(i, 2) - 0.5) * width * 1.3, 3.5, (noise(i, 3) - 0.6) * depth] as const, speed: [(noise(i, 4) - 0.5) * 2, 0.4, noise(i, 7)] as const,
      })),
    )
  }, [done, calm, look, width, depth])

  const raised = useMemo(() => (chosen === null ? (hint ?? []) : [chosen, ...(hint ?? [])]), [chosen, hint])
  const seat = useMemo(() => (wish === null ? null : spotOf(board.places[wish])), [wish, board])
  const away = useMemo(() => ({ x: 0, y: 0.5, z: -depth / 2 + 0.1 }), [depth])
  const reach = Math.max(width, depth) / 2 + 0.6
  const lit = [...new Set([...raised, ...(focus === null || !there[focus] ? [] : [focus])])]
  return (
    <>
      <CameraRig goal={goal} opening={opening} calm={calm} tilt={TILT} />
      <hemisphereLight args={[look.light, look.shade, 1.75]} />
      <directionalLight
        position={[-6, 14, -2]} intensity={1.75} color={look.light} castShadow shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-reach} shadow-camera-right={reach} shadow-camera-top={reach} shadow-camera-bottom={-reach} shadow-bias={-0.0004} shadow-normalBias={0.02}
      />
      <Drift {...stuff.drift} colors={look.drift} reach={width * 0.8} calm={calm} count={32} />
      <mesh geometry={bed} position-y={-0.15} receiveShadow><meshStandardMaterial color={look.bed} roughness={0.95} /></mesh>
      <mesh geometry={rim} position-y={-0.22}><meshStandardMaterial color={look.edge} roughness={0.7} /></mesh>
      <Blooms key={board.name} round={round} done={done} stuff={stuff} painted={painted} calm={calm} />
      <Tiles
        round={round} raised={raised} hinted={hint ?? []} aim={aim} refused={shaken} dims={SHOWS_FREE[level]}
        body={BODIES[set]} bodyStuff={painted} faceStuff={faceStuff} calm={calm}
      />
      {lit.map((tile) => (
        <Glow key={tile} at={spotOf(board.places[tile])} color={look.mark} edge={look.dark} lift={raised.includes(tile) ? 0.3 : 0} calm={calm || !raised.includes(tile)} />
      ))}
      <Butterfly at={seat} away={away} stuff={stuff} painted={painted} calm={calm} />
      <Bits ref={bits} geometry={petal} material={plain} room={260} />
      <mesh rotation-x={-Math.PI / 2} {...pointers}>
        <planeGeometry args={[TOUCH_SIZE, TOUCH_SIZE]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </>
  )
}

/** The 3D picture. It shows the tiles and reports touches; the rules live in the engine. */
export default function Stage(props: StageProps) {
  return <GameCanvas calm={props.calm}>{(opening) => <Scene {...props} opening={opening} />}</GameCanvas>
}
