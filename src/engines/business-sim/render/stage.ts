import {
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three'
import { levelOfSection } from '../content/levels'
import { plannedSections } from '../content/plans'
import type { Pack } from '../content/schema'
import { closedDoors, isSurface, MAIN, mapSize, openDoors, planTiles, type PlanTile } from '../content/sections'
import { sameTile } from '../core/grid'
import type { Tile } from '../core/types'
import type { Growth } from './growth'
import type { SceneKit } from './kit'
import { mostFaces, NO_SURFACES, type Surfaces, type WallFace } from './restyle'

const WALL_HEIGHT = 0.62
/** The ground lies a small step below the floor. */
const GROUND = -0.08
/** How deep a new section starts, so that nothing of it shows above the ground. */
const DEPTH = 1
/** Ground shown around the map, more than any screen can reach. */
const AROUND = 60
const DOOR_BOXES = 6
const FACE_BOXES = 3
const LANE_COLOR = '#8d8a96'

type Triple = [number, number, number]
/** `at` is the centre of the box. */
interface Box {
  at: Triple
  size: Triple
  color: Color
}

export interface Stage {
  object: Group
  /** Closed sections are plain ground; new ones rise out of it. Only one level is drawn. `laid` has the plans chosen. */
  draw(open: readonly string[], growth: Growth, chosen?: Surfaces, level?: number, laid?: Pack): void
  dispose(): void
}

const shade = (color: string, by: number): Color => new Color(color).multiplyScalar(by)

function palette(kit: SceneKit) {
  return {
    floor: kit.floor.map((c) => new Color(c)),
    floorAlt: kit.floorAlt.map((c) => new Color(c)),
    zoneFloor: kit.zoneFloor.map((c) => new Color(c)),
    ground: [new Color(kit.ground), shade(kit.ground, 0.94)],
    lane: [new Color(kit.lane ?? LANE_COLOR), shade(kit.lane ?? LANE_COLOR, 0.96)],
    wall: new Color(kit.wall),
    wallTop: new Color(kit.wallTop),
    door: new Color(kit.door),
    doorPanel: shade(kit.door, 0.72),
  }
}
type Palette = ReturnType<typeof palette>

const wallBoxes = (t: Tile, y: number, c: Palette): Box[] => [
  { at: [t.x + 0.5, y + WALL_HEIGHT / 2, t.y + 0.5], size: [1, WALL_HEIGHT, 1], color: c.wall },
  { at: [t.x + 0.5, y + WALL_HEIGHT + 0.035, t.y + 0.5], size: [1.04, 0.07, 1.04], color: c.wallTop },
]

/** The chosen colour on the inner side of a wall: a face, a stripe along it and a rim on top. */
function faceBoxes({ tile, side, colors }: WallFace, y: number): Box[] {
  const main = new Color(colors[0])
  const trim = colors[1] ? new Color(colors[1]) : main.clone().multiplyScalar(0.8)
  /** `into` is how far from the edge of the floor tile, inward being positive. */
  const along = (into: number, height: number, tall: number, deep: number, color: Color): Box => ({
    at: [tile.x + 0.5 + side.x * (0.5 - into), y + height, tile.y + 0.5 + side.y * (0.5 - into)],
    size: side.x === 0 ? [1, tall, deep] : [deep, tall, 1],
    color,
  })
  return [
    along(0.02, WALL_HEIGHT / 2, WALL_HEIGHT, 0.05, main),
    along(0.05, WALL_HEIGHT * 0.62, 0.09, 0.03, trim),
    along(-0.08, WALL_HEIGHT + 0.09, 0.05, 0.2, main),
  ]
}

/** A shut door leaf, thinner than the wall it stands in. `mate` is the other half of a double door. */
function doorBoxes(t: Tile, y: number, along: 'x' | 'y', mate: Tile | undefined, c: Palette): Box[] {
  const box = (side: number, height: number, across: number, size: Triple, color: Color): Box => {
    const [dx, dz] = along === 'x' ? [side, across] : [across, side]
    const [w, h, d] = size
    return { at: [t.x + 0.5 + dx, y + height, t.y + 0.5 + dz], size: along === 'x' ? [w, h, d] : [d, h, w], color }
  }
  const toMate = mate ? Math.sign(mate[along] - t[along]) : 0
  // The handle sits beside the gap between two leaves, or near one end of a single leaf.
  const handle = toMate * 0.36 || 0.34
  const posts = [-1, 1].filter((end) => end !== toMate)
  return [
    ...posts.map((end) => box(end * 0.45, WALL_HEIGHT / 2 + 0.02, 0, [0.12, WALL_HEIGHT + 0.04, 0.66], c.wallTop)),
    box(0, 0.3, 0, [0.96, 0.6, 0.5], c.door),
    box(-0.23, 0.61, 0, [0.34, 0.03, 0.3], c.doorPanel),
    box(0.23, 0.61, 0, [0.34, 0.03, 0.3], c.doorPanel),
    box(handle, 0.36, 0, [0.09, 0.09, 0.64], c.wallTop),
  ]
}

function instanced(geometry: BoxGeometry, paint: MeshStandardMaterial, capacity: number): InstancedMesh {
  const mesh = new InstancedMesh(geometry, paint, capacity)
  mesh.receiveShadow = true
  // Its boxes move, and some of it is always in view.
  mesh.frustumCulled = false
  return mesh
}

function write(mesh: InstancedMesh, boxes: readonly Box[]): void {
  const m = new Matrix4()
  const still = new Quaternion()
  boxes.forEach(({ at, size, color }, i) => {
    mesh.setMatrixAt(i, m.compose(new Vector3(...at), still, new Vector3(...size)))
    mesh.setColorAt(i, color)
  })
  mesh.count = boxes.length
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
}

/** Works out every box of the building as it looks now. */
/** What the building is asked to look like. */
interface Look {
  open: readonly string[]
  growth: Growth
  chosen: Surfaces
  level: number
}

function layOut(pack: Pack, { open, growth, chosen, level }: Look, c: Palette): { floors: Box[]; walls: Box[] } {
  const tiles = planTiles(pack).filter((t) => levelOfSection(pack, t.sections[0]) === level)
  const passages = openDoors(pack, open)
  const shut = closedDoors(pack, open)
  const has = (list: readonly Tile[], t: Tile) => list.some((d) => sameTile(d, t))
  const isFloor = (x: number, y: number) => tiles.some((t) => t.x === x && t.y === y && isSurface(t.char, 'floor'))
  const floors: Box[] = []
  const walls: Box[] = []
  for (const t of tiles) {
    const owners = t.sections.filter((s) => s === MAIN || open.includes(s))
    const rise = Math.max(0, ...owners.map((s) => growth.rise(s, t)))
    const tint = (t.x + t.y) % 2
    if (rise === 0) {
      floors.push({ at: [t.x + 0.5, GROUND - 0.49, t.y + 0.5], size: [1, 1, 1], color: c.ground[tint] })
      continue
    }
    const y = (rise - 1) * DEPTH
    const isWall = t.char === '#' && !has(passages, t)
    const picked = chosen.floors.get(`${t.x},${t.y}`)
    const color = picked ? new Color(picked[tint] ?? picked[0]) : floorPaint(t, isWall, c)[tint]
    floors.push({ at: [t.x + 0.5, y - 0.5, t.y + 0.5], size: [1, 1, 1], color })
    if (!isWall) continue
    if (!has(shut, t)) walls.push(...wallBoxes(t, y, c))
    else {
      const along = isFloor(t.x - 1, t.y) || isFloor(t.x + 1, t.y) ? 'y' : 'x'
      const mate = shut.find((d) => Math.abs(d.x - t.x) + Math.abs(d.y - t.y) === 1)
      walls.push(...doorBoxes(t, y, along, mate, c))
    }
  }
  // Inner faces go in with the walls, so they cost no draw call of their own.
  for (const face of chosen.walls) {
    const t = tiles.find((x) => x.x === face.tile.x && x.y === face.tile.y)
    if (!t) continue
    const rise = Math.max(0, ...t.sections.filter((s) => s === MAIN || open.includes(s)).map((s) => growth.rise(s, t)))
    if (rise > 0) walls.push(...faceBoxes(face, (rise - 1) * DEPTH))
  }
  return { floors, walls }
}

function floorPaint(t: PlanTile, isWall: boolean, c: Palette): Color[] {
  if (isSurface(t.char, 'lane')) return c.lane
  if (!isWall && t.sections.some((s) => s !== MAIN)) return c.zoneFloor
  return t.char === ':' ? c.floorAlt : c.floor
}

/** The ground around a building that can grow. One that cannot keeps the plain background. */
function buildGround(pack: Pack, kit: SceneKit): Mesh<PlaneGeometry, MeshStandardMaterial> | null {
  if (pack.map.sections.length === 0) return null
  const { width, height } = mapSize(pack)
  const ground = new Mesh(
    new PlaneGeometry(width + AROUND, height + AROUND).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({ color: kit.ground, roughness: 1 }),
  )
  ground.position.set(width / 2, GROUND, height / 2)
  ground.receiveShadow = true
  return ground
}

/** How many more tiles than the pack as written another plan of a section may need. */
function spare(pack: Pack, counted: (char: string) => boolean): number {
  const count = (rows: readonly string[]) => [...rows.join('')].filter((c) => c !== ' ' && counted(c)).length
  return plannedSections(pack).reduce((n, s) => n + Math.max(...s.plans.map((p) => count(p.rows ?? s.rows))) - count(s.rows), 0)
}

/** The floor, walls, doors and ground. Three draw calls, whatever the size of the map. */
export function buildStage(pack: Pack, kit: SceneKit): Stage {
  const tiles = planTiles(pack)
  const colors = palette(kit)
  const geometry = new BoxGeometry(1, 1, 1)
  const paint = new MeshStandardMaterial({ roughness: 0.92 })
  const floor = instanced(geometry, paint, tiles.length + spare(pack, () => true))
  const wall = instanced(geometry, paint, (tiles.filter((t) => t.char === '#').length + spare(pack, (c) => c === '#')) * DOOR_BOXES + mostFaces(pack) * FACE_BOXES)
  wall.castShadow = true
  const ground = buildGround(pack, kit)
  const object = new Group()
  object.add(floor, wall)
  if (ground) object.add(ground)

  let shown: string | null = null
  let map = pack.map
  return {
    object,
    draw(open, growth, chosen = NO_SURFACES, level = 0, laid = pack) {
      const key = `${level}|${open.map((s) => `${s}:${growth.progress(s)}`).join()}|${chosen.key}`
      if (key === shown && laid.map === map) return
      shown = key
      map = laid.map
      const { floors, walls } = layOut(laid, { open, growth, chosen, level }, colors)
      write(floor, floors)
      write(wall, walls)
    },
    dispose() {
      geometry.dispose()
      paint.dispose()
      floor.dispose()
      wall.dispose()
      ground?.geometry.dispose()
      ground?.material.dispose()
    },
  }
}
