import { Color, Group, InstancedMesh, Matrix4, type BufferGeometry, BoxGeometry, MeshStandardMaterial } from 'three'
import type { Pack } from '../content/schema'
import { MAIN, openDoors, planTiles, type PlanTile } from '../content/sections'
import type { SceneKit } from './kit'

const WALL_HEIGHT = 0.62

export interface Stage {
  object: Group
  /** Sections that are not open yet look dim and unfurnished. */
  setZones(open: readonly string[]): void
  dispose(): void
}

/** The floor and walls. Two draw calls whatever the size of the map. */
export function buildStage(pack: Pack, kit: SceneKit): Stage {
  const everyDoor = openDoors(pack, pack.map.sections.map((s) => s.id))
  const isDoor = (t: PlanTile) => everyDoor.some((d) => d.x === t.x && d.y === t.y)
  const floors = planTiles(pack).map((t) => ({ ...t, isWall: t.char === '#' && !isDoor(t) }))
  const walls = floors.filter((t) => t.isWall)
  const geometry: BufferGeometry = new BoxGeometry(1, 1, 1)
  const floorPaint = new MeshStandardMaterial({ roughness: 0.95 })
  const wallPaint = new MeshStandardMaterial({ roughness: 0.9 })
  const floor = new InstancedMesh(geometry, floorPaint, floors.length)
  const wall = new InstancedMesh(geometry, wallPaint, walls.length * 2)
  floor.receiveShadow = true
  wall.castShadow = wall.receiveShadow = true

  const m = new Matrix4()
  floors.forEach(({ x, y }, i) => floor.setMatrixAt(i, m.makeTranslation(x + 0.5, -0.5, y + 0.5)))
  walls.forEach(({ x, y }, i) => {
    m.makeScale(1, WALL_HEIGHT, 1).setPosition(x + 0.5, WALL_HEIGHT / 2, y + 0.5)
    wall.setMatrixAt(i * 2, m)
    wall.setColorAt(i * 2, new Color(kit.wall))
    m.makeScale(1.04, 0.07, 1.04).setPosition(x + 0.5, WALL_HEIGHT + 0.035, y + 0.5)
    wall.setMatrixAt(i * 2 + 1, m)
    wall.setColorAt(i * 2 + 1, new Color(kit.wallTop))
  })

  let shown: string | null = null
  const object = new Group()
  object.add(floor, wall)
  return {
    object,
    setZones(open) {
      const key = open.join()
      if (key === shown) return
      shown = key
      floors.forEach(({ x, y, char, isWall, sections }, i) => {
        const extra = isWall ? [] : sections.filter((s) => s !== MAIN)
        const pair = extra.length > 0 ? kit.zoneFloor : char === ':' ? kit.floorAlt : kit.floor
        const color = new Color(pair[(x + y) % 2])
        if (!extra.every((s) => open.includes(s))) color.multiplyScalar(0.55)
        floor.setColorAt(i, color)
      })
      if (floor.instanceColor) floor.instanceColor.needsUpdate = true
    },
    dispose() {
      geometry.dispose()
      floorPaint.dispose()
      wallPaint.dispose()
      floor.dispose()
      wall.dispose()
    },
  }
}
