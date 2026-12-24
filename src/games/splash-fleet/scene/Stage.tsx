import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import { Mesh, PerspectiveCamera, Plane, Vector3, type Group } from 'three'
import type { World } from '../content/worlds'
import { bigSplashCells, canPlace, isFound, pieceAt } from '../engine/board'
import type { Match } from '../engine/match'
import { boxOf, type PieceId, type Placement } from '../engine/shapes'
import type { Flight, Landed } from '../ui/useMatch'
import { Balls, Bits, Drift, type Boom } from './Effects'
import { Friend } from './Friend'
import { arrange, cameraPosition, cellAt, cellCentre, corners, FOV, frame, RIM, type Camera, type Place } from './layout'
import { towards } from './motion'
import { Tiles } from './Tiles'

export interface StageProps {
  match: Match
  world: World
  flight: Flight | null
  landed: Landed | null
  flyMs: number
  /** The square the keyboard or the pointer is on. */
  aim: number | null
  big: boolean
  canThrow: boolean
  picked: PieceId | null
  refused: number
  calm: boolean
  onThrow(cell: number): void
  onAim(cell: number | null): void
  onMove(to: Placement): void
  onTurn(id: PieceId): void
}

/** The part of the screen between the bars, in pixels. */
interface Opening {
  left: number
  top: number
  width: number
  height: number
}

/** Glides to the view that fits everything in the opening. The picture itself carries on behind the bars. */
function CameraRig({ goal, opening, calm }: { goal: Camera; opening: Opening; calm: boolean }) {
  const now = useRef<Camera | null>(null)
  useFrame(({ camera, size }, dt) => {
    if (camera instanceof PerspectiveCamera) {
      camera.aspect = opening.width / opening.height
      camera.setViewOffset(opening.width, opening.height, -opening.left, -opening.top, size.width, size.height)
    }
    const at = now.current ?? goal
    now.current = {
      x: towards(at.x, goal.x, 4, dt, calm),
      z: towards(at.z, goal.z, 4, dt, calm),
      distance: towards(at.distance, goal.distance, 4, dt, calm),
    }
    camera.position.set(...cameraPosition(now.current))
    camera.lookAt(now.current.x, 0, now.current.z)
  })
  return null
}

/** Glides to its place, and swells a little while something is about to happen on it. */
function Standing({ place, busy, calm, children, ref }: { place: Place; busy: boolean; calm: boolean; children: ReactNode; ref: Ref<Group> }) {
  const inner = useRef<Group>(null)
  const first = useRef(true)
  useFrame((_, dt) => {
    const group = inner.current?.parent
    if (!group) return
    const still = calm || first.current
    first.current = false
    group.position.x = towards(group.position.x, place.x, 4.5, dt, still)
    group.position.z = towards(group.position.z, place.z, 4.5, dt, still)
    const scale = towards(group.scale.x, Math.max(0.001, place.scale * (busy && !calm ? 1.04 : 1)), 5, dt, still)
    group.scale.setScalar(scale)
    group.visible = scale > 0.01
  })
  return (
    <group ref={ref}>
      <group ref={inner}>{children}</group>
    </group>
  )
}

const GROUND = new Plane(new Vector3(0, 1, 0), 0)
/** Bigger than any board, so a finger may slide off the edge and back. */
const TOUCH_SIZE = 40

/** The square under a pointer, or null beside the board. */
function squareUnder(event: ThreeEvent<PointerEvent>, board: Group | null, size: number): number | null {
  const point = event.ray.intersectPlane(GROUND, new Vector3())
  if (!point || !board) return null
  board.worldToLocal(point)
  return cellAt(point.x, point.z, size)
}

const capture = (event: ThreeEvent<PointerEvent>) => (event.target as Element).setPointerCapture(event.pointerId)

interface Drag {
  piece: Placement
  /** The finger holding it; others are ignored. */
  pointer: number
  /** Which square of its box is held. */
  grab: { x: number; y: number }
  from: number
  moved: boolean
}

function Scene({ opening, ...props }: StageProps & { opening: Opening }) {
  const { match, world, flight, landed, flyMs, aim, big, canThrow, picked, refused, calm, onThrow, onAim, onMove, onTurn } = props
  const aspect = opening.width / opening.height
  const invalidate = useThree((s) => s.invalidate)
  const placing = match.status === 'placing'
  const over = match.status === 'won' || match.status === 'lost'
  const { me: mine, them: theirs } = match.boards
  const size = mine.size
  const places = useMemo(() => arrange(size, aspect, placing), [size, aspect, placing])
  const goal = useMemo(() => frame(corners(places, size, placing), aspect), [places, size, placing, aspect])

  const myBoard = useRef<Group>(null)
  const theirBoard = useRef<Group>(null)
  const [holding, setDrag] = useState<Drag | null>(null)
  // Pressing "Ready!" with another finger lets go.
  const drag = placing ? holding : null

  // Friends found while this screen is open pop up; the ones from before were already there.
  const [alreadyFound] = useState(() => new Set(theirs.pieces.filter((p) => isFound(theirs, p)).map((p) => p.id)))

  // Friends and tiles are shared by every match. Letting go of them here frees this picture's
  // copies on the graphics card; the next match uploads them again.
  const scene = useThree((s) => s.scene)
  useLayoutEffect(
    () => () =>
      scene.traverse((o) => {
        if (!(o instanceof Mesh)) return
        o.geometry.dispose()
        for (const m of [o.material].flat()) m.dispose()
      }),
    [scene],
  )

  // With reduced motion frames are only drawn when something changed.
  useEffect(() => invalidate())

  const spot = (side: 'me' | 'them', cell: number): [number, number, number] => {
    const place = side === 'me' ? places.mine : places.theirs
    const [x, z] = cellCentre(cell, size)
    return [place.x + x * place.scale, 0.1, place.z + z * place.scale]
  }

  const boom = useMemo((): Boom | null => {
    if (!landed || calm) return null
    const place = landed.by === 'me' ? places.theirs : places.mine
    return {
      id: landed.id,
      hits: landed.hits.map(({ cell, kind }) => {
        const [x, z] = cellCentre(cell, size)
        return { at: [place.x + x * place.scale, 0.2, place.z + z * place.scale] as const, kind, scale: Math.max(0.7, place.scale) }
      }),
    }
    // A landing happens once; turning the screen later must not repeat it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landed])

  const rippleOn = (by: 'me' | 'them') => (landed?.by === by ? { id: landed.id, cells: landed.hits.map((h) => h.cell) } : null)
  const ripples = useMemo(() => ({ theirs: rippleOn('me'), mine: rippleOn('them') }), [landed]) // eslint-disable-line react-hooks/exhaustive-deps

  const aimed = useMemo(() => {
    if (flight?.by === 'me') return flight.cells
    if (aim === null || !canThrow) return []
    return big ? bigSplashCells(aim, size) : theirs.marks[aim] === 'unknown' ? [aim] : []
  }, [flight, aim, canThrow, big, size, theirs])

  // ---- throwing ----
  const throwing = {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      capture(e)
      onAim(squareUnder(e, theirBoard.current, size))
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      const cell = squareUnder(e, theirBoard.current, size)
      if (cell !== aim) onAim(cell)
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => {
      const cell = squareUnder(e, theirBoard.current, size)
      if (cell !== null) onThrow(cell)
      if (e.pointerType !== 'mouse') onAim(null)
    },
    onPointerOut: () => onAim(null),
  }

  // ---- hiding your friends ----
  const hiding = {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      const cell = squareUnder(e, myBoard.current, size)
      const piece = cell === null ? undefined : pieceAt(mine, cell)
      if (drag || cell === null || !piece) return
      capture(e)
      setDrag({ piece, pointer: e.pointerId, grab: { x: (cell % size) - piece.x, y: Math.floor(cell / size) - piece.y }, from: cell, moved: false })
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      if (drag?.pointer !== e.pointerId) return
      const cell = squareUnder(e, myBoard.current, size)
      if (cell === null) return
      const { w, h } = boxOf(drag.piece.id, drag.piece.turn)
      const x = Math.min(size - w, Math.max(0, (cell % size) - drag.grab.x))
      const y = Math.min(size - h, Math.max(0, Math.floor(cell / size) - drag.grab.y))
      const moved = drag.moved || cell !== drag.from
      if (x !== drag.piece.x || y !== drag.piece.y || moved !== drag.moved) setDrag({ ...drag, piece: { ...drag.piece, x, y }, moved })
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => {
      if (drag?.pointer !== e.pointerId) return
      setDrag(null)
      if (drag.moved) onMove(drag.piece)
      else onTurn(drag.piece.id)
    },
    // What react-three-fiber sends when the system takes the finger away.
    onPointerOut: (e: ThreeEvent<PointerEvent>) => {
      if (drag?.pointer === e.pointerId) setDrag(null)
    },
  }

  const others = drag ? mine.pieces.filter((p) => p.id !== drag.piece.id) : []
  const flightEnds = flight && {
    from: spot(flight.by, Math.floor((size * size) / 2)),
    to: flight.cells.map((c) => spot(flight.by === 'me' ? 'them' : 'me', c)),
  }
  const reach = (size / 2 + RIM) * 1.6

  return (
    <>
      <CameraRig goal={goal} opening={opening} calm={calm} />
      <hemisphereLight args={[world.colors.light, world.colors.shade, 1.7]} />
      <directionalLight
        position={[-6, 14, 5]}
        intensity={2.1}
        color={world.colors.light}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-reach * 1.7}
        shadow-camera-right={reach * 1.7}
        shadow-camera-top={reach * 1.7}
        shadow-camera-bottom={-reach * 1.7}
        shadow-bias={-0.0006}
        shadow-normalBias={0.04}
      />
      <Drift world={world} reach={reach} calm={calm} />

      <Standing ref={myBoard} place={places.mine} busy={match.status === 'playing' && match.turn === 'them'} calm={calm}>
        <Tiles size={size} marks={mine.marks} world={world} mine ripple={ripples.mine} aimed={!placing && flight?.by === 'them' ? flight.cells : aim !== null && placing ? [aim] : NONE} calm={calm} />
        {mine.pieces.map((p) => {
          const held = drag?.piece.id === p.id
          const place = held ? drag.piece : p
          return (
            <Friend
              key={p.id}
              world={world.id}
              size={size}
              place={place}
              held={held}
              picked={picked === p.id}
              refused={refused}
              look={held && !canPlace(size, others, place) ? 'wrong' : isFound(mine, p) ? 'resting' : 'happy'}
              popIn={placing ? 0.1 : undefined}
              calm={calm}
            />
          )
        })}
      </Standing>

      <Standing ref={theirBoard} place={places.theirs} busy={false} calm={calm}>
        <Tiles size={size} marks={theirs.marks} world={world} mine={false} ripple={ripples.theirs} aimed={aimed} calm={calm} />
        {theirs.pieces
          .filter((p) => over || isFound(theirs, p))
          .map((p, i) => (
            <Friend
              key={p.id}
              world={world.id}
              size={size}
              place={p}
              popIn={alreadyFound.has(p.id) ? undefined : isFound(theirs, p) ? 0.25 : 0.5 + i * 0.2}
              calm={calm}
            />
          ))}
      </Standing>

      {flight && flightEnds && !calm && (
        <Balls id={flight.id} from={flightEnds.from} to={flightEnds.to} seconds={flyMs / 1000} color={world.colors.ball} />
      )}
      {!calm && <Bits boom={boom} party={match.status === 'won'} reach={reach} world={world} />}

      <mesh rotation-x={-Math.PI / 2} {...(placing ? hiding : canThrow ? throwing : {})}>
        <planeGeometry args={[TOUCH_SIZE, TOUCH_SIZE]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </>
  )
}

const NONE: readonly number[] = []

/** Follows the size and place of the space left between the bars. */
function useOpening(): [Ref<HTMLDivElement>, Opening | null] {
  const box = useRef<HTMLDivElement>(null)
  const [opening, setOpening] = useState<Opening | null>(null)
  useEffect(() => {
    const element = box.current
    if (!element) return
    const measure = () => {
      const { left, top, width, height } = element.getBoundingClientRect()
      if (width > 0 && height > 0) setOpening({ left, top, width, height })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [box, opening]
}

/** The 3D picture. It shows the match and reports touches; the rules live in the engine. */
export default function Stage(props: StageProps) {
  const [box, opening] = useOpening()
  return (
    <div ref={box} className="sf-opening">
      {opening && (
        <Canvas
          className="sf-canvas"
          aria-hidden="true"
          flat
          shadows="percentage"
          dpr={[1, 2]}
          frameloop={props.calm ? 'demand' : 'always'}
          camera={{ manual: true, fov: FOV, near: 1, far: 300, position: [0, 20, 10] }}
          gl={{ alpha: true, antialias: true }}
        >
          <Scene {...props} opening={opening} />
        </Canvas>
      )}
    </div>
  )
}
