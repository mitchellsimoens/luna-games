import { Color, InstancedMesh, Matrix4, type EventDispatcher, type Mesh, Scene, Sprite, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { loadPack } from '../content/validate'
import { createSim } from '../systems/sim'
import { lanePackInput, testPackInput, threeSectionInput } from '../systems/testPack'
import { clampTo, MIN_WIDTH, viewBounds } from './camera'
import { FacilityLayer } from './facilities'
import { Growth } from './growth'
import { IconSet } from './icons'
import type { SceneKit } from './kit'
import { SignLayer, signsFor } from './signs'
import { buildStage } from './stage'

const kit = {
  background: '#000000', floor: ['#ff0000', '#ff0000'], floorAlt: ['#ff0000', '#ff0000'], zoneFloor: ['#0000ff', '#0000ff'],
  wall: '#888888', wallTop: '#eeeeee', ground: '#00ff00', door: '#aa5500', props: {},
} as unknown as SceneKit
const input = threeSectionInput()
input.map.sections![0].decor = [{ prop: 'box', at: { x: 2, y: 7 } }]
const pack = loadPack(input)

/** Every box of an instanced mesh: where it is, how big, and its colour. */
function boxes(mesh: InstancedMesh) {
  return Array.from({ length: mesh.count }, (_, i) => {
    const m = new Matrix4()
    const color = new Color()
    mesh.getMatrixAt(i, m)
    mesh.getColorAt(i, color)
    const p = new Vector3().setFromMatrixPosition(m)
    return { x: Math.floor(p.x), y: Math.floor(p.z), top: p.y + new Vector3().setFromMatrixScale(m).y / 2, color: color.getHexString() }
  })
}
function stageWith(...steps: Array<[open: string[], seconds: number]>) {
  const growth = new Growth(pack, true)
  const stage = buildStage(pack, kit)
  for (const [open, seconds] of steps) {
    growth.update(open, seconds)
    stage.draw(open, growth)
  }
  const [floor, solid] = stage.object.children.filter((o) => o instanceof InstancedMesh)
  const on = (mesh: InstancedMesh, x: number, y: number) => boxes(mesh).filter((b) => b.x === x && b.y === y)
  return { stage, floor: (x: number, y: number) => on(floor, x, y), solid: (x: number, y: number) => on(solid, x, y) }
}
const GRASS = /^00[0-9a-f]{2}00$/

describe('the floor and walls', () => {
  it('leaves a closed section as plain ground, with a wall and a door between', () => {
    const s = stageWith([[], 0])
    expect(s.floor(11, 6)[0].color).toMatch(GRASS)
    expect(s.floor(12, 6)[0].color).toMatch(GRASS)
    expect(s.solid(12, 6)).toEqual([])
    expect(s.solid(9, 3).length).toBeGreaterThan(0)
    const door = s.solid(9, 4).map((b) => b.color)
    expect(door).toContain('aa5500')
    expect(door).not.toContain('888888')
  })

  it('clears the doorway and shares one wall once both sides are open', () => {
    const s = stageWith([['annex'], 0])
    expect(s.solid(9, 4)).toEqual([])
    expect(s.solid(9, 3)).toHaveLength(2)
    expect(s.floor(11, 6)[0]).toMatchObject({ color: '0000ff', top: 0 })
    // The annex now has a door of its own that leads on.
    expect(s.solid(9, 8).map((b) => b.color)).toContain('aa5500')
  })

  it('raises only the new section, from below the ground to its place', () => {
    const half = stageWith([[], 0], [['annex'], 0.3])
    expect(half.floor(11, 9)[0].top).toBeLessThan(0)
    expect(half.floor(3, 3)[0].top).toBe(0)
    const wall = (s: typeof half) => Math.max(...s.solid(12, 6).map((b) => b.top))
    const done = stageWith([[], 0], [['annex'], 0.3], [['annex'], 0.7])
    expect(wall(half)).toBeLessThan(wall(done))
    expect(done.floor(11, 9)[0].top).toBe(0)
  })

  it('stays two instanced meshes and one piece of ground, with ground only where there is something to build', () => {
    expect(stageWith([['annex', 'yard'], 0]).stage.object.children).toHaveLength(3)
    const input = testPackInput()
    input.map.sections = []
    input.map.doors = []
    input.upgrades = input.upgrades!.slice(0, 2)
    input.facilities = input.facilities.filter((f) => f.id !== 'bay2')
    expect(buildStage(loadPack(input), kit).object.children).toHaveLength(2)
  })
})

describe('a lane', () => {
  const pack = loadPack(lanePackInput())
  const colorAt = (kit: SceneKit, open: string[]) => {
    const growth = new Growth(pack, false)
    const stage = buildStage(pack, kit)
    growth.update(open, 0)
    stage.draw(open, growth)
    const [floor] = stage.object.children.filter((o) => o instanceof InstancedMesh)
    return boxes(floor).find((b) => b.x === 4 && b.y === 11)!.color
  }
  it('is drawn as road once its section is open, in the colour of the game or a plain grey', () => {
    expect(colorAt({ ...kit, lane: '#ff00ff' }, [])).toMatch(GRASS)
    expect(colorAt({ ...kit, lane: '#ff00ff' }, ['side'])).toMatch(/^f.00f./)
    expect(colorAt(kit, ['side'])).not.toMatch(/^0000ff$|^00..00$/)
  })
})

describe('taking the stage away', () => {
  it('frees every shape, paint and instance buffer it made', () => {
    const { stage } = stageWith([[], 0])
    const freed: unknown[] = []
    const made = new Set<EventDispatcher<{ dispose: object }>>()
    for (const o of stage.object.children as Mesh[]) {
      made.add(o.geometry as never)
      made.add(o.material as never)
      if (o instanceof InstancedMesh) made.add(o as never)
    }
    made.forEach((x) => x.addEventListener('dispose', () => freed.push(x)))
    stage.dispose()
    expect(new Set(freed)).toEqual(made)
    expect(made.size).toBe(6)
  })
})

describe('furniture', () => {
  it('hides decor and facilities on a wall shared with the open building until their section opens', () => {
    const shared = threeSectionInput()
    shared.map.sections![0].decor = [{ prop: 'box', at: { x: 0, y: 1 } }]
    const bay = shared.facilities.find((f) => f.id === 'bay2')!
    bay.at = { x: 9, y: 5 }
    bay.work = { x: 10, y: 5 }
    const onWall = loadPack(shared)
    const scene = new Scene()
    const growth = new Growth(onWall, true)
    const layer = new FacilityLayer(scene, onWall, kit, new IconSet())
    const world = createSim(onWall, 1).snapshot()
    const seen = () => scene.children[0].children.filter((o) => o.visible && o.position.x === 9.5).length
    growth.update([], 0)
    layer.draw(world, 0, growth)
    layer.point(null)
    expect(seen()).toBe(0)
    growth.update(['annex'], 5)
    layer.draw(world, 0, growth)
    expect(seen()).toBe(2) // the decor, and the lock of the facility
  })

  it('shows nothing at all in a closed section, not even locks', () => {
    const scene = new Scene()
    const growth = new Growth(pack, true)
    const layer = new FacilityLayer(scene, pack, kit, new IconSet())
    const inAnnex = () => {
      const seen: string[] = []
      scene.children[0].children.forEach((o) => {
        if (o.visible && o.position.x > 10) seen.push(o instanceof Sprite ? 'sign' : 'thing')
      })
      return seen
    }
    const world = createSim(pack, 1).snapshot()
    growth.update([], 0)
    layer.draw(world, 0, growth)
    layer.point(null)
    expect(inAnnex()).toEqual([])
    growth.update(['annex'], 1)
    layer.draw(world, 0, growth)
    expect(inAnnex().sort()).toEqual(['sign', 'thing'])
  })
})

describe('signs for sections', () => {
  it('stand just past the door, with the price of the upgrade that opens them', () => {
    expect(signsFor(pack, [])).toEqual([
      expect.objectContaining({ id: 'annex', label: 'Annex', icon: 'A', price: 'c 40' }),
      expect.objectContaining({ id: 'yard', label: 'Yard', icon: 'Y', price: 'c 40' }),
    ])
    const [annex, yard] = signsFor(pack, [])
    expect(annex.left).toBeGreaterThan(9.7)
    expect(yard.top).toBeGreaterThanOrEqual(8)
  })

  it('appear once a neighbour is open, and go when the section opens', () => {
    const chain = threeSectionInput()
    chain.map.doors!.splice(1, 1)
    chain.upgrades!.find((u) => u.id === 'yard')!.requires = { upgrades: ['annex'], counters: { 'visits.happy': 50 } }
    const chained = loadPack(chain)
    const ids = (open: string[]) => signsFor(chained, open).map((s) => s.id)
    expect(ids([])).toEqual(['annex'])
    expect(ids(['annex'])).toEqual(['yard'])
    expect(ids(['annex', 'yard'])).toEqual([])
  })

  it('can be read whole from the door on a narrow phone', () => {
    const half = MIN_WIDTH / 2
    const [annex, yard] = signsFor(pack, [])
    // The nearest a player gets: the middle of the tile before the door.
    expect(annex.right).toBeLessThanOrEqual(8.5 + half - 0.25)
    expect(annex.left).toBeGreaterThanOrEqual(8.5 - half)
    for (const x of [5.5, 6.5]) {
      expect(yard.left).toBeGreaterThanOrEqual(x - half + 0.25)
      expect(yard.right).toBeLessThanOrEqual(x + half - 0.25)
    }
    expect(yard.bottom - 6.5).toBeLessThan(5)
  })

  it('are drawn and taken away again', () => {
    const scene = new Scene()
    const layer = new SignLayer(scene, pack, new IconSet())
    layer.draw([])
    expect(scene.children[0].children).toHaveLength(2)
    layer.draw(['annex'])
    expect(scene.children[0].children).toHaveLength(1)
    layer.dispose()
    expect(scene.children).toEqual([])
  })
})

describe('where the camera may go', () => {
  it('covers what is open plus the signs, and grows with the building', () => {
    const closed = viewBounds(pack, [])
    expect(closed).toMatchObject({ left: 0, top: 0 })
    expect(closed.right).toBeGreaterThan(10)
    const open = viewBounds(pack, ['annex', 'yard'])
    expect(open).toEqual({ left: 0, right: 13, top: 0, bottom: 11 })
  })

  it('follows the player inside the bounds, and centres what fits', () => {
    expect(clampTo(1, 0, 20, 4, 1)).toBe(3)
    expect(clampTo(10, 0, 20, 4, 1)).toBe(10)
    expect(clampTo(19, 0, 20, 4, 1)).toBe(17)
    expect(clampTo(1, 2, 8, 4, 1)).toBe(5)
  })
})
