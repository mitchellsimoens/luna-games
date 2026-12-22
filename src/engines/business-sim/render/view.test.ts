import { InstancedMesh, Matrix4, Vector3, type Camera, type Scene } from 'three'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadPack } from '../content/validate'
import type { World } from '../core/types'
import { createSim } from '../systems/sim'
import { threeSectionInput } from '../systems/testPack'
import type { SceneKit } from './kit'
import { createSceneView } from './view'

/** What the last frame was asked to show. The rest of three.js is real. */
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
const pack = loadPack(threeSectionInput())
const start = createSim(pack, 1).snapshot()
const withOpen = (zones: string[], steerX = 0): World => ({
  ...start, zones, actors: start.actors.map((a) => ({ ...a, steer: { x: steerX, y: 0 } })),
})

/** How high the lowest floor tile of the annex has come: 0 when finished. */
function annexTop(): number {
  const tops: number[] = []
  ;(frame.scene as Scene).traverse((o) => {
    if (!(o instanceof InstancedMesh) || o.castShadow) return
    for (let i = 0; i < o.count; i++) {
      const m = new Matrix4()
      o.getMatrixAt(i, m)
      const p = new Vector3().setFromMatrixPosition(m)
      if (p.x > 10 && p.x < 12 && p.z > 3 && p.z < 10) tops.push(p.y + 0.5)
    }
  })
  return Math.min(...tops)
}
const eyeX = () => (frame.camera as Camera).position.x

describe('the scene view', () => {
  let view: ReturnType<typeof createSceneView>
  const draw = (world: World, seconds: number, covered = false) => view.draw(world, world, 1, seconds, covered)
  beforeEach(() => {
    const canvas = document.createElement('canvas')
    Object.defineProperties(canvas, { clientWidth: { value: 390 }, clientHeight: { value: 844 } })
    view = createSceneView(canvas, pack, kit)
  })

  it('raises a bought section once the panel is out of the way', () => {
    draw(withOpen([]), 0.05)
    draw(withOpen(['annex']), 5, true)
    expect(annexTop()).toBeLessThan(0)
    draw(withOpen(['annex']), 0.5)
    expect(annexTop()).toBeLessThan(0)
    draw(withOpen(['annex']), 0.5)
    expect(annexTop()).toBe(0)
  })

  it('shows another game as it is after a reset, with nothing rising', () => {
    draw(withOpen([]), 0.05)
    view.reset()
    draw(withOpen(['annex']), 0)
    expect(annexTop()).toBe(0)
    view.reset()
    draw(withOpen([]), 0)
    expect(annexTop()).toBeCloseTo(-0.08, 1)
    draw(withOpen(['annex']), 0.2)
    expect(annexTop()).toBeLessThan(0)
  })

  it('visits a rising section, and stays with the player for good once they steer', () => {
    draw(withOpen([]), 0.05)
    const home = eyeX()
    draw(withOpen(['annex']), 0.4)
    const away = eyeX()
    expect(away).toBeGreaterThan(home + 1)
    draw(withOpen(['annex'], -1000), 0.2)
    const back = eyeX()
    expect(back).toBeLessThan(away)
    draw(withOpen(['annex']), 0.2)
    expect(eyeX()).toBeLessThan(back)
  })
})
