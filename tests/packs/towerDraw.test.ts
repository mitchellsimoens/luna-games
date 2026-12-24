import { Mesh, Sprite, type Object3D, type Scene } from 'three'
import { describe, expect, it, vi } from 'vitest'
import { createSceneView } from '../../src/engines/business-sim/render/view'
import { createSim, nextCommands, TICKS_PER_SECOND, TILE } from '../../src/engines/business-sim/headless'
import { wealthy } from './run'
import { harborHouseInput, towerPlan } from '../../src/games/harbor-house/pack/pack'
import { sceneKit } from '../../src/games/harbor-house/scene/kit'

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

/** What the renderer is asked to draw: each visible thing once, and once more if it casts a shadow. */
function calls(): number {
  let n = 0
  ;(frame.scene as Scene).traverseVisible((o: Object3D) => {
    if (o instanceof Mesh) n += o.castShadow ? 2 : 1
    if (o instanceof Sprite) n += 1
  })
  return n
}

describe('a busy fifth floor', () => {
  it('draws in under 200 calls', () => {
    const rich = wealthy(harborHouseInput)
    const pack = { ...rich, currency: { ...rich.currency, initial: 900_000 } }
    const sim = createSim(pack, 1)
    for (let i = 0; i < towerPlan.length + 120 * TICKS_PER_SECOND; i++) {
      for (const c of nextCommands(sim.snapshot(), pack, { shoppingList: towerPlan, works: true, paceTicks: 40 })) sim.enqueue(c)
      sim.step()
    }
    const world = sim.snapshot()
    const stop = pack.map.lifts[0].stops.find((s) => s.level === 4)!.tile
    const there = { x: (stop.x + 0.5) * TILE, y: (stop.y + 0.5) * TILE }
    const upstairs = { ...world, actors: world.actors.map((a) => (a.kind === 'player' ? { ...a, pos: there, step: null, dest: null } : a)) }
    const canvas = document.createElement('canvas')
    Object.defineProperties(canvas, { clientWidth: { value: 390 }, clientHeight: { value: 844 } })
    const view = createSceneView(canvas, pack, sceneKit)
    view.draw(upstairs, upstairs, 1, 0.05, false)
    expect(calls()).toBeGreaterThan(20)
    expect(calls()).toBeLessThan(200)
  }, 60_000)
})
