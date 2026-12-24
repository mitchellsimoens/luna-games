import { InstancedMesh, Matrix4, Object3D, Scene, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { effectivePack } from '../content/layouts'
import { loadPack } from '../content/validate'
import { createSim } from '../systems/sim'
import { planPackInput } from '../systems/testPlanPack'
import { FacilityLayer } from './facilities'
import { Growth } from './growth'
import { IconSet } from './icons'
import type { SceneKit } from './kit'
import { decorSurfaces, mostFaces } from './restyle'
import { buildStage } from './stage'

const kit = {
  background: '#000000', floor: ['#ff0000', '#ff0000'], floorAlt: ['#ff0000', '#ff0000'], zoneFloor: ['#0000ff', '#0000ff'],
  wall: '#888888', wallTop: '#eeeeee', ground: '#00ff00', door: '#aa5500', props: {},
} as unknown as SceneKit
const input = planPackInput()
input.map.sections![0].plans![2].decor = [{ prop: 'box', at: { x: 1, y: 3 } }]
const pack = loadPack(input)
const world = (plan: number) => ({ ...createSim(pack, 1).snapshot(), zones: ['upper'], counters: { 'plan.upper': plan } })

function facilities(scene: Scene) {
  const layer = new FacilityLayer(scene, pack, kit, new IconSet(), false)
  const growth = new Growth(pack, false)
  const draw = (plan: number) => {
    growth.update(['upper'], 0)
    layer.draw(world(plan), 0, growth, 1)
  }
  const group = () => scene.children[0]
  const bay = () => group().getObjectByName('facility:bay2')!.position
  const decorAt = (x: number, z: number) => group().children.filter((o: Object3D) => o.position.x === x && o.position.z === z && o.type === 'Mesh')
  return { draw, bay, decorAt }
}

describe('drawing a section in its plan', () => {
  it('stands the furniture where the plan puts it, decor and all', () => {
    const f = facilities(new Scene())
    f.draw(0)
    expect([f.bay().x, f.bay().z]).toEqual([16.5, 1.5])
    expect(f.decorAt(15.5, 3.5)).toHaveLength(0)
    f.draw(2)
    expect([f.bay().x, f.bay().z]).toEqual([18.5, 6.5])
    expect(f.decorAt(15.5, 3.5)).toHaveLength(1)
    f.draw(0)
    expect(f.decorAt(15.5, 3.5)).toHaveLength(0)
  })

  it('draws the walls of the plan', () => {
    const stage = buildStage(pack, kit)
    const growth = new Growth(pack, false)
    growth.update(['upper'], 0)
    const walls = (plan: number) => {
      const now = world(plan)
      const laid = effectivePack(pack, now.counters)
      stage.draw(now.zones, growth, decorSurfaces(laid, now), 1, laid)
      const [, solid] = stage.object.children.filter((o) => o instanceof InstancedMesh)
      const at = Array.from({ length: solid.count }, (_, i) => {
        const m = new Matrix4()
        solid.getMatrixAt(i, m)
        const p = new Vector3().setFromMatrixPosition(m)
        return `${Math.floor(p.x)},${Math.floor(p.z)}`
      })
      expect(solid.count).toBeLessThanOrEqual(solid.instanceMatrix.count)
      return new Set(at)
    }
    expect(walls(0).has('15,1')).toBe(false)
    expect(walls(2).has('15,1')).toBe(true)
  })

  it('leaves space for the faces of walls inside a spot', () => {
    expect(mostFaces(pack)).toBeGreaterThanOrEqual(3 * 4 * 6)
  })
})
