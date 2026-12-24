import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { Color, MeshStandardMaterial, Object3D, type InstancedMesh } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Bit, BitsHandle } from '../../../platform/three/Bits'
import { cellCentre } from '../../../platform/three/camera'
import { clamp01, noise, pop, smooth, towards } from '../../../platform/three/motion'
import { paintColor, type Farewell, type Look } from '../content/looks'
import { cellsIn, type Cells, type Lines } from '../engine/game'
import type { LastMove } from '../ui/useRound'
import { RIM } from './layout'
import { BLOCK_HEIGHT, type Stuff } from './stuff'

const LAND_SECONDS = 0.16
/** A cleared line goes one block after another, from the block that filled it. */
const STAGGER = 0.045
const LEAVE_SECONDS: Readonly<Record<Farewell, number>> = { tumble: 0.95, pop: 0.32, shatter: 0.26 }
const wellGeometry = new RoundedBoxGeometry(0.93, 0.12, 0.93, 2, 0.05)
const wellMaterial = new MeshStandardMaterial({ roughness: 0.85 })
const ghostMaterial = new MeshStandardMaterial({ transparent: true, opacity: 0.6, roughness: 0.4 })
const WHITE = new Color('#ffffff')
const ASH = new Color('#8d8794')

export interface Aimed {
  covered: readonly number[]
  lines: Lines
  paint: number
}

interface BlocksProps {
  size: number
  cells: Cells
  last: LastMove | null
  aimed: Aimed | null
  over: boolean
  look: Look
  stuff: Stuff
  material: MeshStandardMaterial
  bits: RefObject<BitsHandle | null>
  calm: boolean
}

interface Leaving {
  cell: number
  color: Color
  at: number
  turn: number
}

const middle = (cells: readonly number[], size: number): [number, number] => {
  const all = cells.map((c) => cellCentre(c, size))
  return [all.reduce((s, p) => s + p[0], 0) / all.length, all.reduce((s, p) => s + p[1], 0) / all.length]
}

function burst(farewell: Farewell, look: Look, own: string, [x, z]: readonly [number, number], delay: number, seed: number): Bit[] {
  const n = farewell === 'tumble' ? 3 : 7
  return Array.from({ length: n }, (_, i): Bit => {
    const angle = (i / n) * Math.PI * 2 + noise(i, seed)
    const out = 1 + noise(i, seed + 1) * 2
    return {
      delay, life: 0.6 + noise(i, seed + 2) * 0.4, gravity: 11, size: 0.8 + noise(i, seed + 3) * 0.7,
      from: [x, 0.4, z], speed: [Math.cos(angle) * out, 3 + noise(i, seed + 4) * 2.5, Math.sin(angle) * out],
      color: farewell === 'shatter' || i % 2 === 0 ? own : look.bits[i % look.bits.length],
    }
  })
}

/** The board: its empty squares, the blocks lying on it, and the ones that are just leaving. */
export function Blocks({ size, cells, last, aimed, over, look, stuff, material, bits, calm }: BlocksProps) {
  const count = size * size
  const wells = useRef<InstancedMesh>(null)
  const blocks = useRef<InstancedMesh>(null)
  const goers = useRef<InstancedMesh>(null)
  const ghosts = useRef<InstancedMesh>(null)
  const clock = useThree((s) => s.clock)
  const dummy = useMemo(() => new Object3D(), [])
  const mix = useMemo(() => new Color(), [])
  const centres = useMemo(() => Array.from({ length: count }, (_, c) => cellCentre(c, size)), [count, size])
  const paints = useMemo(() => look.paints.map((_, i) => new Color(paintColor(look, i + 1))), [look])
  const wellColor = useMemo(() => new Color(look.well), [look])

  const landed = useRef<number[]>([])
  const wave = useRef({ x: 0, z: 0, at: -100, size: 0 })
  const leaving = useRef<Leaving[]>([])
  const overAt = useRef(-1)
  const began = useRef(-1)

  // Once per move: the block lands, the ground shakes a little, and full lines go.
  useEffect(() => {
    if (!last || calm) return
    const now = clock.elapsedTime
    const [x, z] = middle(last.placed, size)
    const lines = last.cleared.rows.length + last.cleared.columns.length
    wave.current = { x, z, at: now + LAND_SECONDS * 0.7, size: 0.1 + Math.min(3, lines) * 0.09 }
    for (const c of last.placed) landed.current[c] = now
    leaving.current = last.swept.map(({ cell, paint }, i) => {
      const [cx, cz] = cellCentre(cell, size)
      const at = now + LAND_SECONDS + 0.08 + Math.sqrt((cx - x) ** 2 + (cz - z) ** 2) * STAGGER
      const own = paintColor(look, paint)
      const wait = at - now + (look.farewell === 'tumble' ? 0.1 : LEAVE_SECONDS[look.farewell] * 0.8)
      bits.current?.throwBits(burst(look.farewell, look, own, [cx, cz], wait, last.id + i))
      return { cell, color: new Color(own), at, turn: noise(cell, last.id) - 0.5 }
    })
    // Only a new move matters; a changed look must not repeat it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last])

  const glowing = useMemo(() => new Set(aimed ? cellsIn(aimed.lines, size) : []), [aimed, size])
  const lift = useRef<number[]>([])

  useFrame((_, dt) => {
    if (!wells.current || !blocks.current || !goers.current || !ghosts.current) return
    const now = clock.elapsedTime
    if (began.current < 0) began.current = now
    if (over && overAt.current < 0) overAt.current = now + 0.35

    const since = now - wave.current.at
    const shake = (x: number, z: number): number => {
      if (calm || since < 0 || since > 1.2) return 0
      const far = Math.sqrt((x - wave.current.x) ** 2 + (z - wave.current.z) ** 2)
      const behind = since * 9 - far
      return behind > 0 ? Math.sin(behind * 2.6) * wave.current.size * Math.exp(-behind * 0.7 - far * 0.15) : 0
    }

    for (let cell = 0; cell < count; cell++) {
      const [x, z] = centres[cell]
      const paint = cells[cell]
      const jolt = shake(x, z)
      // The board fills square by square when the round opens.
      const opening = calm ? 1 : pop((now - began.current - 0.15 - ((cell % size) + Math.floor(cell / size)) * 0.035) / 0.35)

      dummy.rotation.set(0, 0, 0)
      dummy.position.set(x, jolt * 0.5 - 0.06, z)
      dummy.scale.setScalar(1)
      dummy.updateMatrix()
      wells.current.setMatrixAt(cell, dummy.matrix)
      mix.copy(wellColor)
      if (glowing.has(cell)) mix.lerp(WHITE, 0.3)
      wells.current.setColorAt(cell, mix)

      const goal = glowing.has(cell) ? 0.16 : 0
      lift.current[cell] = towards(lift.current[cell] ?? 0, goal, 16, dt, calm)
      const t = calm ? 1 : clamp01((now - (landed.current[cell] ?? -10)) / LAND_SECONDS)
      const squash = calm ? 0 : Math.max(0, 1 - Math.abs((now - (landed.current[cell] ?? -10) - LAND_SECONDS - 0.05) / 0.1)) * 0.3
      dummy.position.set(x, BLOCK_HEIGHT / 2 + (1 - t * t) * 0.7 + jolt + lift.current[cell], z)
      dummy.scale.set(1 + squash * 0.25, 1 - squash, 1 + squash * 0.25).multiplyScalar(paint ? Math.max(0, opening) : 0)
      dummy.rotation.set(0, glowing.has(cell) && !calm ? Math.sin(now * 14 + cell) * 0.06 : 0, 0)
      dummy.updateMatrix()
      blocks.current.setMatrixAt(cell, dummy.matrix)
      if (paint) {
        mix.copy(paints[(paint - 1) % paints.length])
        if (lift.current[cell] > 0.01) mix.lerp(WHITE, lift.current[cell] * 2.4)
        if (over) mix.lerp(ASH, calm ? 0.75 : 0.75 * smooth(clamp01((now - overAt.current - Math.floor(cell / size) * 0.09) / 0.35)))
        blocks.current.setColorAt(cell, mix)
      }
    }

    const seconds = LEAVE_SECONDS[look.farewell]
    goers.current.visible = leaving.current.some((g) => now < g.at + seconds)
    for (let i = 0; i < count; i++) {
      const gone = leaving.current[i]
      const t = gone ? (now - gone.at) / seconds : 2
      dummy.rotation.set(0, 0, 0)
      if (!gone || t >= 1) dummy.scale.setScalar(0)
      else {
        const [x, z] = centres[gone.cell]
        const u = Math.max(0, t)
        dummy.position.set(x, BLOCK_HEIGHT / 2, z)
        dummy.scale.setScalar(1)
        if (look.farewell === 'tumble') {
          dummy.position.set(x + gone.turn * 5 * u, BLOCK_HEIGHT / 2 + 6 * u - 11 * u * u, z + 2.5 * u * u)
          dummy.rotation.set(u * 7 * (gone.turn + 1), gone.turn * 5 * u, u * 5)
          dummy.scale.setScalar(1 - smooth(clamp01((u - 0.55) / 0.45)))
        } else if (look.farewell === 'pop') {
          dummy.position.setY(BLOCK_HEIGHT / 2 + u * 0.5)
          dummy.scale.setScalar(u < 0.75 ? 1 + smooth(u / 0.75) * 0.32 : 1.32 * (1 - (u - 0.75) / 0.25))
        } else {
          dummy.position.setY(BLOCK_HEIGHT / 2 + Math.sin(u * 50 + gone.cell) * 0.05 * u + u * 0.3)
          dummy.rotation.set(0, Math.sin(u * 40 + gone.cell) * 0.12, 0)
          dummy.scale.setScalar(u < 0.8 ? 1 + u * 0.1 : 0)
        }
        mix.copy(gone.color).lerp(WHITE, look.farewell === 'tumble' ? 0 : u * 0.6)
        goers.current.setColorAt(i, mix)
      }
      dummy.updateMatrix()
      goers.current.setMatrixAt(i, dummy.matrix)
    }

    const pulse = calm ? 0.94 : 0.92 + Math.sin(now * 7) * 0.05
    for (let i = 0; i < GHOSTS; i++) {
      const cell = aimed?.covered[i]
      dummy.rotation.set(0, 0, 0)
      if (cell === undefined || !aimed) dummy.scale.setScalar(0)
      else {
        const [x, z] = centres[cell]
        dummy.position.set(x, 0.12, z)
        dummy.scale.set(pulse, 0.4, pulse)
        mix.copy(paints[(aimed.paint - 1) % paints.length]).lerp(WHITE, 0.25)
        ghosts.current.setColorAt(i, mix)
      }
      dummy.updateMatrix()
      ghosts.current.setMatrixAt(i, dummy.matrix)
    }

    for (const mesh of [wells.current, blocks.current, goers.current, ghosts.current]) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  })

  const tray = useMemo(() => new RoundedBoxGeometry(size + RIM * 2, 0.5, size + RIM * 2, 4, 0.22), [size])
  useEffect(() => () => tray.dispose(), [tray])

  return (
    <>
      <mesh geometry={tray} position={[0, -0.31, 0]} receiveShadow>
        <meshStandardMaterial color={look.tray} roughness={0.6} />
      </mesh>
      <instancedMesh ref={wells} args={[wellGeometry, wellMaterial, count]} frustumCulled={false} receiveShadow />
      <instancedMesh ref={blocks} args={[stuff.block, material, count]} frustumCulled={false} castShadow receiveShadow />
      <instancedMesh ref={goers} args={[stuff.block, material, count]} frustumCulled={false} castShadow />
      <instancedMesh ref={ghosts} args={[stuff.block, ghostMaterial, GHOSTS]} frustumCulled={false} />
    </>
  )
}

/** The squares of the biggest block. */
const GHOSTS = 9
