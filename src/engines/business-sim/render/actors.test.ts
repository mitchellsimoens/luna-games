import { Box3, Mesh, Scene, SkinnedMesh, Sprite, Vector3, type Object3D } from 'three'
import { afterEach, describe, expect, it } from 'vitest'
import { loadPack } from '../content/validate'
import type { World } from '../core/types'
import { createSim } from '../systems/sim'
import { lanePackInput, testPackInput } from '../systems/testPack'
import { ActorLayer } from './actors'
import { IconSet } from './icons'
import type { Look, SceneKit } from './kit'
import { buildPerson, type Person, type Pose } from './person'
import { disposeShapes } from './shapes'

const look: Look = { skin: '#ffccaa', hair: '#000000', top: '#ff0000', bottom: '#0000ff', hairStyle: 'bun' }
const meshes = (o: Object3D): Mesh[] => {
  const found: Mesh[] = []
  o.traverseVisible((x) => x instanceof Mesh && found.push(x))
  return found
}
afterEach(disposeShapes)

/** Where every point of the figure is in the world. */
function pointsOf(person: Person): Vector3[] {
  person.object.updateMatrixWorld(true)
  const [figure] = meshes(person.object) as SkinnedMesh[]
  const at = figure.geometry.getAttribute('position')
  return Array.from({ length: at.count }, (_, i) =>
    figure.applyBoneTransform(i, new Vector3().fromBufferAttribute(at, i)).applyMatrix4(figure.matrixWorld),
  )
}
const posed = (pose: Pose, seconds = 0.1): Vector3[] => {
  const person = buildPerson(look)
  person.object.position.set(3, 0, 4)
  person.animate(pose, seconds)
  return pointsOf(person)
}
const reach = (points: Vector3[], axis: 'x' | 'y' | 'z') => Math.max(...points.map((p) => p[axis])) - Math.min(...points.map((p) => p[axis]))

describe('a person', () => {
  it('is a single mesh', () => {
    expect(meshes(buildPerson(look).object)).toHaveLength(1)
  })
  it('stands upright where it is put', () => {
    const points = posed('stand')
    expect(Math.min(...points.map((p) => p.y))).toBeCloseTo(0, 1)
    expect(reach(points, 'y')).toBeGreaterThan(1.2)
    expect(points.every((p) => Math.abs(p.x - 3) < 0.5 && Math.abs(p.z - 4) < 0.5)).toBe(true)
  })
  it('swings its limbs to walk, sits with its legs forward and lies flat', () => {
    const feet = (points: Vector3[]) => points.filter((p) => p.y < 0.2)
    expect(reach(feet(posed('walk')), 'z')).toBeGreaterThan(reach(feet(posed('stand')), 'z') + 0.1)
    expect(Math.max(...posed('sit').map((p) => p.z))).toBeGreaterThan(4.3)
    expect(reach(posed('lie'), 'y')).toBeLessThan(0.7)
  })
  it('stays inside the space used to decide whether it is on screen, whatever it does', () => {
    for (const pose of ['stand', 'walk', 'work', 'sit', 'lie'] as const) {
      const person = buildPerson(look)
      person.animate(pose, 0.1)
      const [figure] = meshes(person.object) as SkinnedMesh[]
      for (const p of pointsOf(person)) expect(figure.boundingSphere!.containsPoint(p), pose).toBe(true)
    }
  })
})

describe('the people on screen', () => {
  const pack = loadPack(testPackInput())
  const kit = { player: look, staff: [look], customers: [look], items: { box: '#aabbcc' } } as unknown as SceneKit
  const alone = createSim(pack, 1).snapshot()
  const me = alone.actors[0]
  const withGuest: World = { ...alone, actors: [me, { ...me, id: 'a9', kind: 'customer' }] }
  const setUp = () => {
    const scene = new Scene()
    return { scene, layer: new ActorLayer(scene, pack, kit, new IconSet()) }
  }
  /** The pose of each figure is kept in a small texture on the graphics card. */
  const texturesOf = (scene: Scene) => {
    const freed: string[] = []
    scene.children.forEach((o, i) => {
      const { skeleton } = meshes(o)[0] as SkinnedMesh
      skeleton.computeBoneTexture()
      skeleton.boneTexture!.addEventListener('dispose', () => freed.push(`figure ${i}`))
    })
    return freed
  }

  it('gives back what a figure used when that person leaves', () => {
    const { scene, layer } = setUp()
    layer.draw(withGuest, withGuest, 1, 0.1)
    const freed = texturesOf(scene)
    layer.draw(alone, alone, 1, 0.1)
    expect(freed).toEqual(['figure 1'])
    expect(scene.children).toHaveLength(1)
  })
  it.each(['clear', 'dispose'] as const)('gives back everything on %s', (how) => {
    const { scene, layer } = setUp()
    layer.draw(withGuest, withGuest, 1, 0.1)
    const freed = texturesOf(scene)
    layer[how]()
    expect(freed).toEqual(['figure 0', 'figure 1'])
    expect(scene.children).toEqual([])
  })
  it('draws everything somebody carries as one mesh, and nothing for empty hands', () => {
    const { scene, layer } = setUp()
    const holding = (carry: Record<string, number>): World => ({ ...alone, actors: [{ ...me, carry }] })
    const drawn = (w: World) => {
      layer.draw(w, w, 1, 0.1)
      return meshes(scene).length
    }
    expect(drawn(holding({}))).toBe(1)
    expect(drawn(holding({ box: 3 }))).toBe(2)
    expect(drawn(holding({ box: 1 }))).toBe(2)
    expect(drawn(holding({}))).toBe(1)
  })
})

describe('customers who drive', () => {
  const pack = loadPack(lanePackInput())
  const base = { player: look, staff: [look], customers: [look], items: {} } as unknown as SceneKit
  const vehicles = [{ body: '#ff0000', trim: '#ffffff' }, { body: '#00ff00', trim: '#ffffff' }]
  const sim = createSim(pack, 1)
  sim.enqueue({ type: 'buy', upgradeId: 'side', level: 0 })
  while (!sim.snapshot().visits.some((v) => v.archetype === 'rider')) sim.step()
  const start = sim.snapshot()
  const visit = start.visits.find((v) => v.archetype === 'rider')!
  const withRider = (actor: Partial<World['actors'][number]>, more: Partial<World['visits'][number]> = {}, counters = {}): World => ({
    ...start, counters,
    actors: start.actors.map((a) => (a.id === visit.actorId ? { ...a, ...actor } : a)),
    visits: start.visits.map((v) => (v === visit ? { ...v, ...more } : v)),
  })
  const drawn = (world: World, kit = { ...base, vehicles }) => {
    const scene = new Scene()
    const icons = new IconSet()
    const layer = new ActorLayer(scene, pack, kit, icons)
    layer.draw(world, world, 1, 0.1)
    const object = scene.children[world.actors.findIndex((a) => a.id === visit.actorId)]
    object.updateMatrixWorld(true)
    return { scene, layer, icons, object, car: meshes(object)[0], mood: object.children.find((o) => o instanceof Sprite)! }
  }
  const EAST = { x: 1000, y: 0 }

  it('are one mesh each that points the way it drives at once, on wheels that touch the road', () => {
    const size = (facing: { x: number; y: number }) => new Box3().setFromObject(drawn(withRider({ facing })).car, true)
    const [east, south] = [size(EAST), size({ x: 0, y: 1000 })].map((b) => b.getSize(new Vector3()))
    expect(meshes(drawn(withRider({})).object)).toHaveLength(1)
    expect(east.x).toBeGreaterThan(east.z * 1.5)
    expect(south.z).toBeGreaterThan(south.x * 1.5)
    // Shorter than the two tiles between places, and narrower than the lane.
    expect(east.x).toBeLessThan(1.8)
    expect(east.z).toBeLessThan(1)
    expect(size(EAST).min.y).toBeCloseTo(0, 1)
  })
  it('share a shape when they look the same, and are still there when a game has no vehicles', () => {
    const [a, b, c] = [0, 2, 1].map((n) => drawn(withRider({ look: n })).car.geometry)
    expect(b).toBe(a)
    expect(c).not.toBe(a)
    const plain = drawn(withRider({}), base as never)
    expect(plain.car).toBeInstanceOf(Mesh)
    expect(plain.car).not.toBeInstanceOf(SkinnedMesh)
  })
  it('show how long they will wait, and leave nothing on screen when they go', () => {
    const { scene, layer, icons, mood } = drawn(withRider({}, { patience: 60 }))
    expect(mood.visible).toBe(true)
    expect(mood.material).toBe(icons.bubble('😠'))
    const without = { ...start, actors: start.actors.filter((a) => a.id !== visit.actorId), visits: [] }
    layer.draw(without, without, 1, 0.1)
    expect(scene.children).toHaveLength(without.actors.length)
  })
  it('wave goodbye after skipping an extra stop, instead of leaving in a huff', () => {
    const faces = [{}, { [`scored.${visit.id}`]: 2 }].map((counters) => drawn(withRider({}, { status: 'leaving', patience: 0, queueId: null }, counters)))
    expect(faces[0].mood.material).toBe(faces[0].icons.bubble('💨'))
    expect(faces[1].mood.material).toBe(faces[1].icons.bubble('👋'))
  })
})
