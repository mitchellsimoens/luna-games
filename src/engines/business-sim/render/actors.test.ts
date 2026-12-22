import { Mesh, Scene, SkinnedMesh, Vector3, type Object3D } from 'three'
import { afterEach, describe, expect, it } from 'vitest'
import { loadPack } from '../content/validate'
import type { World } from '../core/types'
import { createSim } from '../systems/sim'
import { testPackInput } from '../systems/testPack'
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
