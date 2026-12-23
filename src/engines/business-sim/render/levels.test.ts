import { InstancedMesh, Matrix4, Mesh, Sprite, Vector3, type Camera, type Object3D, type Scene } from 'three'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadPack } from '../content/validate'
import { tileCentre } from '../core/grid'
import type { Actor, Tile, World } from '../core/types'
import { levelPackInput } from '../systems/levelPack'
import { RIDE_TICKS } from '../core/rides'
import { createSim } from '../systems/sim'
import type { SceneKit } from './kit'
import { createSceneView } from './view'

const frame = vi.hoisted(() => ({ scene: null as unknown, camera: null as unknown }))
vi.mock('three', async (original) => ({
  ...(await original<typeof import('three')>()),
  WebGLRenderer: class {
    shadowMap = {}
    info = { render: { calls: 0, triangles: 0 } }
    setPixelRatio() {}
    setSize() {}
    dispose() {}
    render(scene: unknown, camera: unknown) {
      Object.assign(frame, { scene, camera })
    }
  },
}))

const look = { skin: '#fff', hair: '#000', top: '#fff', bottom: '#fff', hairStyle: 'short' }
const kit = {
  background: '#000000', floor: ['#ff0000', '#ff0000'], floorAlt: ['#ff0000', '#ff0000'], zoneFloor: ['#0000ff', '#0000ff'],
  wall: '#888888', wallTop: '#eeeeee', ground: '#00ff00', door: '#aa5500', props: {}, player: look, staff: [look], customers: [look], items: {},
} as unknown as SceneKit
const pack = loadPack(levelPackInput())
const start = createSim(pack, 1).snapshot()

const person = (id: string, kind: Actor['kind'], tile: Tile): Actor => ({
  ...start.actors[0], id, kind, role: kind === 'worker' ? 'helper' : null, pos: tileCentre(tile),
})
const worldAt = (player: Tile, counters: World['counters'] = {}, others: Actor[] = []): World => ({
  ...start, zones: ['upper', 'top'], counters, actors: [person('player', 'player', player), ...others],
})

/** Where everything drawn stands, apart from the ground all round. */
function drawn(): number[] {
  const xs: number[] = []
  ;(frame.scene as Scene).traverseVisible((o: Object3D) => {
    if (o instanceof InstancedMesh) {
      for (let i = 0; i < o.count; i++) {
        const m = new Matrix4()
        o.getMatrixAt(i, m)
        xs.push(new Vector3().setFromMatrixPosition(m).x)
      }
    } else if ((o instanceof Sprite || o instanceof Mesh) && o.geometry.type !== 'PlaneGeometry') {
      xs.push(o.getWorldPosition(new Vector3()).x)
    }
  })
  return xs
}
const eyeX = () => (frame.camera as Camera).position.x
/** The person standing on the middle level. */
const upstairsFigures = () => drawn().filter((x) => x === 17.5).length

describe('drawing one level at a time', () => {
  let view: ReturnType<typeof createSceneView>
  const draw = (world: World, before = world) => view.draw(before, world, 0.5, 0.05, false)
  beforeEach(() => {
    const canvas = document.createElement('canvas')
    Object.defineProperties(canvas, { clientWidth: { value: 390 }, clientHeight: { value: 844 } })
    view = createSceneView(canvas, pack, kit)
  })

  it('draws nothing of the other levels', () => {
    const worker = person('a1', 'worker', { x: 17, y: 3 })
    draw(worldAt({ x: 5, y: 5 }, {}, [worker]))
    expect(Math.max(...drawn())).toBeLessThan(11)
    draw(worldAt({ x: 17, y: 5 }, {}, [worker]))
    expect(Math.min(...drawn())).toBeGreaterThan(13)
    expect(Math.max(...drawn())).toBeLessThan(21)
    expect(upstairsFigures()).toBeGreaterThan(0)
  })

  it('jumps the camera to the new level instead of gliding across', () => {
    const below = worldAt({ x: 8, y: 4 })
    draw(below)
    const home = eyeX()
    const above = worldAt({ x: 23, y: 4 })
    draw(above, below)
    expect(eyeX() - home).toBeGreaterThan(14)
    const settled = eyeX()
    draw(above)
    expect(eyeX()).toBeCloseTo(settled, 5)
  })

  it('loses sight of a rider shortly after they reach the stop', () => {
    const rider = person('a1', 'worker', { x: 8, y: 4 })
    const xs = (left: number) => {
      draw(worldAt({ x: 5, y: 5 }, { 'lift.a1': left }, [{ ...rider, step: { x: 15, y: 4 } }]))
      return drawn().length
    }
    const waiting = xs(RIDE_TICKS)
    expect(xs(5)).toBeLessThan(waiting)
  })

  it('puts the lift at every stop, from the kit when it has one', () => {
    const made: number[] = []
    const lift = () => {
      made.push(1)
      return { object: new Mesh() }
    }
    createSceneView(document.createElement('canvas'), pack, { ...kit, props: { lift } })
    expect(made).toHaveLength(3)
  })
})
