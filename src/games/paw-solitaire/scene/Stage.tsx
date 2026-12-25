import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { MeshBasicMaterial, MeshStandardMaterial, Plane, Vector3, type Group } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Bits, type BitsHandle } from '../../../platform/three/Bits'
import { frame } from '../../../platform/three/camera'
import { Drift } from '../../../platform/three/Drift'
import { CameraRig, GameCanvas, useReleaseGraphics, type Opening } from '../../../platform/three/GameCanvas'
import { noise } from '../../../platform/three/motion'
import { usePointerLost } from '../../../platform/three/usePointerLost'
import type { ThemeId } from '../../../platform/storage/schemas'
import type { DeckId } from '../content/decks'
import { LOOKS } from '../content/looks'
import type { Card } from '../engine/cards'
import { LEVELS } from '../engine/levels'
import { isDone, type Round } from '../engine/round'
import { HOME, isHome, lifted, STOCK, targets, WASTE, type Move, type Table } from '../engine/table'
import { Cards, type Holding } from './Cards'
import { arrange, CARD, cornersOf, goalOf, landing, placesOf, spotAt, TILT, type Nook, type Spot } from './layout'
import { DRIFTS, GLOW, GLOW_EDGE, paper, SLOT_SHAPES } from './models'
import { EXTRA, makeSheet } from './paint'

export interface StageProps {
  round: Round
  deck: DeckId
  theme: ThemeId
  hint: Move | null
  /** Where the keyboard is. */
  focus: Spot | null
  /** A card that has nowhere to go. A new object each time. */
  refused: Spot | null
  calm: boolean
  onTap(spot: Spot): void
  onDrop(move: Move): void
}

const TABLE = new Plane(new Vector3(0, 1, 0), -CARD.thick)
/** Bigger than any screen, so a finger never slides off it. */
const TOUCH_SIZE = 90
/** Less than this is a tap, not a drag. */
const TAP = 0.22
const plain = new MeshBasicMaterial({ toneMapped: false })

function pointUnder(event: ThreeEvent<PointerEvent>): Nook | null {
  const point = event.ray.intersectPlane(TABLE, new Vector3())
  return point && { x: point.x, z: point.z }
}

/** A light around the place where a card can go. */
/** It lies on the pile, so cards in the air pass above it. */
function Glow({ at, color, edge, strong, calm }: { at: Nook & { y?: number }; color: string; edge: string; strong: boolean; calm: boolean }) {
  const group = useRef<Group>(null)
  useFrame(({ clock }) => void group.current?.scale.setScalar(calm || !strong ? 1 : 1.02 + Math.sin(clock.elapsedTime * 8) * 0.025))
  return (
    <group ref={group} position={[at.x, (at.y ?? 0) + CARD.thick, at.z]}>
      <mesh geometry={GLOW} position-y={0.004} renderOrder={2}>
        <meshBasicMaterial color={color} transparent opacity={strong ? 1 : 0.6} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* A dark edge, so the light stands out from any table. */}
      {strong && <mesh geometry={GLOW_EDGE} renderOrder={1}><meshBasicMaterial color={edge} transparent depthWrite={false} toneMapped={false} /></mesh>}
    </group>
  )
}

function Scene({ opening, ...props }: StageProps & { opening: Opening }) {
  const { round, deck, theme, hint, focus, refused, calm, onTap, onDrop } = props
  const { table } = round
  const level = LEVELS[round.level]
  const aspect = opening.width / opening.height
  const invalidate = useThree((s) => s.invalidate)
  const clock = useThree((s) => s.clock)
  const look = LOOKS[theme]
  const plan = useMemo(() => arrange(aspect), [aspect])
  const goal = useMemo(() => frame(cornersOf(plan), aspect, TILT), [plan, aspect])
  const places = useMemo(() => placesOf(table, plan, level.turn), [table, plan, level])

  const sheet = useMemo(() => makeSheet(deck, look, invalidate), [deck, look, invalidate])
  const cardStuff = useMemo(() => new MeshStandardMaterial({ map: sheet.texture, roughness: 0.55 }), [sheet])
  const slotStuff = useMemo(() => new MeshBasicMaterial({ map: sheet.texture, transparent: true, toneMapped: false }), [sheet])
  const [mat, rim] = useMemo(
    () => [0, 0.34].map((by) => new RoundedBoxGeometry(plan.width + by, 0.3, plan.depth + by, 4, 0.14)),
    [plan],
  )
  useReleaseGraphics()
  // Before the first picture, or the cards would show blank for a moment.
  useLayoutEffect(() => {
    sheet.paint()
    return sheet.release
  }, [sheet])
  useEffect(() => () => [cardStuff, slotStuff].forEach((s) => s.dispose()), [cardStuff, slotStuff])
  useEffect(() => () => [mat, rim].forEach((g) => g.dispose()), [mat, rim])
  // With reduced motion frames are only drawn when something changed.
  useEffect(() => invalidate())

  const cardsAt = (spot: Spot | null): readonly Card[] => (spot && spot.count > 0 && lifted(table, spot.pile, spot.count)) || []

  // ---- no, that does not go ----
  const shaken = useRef<{ cards: readonly Card[]; at: number }>({ cards: [], at: -9 })
  useEffect(() => {
    if (!refused) return
    const column = table.columns[refused.pile]
    shaken.current = { cards: column ? column.cards.slice(-refused.count) : cardsAt(refused), at: clock.elapsedTime }
    // Once for every refusal, not for every table.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refused, clock])

  // ---- dragging ----
  // The finger moves many times a second, so it lives outside React; only a new target is drawn anew.
  const holding = useRef<Holding | null>(null)
  const pressed = useRef<{ pointer: number; spot: Spot } | null>(null)
  const [drag, setDragged] = useState<{ table: Table; pile: number; count: number; to: number | null } | null>(null)
  const dragged = drag?.table === table ? drag : null
  const [aimed, setAimed] = useState<Spot | null>(null)
  const letGo = () => {
    holding.current = null
    pressed.current = null
    setDragged(null)
    invalidate()
  }
  // Undo with another finger: what was held may not be there any more, so it is let go.
  useLayoutEffect(
    () => () => {
      holding.current = null
      pressed.current = null
    },
    [table],
  )
  usePointerLost((pointer) => {
    if (pressed.current?.pointer === pointer) letGo()
  })
  const landingOf = (held: Holding): Move | null =>
    landing({ x: held.finger.x + held.grab.x, z: held.finger.z + held.grab.z }, table, plan, places, held.pile, held.cards.length)

  const pointers = {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      const at = pointUnder(e)
      if (!at || pressed.current || isDone(round)) return
      const spot = spotAt(at, table, plan, places)
      // Only a finger on something counts, so a thumb that rests beside the cards is in nobody's way.
      if (!spot) return
      ;(e.target as Element).setPointerCapture(e.pointerId)
      pressed.current = { pointer: e.pointerId, spot }
      const cards = cardsAt(spot)
      if (cards.length === 0) return
      const first = places[cards[0]]
      holding.current = { pointer: e.pointerId, pile: spot.pile, cards, finger: at, from: at, grab: { x: first.x - at.x, z: first.z - at.z }, moved: false }
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      const at = pointUnder(e)
      const held = holding.current
      if (!at) return
      if (!pressed.current && e.pointerType === 'mouse') {
        const spot = spotAt(at, table, plan, places)
        if (spot?.pile !== aimed?.pile || spot?.count !== aimed?.count) setAimed(spot)
        return
      }
      if (held?.pointer !== e.pointerId) return
      held.moved ||= Math.hypot(at.x - held.from.x, at.z - held.from.z) > TAP
      held.finger = at
      if (held.moved) {
        const to = landingOf(held)?.[1] ?? null
        if (!dragged || dragged.to !== to) setDragged({ table, pile: held.pile, count: held.cards.length, to })
      }
      invalidate()
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => {
      const down = pressed.current
      if (down?.pointer !== e.pointerId) return
      const held = holding.current
      const move = held?.moved ? landingOf(held) : null
      const at = pointUnder(e)
      const same = at && spotAt(at, table, plan, places)
      letGo()
      if (move) onDrop(move)
      else if (!held?.moved && same?.pile === down.spot.pile) onTap(down.spot)
    },
    onPointerOut: () => setAimed(null),
  }

  // ---- lights ----
  const lights = useMemo(() => {
    const at = (pile: number) => goalOf(table, plan, places, pile)
    if (dragged) return targets(table, dragged.pile, dragged.count).map((pile) => ({ at: at(pile), strong: pile === dragged.to }))
    if (hint) {
      const goal = { at: at(hint[0] === STOCK ? STOCK : hint[1]), strong: true }
      // The card that goes hops; where nothing may move, it gets a light too.
      const [card] = calm && hint[0] !== STOCK ? (lifted(table, hint[0], hint[2]) ?? []) : []
      return card === undefined ? [goal] : [{ at: places[card], strong: true }, goal]
    }
    return []
  }, [dragged, hint, table, plan, places, calm])
  const focused = cardsAt(focus)
  // The card under the keyboard may just have left: then the light stays on its pile.
  const column = focus && table.columns[focus.pile]
  const under = focused[0] ?? (focus && column?.cards.at(-focus.count))
  const focusAt = focus && (focus.count > 0 && under !== undefined && under !== null ? places[under] : goalOf(table, plan, places, focus.pile))

  // ---- sparkles ----
  const bits = useRef<BitsHandle>(null)
  const homes = useRef(table.home)
  const won = isDone(round)
  useEffect(() => {
    const before = homes.current
    homes.current = table.home
    if (calm) return
    table.home.forEach((n, suit) => {
      if (n <= before[suit]) return
      const { x, z } = plan.piles[HOME + suit]
      bits.current?.throwBits(
        Array.from({ length: 14 }, (_, i) => ({
          delay: 0.22 + noise(i, n) * 0.08, life: 0.75, gravity: 5, size: 0.5 + noise(i, 5) * 0.6, color: look.party[i % look.party.length],
          from: [x, 0.5, z] as const, speed: [(noise(i, n + 1) - 0.5) * 5, 2 + noise(i, n + 2) * 2, (noise(i, n + 3) - 0.5) * 5] as const,
        })),
      )
    })
  }, [table.home, plan, look, calm])
  useEffect(() => {
    if (!won || calm) return
    bits.current?.throwBits(
      Array.from({ length: 150 }, (_, i) => ({
        delay: 0.4 + noise(i, 1) * 2.4, life: 2.2, gravity: 3.5, size: 0.8 + noise(i, 5), color: look.party[i % look.party.length],
        from: [plan.middle.x + (noise(i, 2) - 0.5) * plan.width, 1.5, plan.middle.z + (noise(i, 3) - 0.5) * plan.depth] as const,
        speed: [(noise(i, 4) - 0.5) * 3, 3 + noise(i, 6) * 3, (noise(i, 7) - 0.5) * 3] as const,
      })),
    )
  }, [won, calm, plan, look])

  // The light looks at 0,0, not at the middle of the table.
  const reach = Math.max(plan.width / 2, plan.middle.z + plan.depth / 2) + 0.3
  const again = table.waste.length > 0 && table.pass < level.passes
  return (
    <>
      <CameraRig goal={goal} opening={opening} calm={calm} tilt={TILT} />
      <hemisphereLight args={[look.light, look.shade, 1.7]} />
      <directionalLight
        position={[-4, 14, -3]} intensity={1.7} color={look.light}
        castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-reach} shadow-camera-right={reach} shadow-camera-top={reach} shadow-camera-bottom={-reach}
        shadow-bias={-0.0004} shadow-normalBias={0.01}
      />
      <Drift {...DRIFTS[theme]} colors={look.drift} reach={plan.width * 0.7} calm={calm} count={34} />
      <group position={[plan.middle.x, 0, plan.middle.z]}>
        <mesh geometry={mat} position-y={-0.15} receiveShadow><meshStandardMaterial color={look.mat} roughness={0.95} /></mesh>
        <mesh geometry={rim} position-y={-0.22}><meshStandardMaterial color={look.edge} roughness={0.7} /></mesh>
      </group>
      {plan.piles.map(({ x, z }, pile) => {
        const cell = isHome(pile) ? EXTRA.home + pile - HOME : pile === STOCK ? (again ? EXTRA.again : EXTRA.stop) : EXTRA.free
        return pile === WASTE ? null : <mesh key={pile} geometry={SLOT_SHAPES.get(cell)} material={slotStuff} position={[x, 0.004, z]} />
      })}
      <Cards
        places={places} holding={holding} refused={shaken} aimed={dragged ? [] : cardsAt(aimed)} hinted={hint && !dragged ? hintedCards(round, hint) : []}
        won={won} pack={plan.piles[STOCK]} edge={{ x: plan.width / 2, z: plan.middle.z + plan.depth / 2 - 0.4 }} material={cardStuff} calm={calm}
      />
      {lights.map(({ at, strong }, i) => <Glow key={i} at={at} color={look.mark} edge={look.dark} strong={strong} calm={calm} />)}
      {focusAt && !dragged && <Glow at={focusAt} color={look.mark} edge={look.dark} strong calm />}
      <Bits ref={bits} geometry={paper} material={plain} room={220} />
      <mesh rotation-x={-Math.PI / 2} position-y={CARD.thick} {...pointers}>
        <planeGeometry args={[TOUCH_SIZE, TOUCH_SIZE]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </>
  )
}

const hintedCards = ({ table }: Round, [from, , count]: Move): readonly Card[] => (from === STOCK ? table.stock.slice(-1) : lifted(table, from, count) ?? [])

/** The 3D picture. It shows the cards and reports touches; the rules live in the engine. */
export default function Stage(props: StageProps) {
  return <GameCanvas calm={props.calm}>{(opening) => <Scene {...props} opening={opening} />}</GameCanvas>
}
