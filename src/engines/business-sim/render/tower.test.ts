import { Mesh, type Object3D, type Scene } from 'three'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { layoutKey } from '../content/layouts'
import { loadPack } from '../content/validate'
import { tileCentre } from '../core/grid'
import type { Tile, World } from '../core/types'
import { createSim } from '../systems/sim'
import { towerPackInput } from '../systems/testTowerPack'
import type { SceneKit } from './kit'
import { createSceneView } from './view'

const frame = vi.hoisted(() => ({ scene: null as unknown }))
vi.mock('three', async (original) => ({
  ...(await original<typeof import('three')>()),
  WebGLRenderer: class {
    shadowMap = {}
    info = { render: { calls: 0, triangles: 0 } }
    setPixelRatio() {}
    setSize() {}
    dispose() {}
    render(scene: unknown) {
      Object.assign(frame, { scene })
    }
  },
}))

const look = { skin: '#fff', hair: '#000', top: '#fff', bottom: '#fff', hairStyle: 'short' }
const kit = {
  background: '#000000', floor: ['#ff0000', '#ff0000'], floorAlt: ['#ff0000', '#ff0000'], zoneFloor: ['#0000ff', '#0000ff'],
  wall: '#888888', wallTop: '#eeeeee', ground: '#00ff00', door: '#aa5500', props: {}, player: look, staff: [look], customers: [look], items: {},
} as unknown as SceneKit
const pack = loadPack(towerPackInput())
const start = createSim(pack, 1).snapshot()

const worldAt = (tile: Tile, counters: World['counters'] = {}): World => ({
  ...start,
  zones: ['upper', 'top'],
  counters,
  facilities: start.facilities.map((f) => ({ ...f, unlocked: true })),
  actors: [{ ...start.actors[0], pos: tileCentre(tile) }],
})

/** The furniture that shows, with where it stands across. */
function shown(): Record<string, number> {
  const found: Record<string, number> = {}
  ;(frame.scene as Scene).traverseVisible((o: Object3D) => {
    if (o.name.startsWith('facility:')) found[o.name.slice(9)] = o.position.x
  })
  return found
}

describe('decorating on another level', () => {
  let view: ReturnType<typeof createSceneView>
  const draw = (world: World) => view.draw(world, world, 1, 0.05, false)
  const home = { x: 5, y: 5 }
  beforeEach(() => {
    const canvas = document.createElement('canvas')
    Object.defineProperties(canvas, { clientWidth: { value: 390 }, clientHeight: { value: 844 } })
    view = createSceneView(canvas, pack, kit)
  })

  it('shows the level of the spot being decorated, and goes back afterwards', () => {
    draw(worldAt(home))
    expect(Object.keys(shown())).toContain('bay1')
    view.focus!('attic', { bottom: 0.5, right: 0 })
    draw(worldAt(home))
    expect(Object.keys(shown()).sort()).toEqual(['bay3', 'nook3'])
    view.focus!('loft', { bottom: 0.5, right: 0 })
    draw(worldAt(home))
    expect(Object.keys(shown()).sort()).toEqual(['bay2', 'nook2'])
    view.focus!(null, { bottom: 0, right: 0 })
    draw(worldAt(home))
    expect(Object.keys(shown())).toContain('bay1')
    expect(Object.keys(shown())).not.toContain('bay2')
  })

  it('moves furniture upstairs as the layout says', () => {
    draw(worldAt({ x: 17, y: 5 }))
    expect(shown().bay2).toBe(16.5)
    draw(worldAt({ x: 17, y: 5 }, { [layoutKey('loft')]: 1 }))
    expect(shown().bay2).toBe(18.5)
  })

  it('paints only what is on the level shown', () => {
    const walls = { 'style.attic.walls': 1, 'style.loft.floor': 2 }
    expect(() => draw(worldAt(home, walls))).not.toThrow()
    draw(worldAt({ x: 25, y: 5 }, walls))
    expect((frame.scene as Scene).getObjectByProperty('isInstancedMesh', true)).toBeInstanceOf(Mesh)
  })
})
