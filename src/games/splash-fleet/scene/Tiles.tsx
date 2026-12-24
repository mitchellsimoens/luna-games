import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Color, ExtrudeGeometry, MeshStandardMaterial, Object3D, TorusGeometry, type InstancedMesh } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { starShape } from '../../../platform/three/build'
import { cellCentre } from '../../../platform/three/camera'
import { clamp01, pop, smooth } from '../../../platform/three/motion'
import type { World } from '../content/worlds'
import type { Mark } from '../engine/board'
import { RIM } from './layout'

const TILE_HEIGHT = 0.34
const FLIP_SECONDS = 0.5
/** A found friend's squares turn over one after another, and the empty ones around it after that. */
const STAGGER = 0.06

const tileGeometry = new RoundedBoxGeometry(0.93, TILE_HEIGHT, 0.93, 3, 0.09)
const tileMaterial = new MeshStandardMaterial({ roughness: 0.45 })
const ringGeometry = new TorusGeometry(0.25, 0.05, 8, 24).rotateX(Math.PI / 2)
const ringMaterial = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 })
const starGeometry = new ExtrudeGeometry(starShape(5, 0.3, 0.14), {
  depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2,
})
const starMaterial = new MeshStandardMaterial({ color: '#ffe14d', emissive: '#ffb300', emissiveIntensity: 0.35, roughness: 0.4 })

export interface Ripple {
  cells: readonly number[]
  /** Changes with every landing. */
  id: number
}

interface TilesProps {
  size: number
  marks: readonly Mark[]
  world: World
  mine: boolean
  ripple: Ripple | null
  aimed: readonly number[]
  calm: boolean
}

/** The squares of a board and what is known about them: rings for nobody, stars for somebody. */
export function Tiles({ size, marks, world, mine, ripple, aimed, calm }: TilesProps) {
  const count = size * size
  const tiles = useRef<InstancedMesh>(null)
  const rings = useRef<InstancedMesh>(null)
  const stars = useRef<InstancedMesh>(null)
  const clock = useThree((s) => s.clock)
  const invalidate = useThree((s) => s.invalidate)
  const dummy = useMemo(() => new Object3D(), [])
  const mix = useMemo(() => new Color(), [])
  const centres = useMemo(() => Array.from({ length: count }, (_, c) => cellCentre(c, size)), [count, size])

  const paint = useMemo(() => {
    const { theirs, mine: own, known, hit, found } = world.colors
    const [light, dark] = (mine ? own : theirs).map((c) => new Color(c))
    const flat = { splash: new Color(known), clear: new Color(known), hit: new Color(hit), found: new Color(found) }
    return (mark: Mark, cell: number): Color =>
      mark !== 'unknown' ? flat[mark] : ((cell % size) + Math.floor(cell / size)) % 2 === 0 ? light : dark
  }, [world, mine, size])

  // When and from what each square last changed. Squares known at the start do not flip.
  const flips = useRef<{ from: Mark; at: number }[]>([])
  const before = useRef(marks)
  useEffect(() => {
    let order = 0
    marks.forEach((mark, cell) => {
      const from = before.current[cell]
      if (mark === from) return
      const later = mark === 'clear' ? 0.35 : 0
      flips.current[cell] = { from, at: clock.elapsedTime + later + order++ * STAGGER }
    })
    before.current = marks
    invalidate()
  }, [marks, clock, invalidate])

  const wave = useRef({ x: 0, z: 0, at: -100 })
  useEffect(() => {
    if (!ripple) return
    const [x, z] = cellCentre(ripple.cells[0], size)
    wave.current = { x, z, at: clock.elapsedTime }
  }, [ripple, size, clock])

  const lift = useRef<number[]>([])

  useFrame((_, delta) => {
    if (!tiles.current || !rings.current || !stars.current) return
    const now = clock.elapsedTime
    const since = now - wave.current.at
    for (let cell = 0; cell < count; cell++) {
      const [x, z] = centres[cell]
      const mark = marks[cell]
      const flip = flips.current[cell]
      const t = flip && !calm ? clamp01((now - flip.at) / FLIP_SECONDS) : 1
      const shown = flip && t < 0.5 ? flip.from : mark

      let y = 0
      if (!calm) {
        y += Math.sin(now * 1.3 + x * 0.55 + z * 0.8) * 0.035
        if (since < 1.6) {
          const far = Math.sqrt((x - wave.current.x) ** 2 + (z - wave.current.z) ** 2)
          const behind = since * 7 - far
          if (behind > 0) y += Math.sin(behind * 2.4) * 0.2 * Math.exp(-behind * 0.55 - far * 0.18)
        }
      }
      const goal = aimed.includes(cell) ? 0.16 : 0
      const up = lift.current[cell] ?? 0
      lift.current[cell] = calm ? goal : up + (goal - up) * Math.min(1, delta * 16)
      y += lift.current[cell]

      dummy.position.set(x, y - TILE_HEIGHT / 2 + Math.sin(t * Math.PI) * 0.45, z)
      dummy.rotation.set(smooth(t) * Math.PI, 0, 0)
      dummy.scale.setScalar(1)
      dummy.updateMatrix()
      tiles.current.setMatrixAt(cell, dummy.matrix)
      mix.copy(paint(shown, cell))
      if (lift.current[cell] > 0.01) mix.lerp(WHITE, lift.current[cell] * 2)
      tiles.current.setColorAt(cell, mix)

      const appear = flip && !calm ? pop((now - flip.at - FLIP_SECONDS * 0.6) / 0.4) : 1
      const ring = mark === 'splash' ? 1 : mark === 'clear' ? 0.36 : 0
      dummy.position.set(x, y + 0.03, z)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.setScalar(ring * Math.max(0, appear))
      dummy.updateMatrix()
      rings.current.setMatrixAt(cell, dummy.matrix)

      const bounce = calm ? 0 : Math.abs(Math.sin(now * 2.6 + cell)) * 0.14
      dummy.position.set(x, y + (mine ? 1 : 0.42) + bounce, z)
      dummy.rotation.set(-0.7, calm ? 0 : Math.sin(now * 1.8 + cell) * 0.6, 0)
      dummy.scale.setScalar(mark === 'hit' ? Math.max(0, appear) * 1.15 : 0)
      dummy.updateMatrix()
      stars.current.setMatrixAt(cell, dummy.matrix)
    }
    for (const mesh of [tiles.current, rings.current, stars.current]) mesh.instanceMatrix.needsUpdate = true
    if (tiles.current.instanceColor) tiles.current.instanceColor.needsUpdate = true
  })

  const tray = useMemo(() => new RoundedBoxGeometry(size + RIM * 2, 0.5, size + RIM * 2, 4, 0.24), [size])
  useEffect(() => () => tray.dispose(), [tray])

  return (
    <>
      <mesh geometry={tray} position={[0, -0.42, 0]} receiveShadow>
        <meshStandardMaterial color={mine ? world.colors.myTray : world.colors.tray} roughness={0.7} />
      </mesh>
      <instancedMesh ref={tiles} args={[tileGeometry, tileMaterial, count]} frustumCulled={false} receiveShadow />
      <instancedMesh ref={rings} args={[ringGeometry, ringMaterial, count]} frustumCulled={false} />
      <instancedMesh ref={stars} args={[starGeometry, starMaterial, count]} frustumCulled={false} castShadow />
    </>
  )
}

const WHITE = new Color('#ffffff')
