import { Mesh, Scene, type MeshStandardMaterial, type Object3D } from 'three'
import { afterEach, describe, expect, it } from 'vitest'
import { loadPack } from '../content/validate'
import type { World } from '../core/types'
import { createSim } from '../systems/sim'
import { gardenPackInput, KERB_PLACE, KERB_STEP } from '../systems/testOutdoorPack'
import { ActorLayer } from './actors'
import { IconSet } from './icons'
import type { Look, SceneKit } from './kit'
import { laneRoute, ParkedLayer } from './parked'
import { placeSigns } from './signsOfPlace'
import { disposeShapes } from './shapes'

const pack = loadPack(gardenPackInput())
const look: Look = { skin: '#ffccaa', hair: '#000000', top: '#ff0000', bottom: '#0000ff', hairStyle: 'bun' }
const kit = { player: look, staff: [look], customers: [look], items: {} } as unknown as SceneKit
afterEach(disposeShapes)

const empty = createSim(pack, 1).snapshot()
const world = (counters: World['counters'] = {}): World => ({ ...empty, zones: ['side'], counters })
const standing = world({ 'car.window.0': 1 })
const setUp = (animated = true) => {
  const scene = new Scene()
  const layer = new ParkedLayer(scene, pack, kit, animated)
  const cars = (): Object3D[] => scene.children.filter((c) => c.name.startsWith('car.') && c.visible)
  return { scene, layer, cars }
}
const opacity = (car: Object3D): number => {
  let found = 1
  car.traverse((o) => {
    const paint = o instanceof Mesh ? (o.material as MeshStandardMaterial) : null
    if (paint?.colorWrite) found = paint.opacity
  })
  return found
}

describe('a car left standing', () => {
  it('stands at its place, facing the way the lane goes', () => {
    const { layer, cars } = setUp()
    layer.draw(standing, 0.1)
    const [car] = cars()
    expect(car.position.x).toBe(KERB_PLACE.x + 0.5)
    expect(car.position.z).toBe(KERB_PLACE.y + 0.5)
    expect(car.rotation.y).toBeCloseTo(Math.PI / 2)
  })

  it('drives to the end of the lane, fading, once nobody is waiting on it', () => {
    const { layer, cars } = setUp()
    layer.draw(standing, 0.1)
    layer.draw(world(), 0.25)
    const [car] = cars()
    expect(car.position.x).toBeGreaterThan(KERB_PLACE.x + 0.5)
    expect(opacity(car)).toBe(1)
    layer.draw(world(), 0.25)
    expect(opacity(car)).toBeLessThan(1)
    layer.draw(world(), 2)
    expect(cars()).toEqual([])
  })

  it('just goes with reduced motion, and on loading another game', () => {
    const calm = setUp(false)
    calm.layer.draw(standing, 0.1)
    calm.layer.draw(world(), 0.1)
    expect(calm.cars()).toEqual([])
    const { layer, cars } = setUp()
    layer.draw(standing, 0.1)
    layer.clear()
    layer.draw(world(), 0.1)
    expect(cars()).toEqual([])
  })

  it('is hidden while another level is on screen', () => {
    const { layer, cars } = setUp()
    layer.draw(standing, 0.1, 1)
    expect(cars()).toEqual([])
  })

  it('follows the lane tile by tile', () => {
    const route = laneRoute(pack, ['side'], KERB_PLACE, { x: 11, y: 11 })
    expect(route.map((t) => t.x)).toEqual([8, 9, 10, 11])
  })
})

describe('a driver who got out', () => {
  it('turns from a car into a person', () => {
    const scene = new Scene()
    const layer = new ActorLayer(scene, pack, kit, new IconSet())
    const visit = { id: 'v1', actorId: 'a9', archetype: 'rider', status: 'active', stage: 2, timer: 0, patience: 1, maxPatience: 1, queueId: null, slot: null, taskId: null, owed: {} } as World['visits'][number]
    const me = empty.actors[0]
    const driving: World = { ...world(), actors: [{ ...me, id: 'a9', kind: 'customer' }], visits: [visit] }
    const walking: World = { ...driving, counters: { 'onFoot.v1': 1 }, actors: [{ ...driving.actors[0], pos: { x: KERB_STEP.x * 1000 + 500, y: KERB_STEP.y * 1000 + 500 } }] }
    layer.draw(driving, driving, 1, 0.1)
    const car = layer.bodyOf('a9')!
    layer.draw(driving, walking, 1, 0.1)
    expect(layer.bodyOf('a9')).not.toBe(car)
    expect(scene.children).not.toContain(car)
    expect(scene.children).toContain(layer.bodyOf('a9'))
  })
})

describe('what a prop is told about its place', () => {
  it('says whether it needs tidying and how far what grows there has come', () => {
    expect(placeSigns(empty, pack, 'bay1')).toEqual({ untidy: false, grow: undefined })
    const task = { key: 'upkeep:bay1' } as World['tasks'][number]
    expect(placeSigns({ ...empty, tasks: [task] }, pack, 'bay1').untidy).toBe(true)
    expect(placeSigns(world({ 'grow.plot': 4 }), pack, 'plot').grow).toEqual({ step: 1, phase: 'wait' })
  })
})
