import { InstancedMesh, Matrix4, Mesh, Scene, type Object3D } from 'three'
import { describe, expect, it } from 'vitest'
import { effectivePack } from '../content/layouts'
import { loadPack } from '../content/validate'
import type { World } from '../core/types'
import { createSim } from '../systems/sim'
import { decorPackInput } from '../systems/testDecorPack'
import { FacilityLayer } from './facilities'
import { Growth } from './growth'
import { IconSet } from './icons'
import type { PropBuilder, SceneKit } from './kit'
import { box, fuse, shapeCount } from './shapes'
import { buildStage } from './stage'
import { decorSurfaces, propPaint } from './restyle'

const pack = loadPack(decorPackInput())
const start = createSim(pack, 1).snapshot()
const styled = (counters: Record<string, number>): World => ({ ...start, counters })

const built: Array<{ prop: string; size: { w: number; h: number }; colors?: readonly string[] }> = []
const builder =
  (prop: string): PropBuilder =>
  (size, paint) => {
    built.push({ prop, size, colors: paint?.colors })
    return { object: fuse([box(paint?.colors[0] ?? '#111111', [size.w, 1, size.h])]) }
  }
const kit = {
  floor: ['#ff0000', '#ff0000'], floorAlt: ['#ff0000', '#ff0000'], zoneFloor: ['#0000ff', '#0000ff'],
  wall: '#888888', wallTop: '#eeeeee', ground: '#00ff00', door: '#aa5500',
  props: { box: builder('box'), wideBox: builder('wideBox') },
} as unknown as SceneKit

function layer(animated = true) {
  const scene = new Scene()
  const facilities = new FacilityLayer(scene, pack, kit, new IconSet(), animated)
  const growth = new Growth(pack, false)
  const draw = (world: World, seconds = 0.01) => {
    growth.update(world.zones, seconds)
    return facilities.draw(world, seconds, growth)
  }
  const meshes = () => {
    const found: Mesh[] = []
    scene.traverse((o) => void (o instanceof Mesh && o.geometry.userData.own && found.push(o)))
    return found
  }
  return { scene, facilities, draw, meshes }
}

describe('props take the chosen colours', () => {
  it('leaves the first option as today and passes the others to the builder', () => {
    expect(propPaint(pack, start, 'bay1')).toBeUndefined()
    expect(propPaint(pack, styled({ 'style.nook.bay': 1 }), 'bay1')).toEqual({ option: 'gold', colors: ['#ddaa22', '#ffffff'] })
    expect(propPaint(pack, styled({ 'style.nook.bay': 1 }), 'front')).toBeUndefined()
  })

  it('rebuilds only what changed, with the colours and the new shape', () => {
    const { draw } = layer()
    draw(start)
    built.length = 0
    draw(styled({ 'style.nook.bay': 1 }))
    expect(built).toEqual([{ prop: 'box', size: { w: 1, h: 1 }, colors: ['#ddaa22', '#ffffff'] }])
    built.length = 0
    draw(styled({ 'style.nook.bay': 1, 'layout.nook': 2 }))
    expect(built).toEqual([{ prop: 'wideBox', size: { w: 2, h: 1 }, colors: ['#ddaa22', '#ffffff'] }])
  })

  it('frees what it replaces, however often it changes', () => {
    const { draw, meshes } = layer()
    draw(start)
    const before = { ...shapeCount(), meshes: meshes().length }
    for (let i = 0; i < 200; i++) draw(styled({ 'style.nook.bay': i % 2, 'layout.nook': i % 3, 'style.den.bay': (i + 1) % 2 }))
    draw(start)
    expect({ ...shapeCount(), meshes: meshes().length }).toEqual(before)
  })
})

describe('the little pop', () => {
  const scaleAfterChange = (animated: boolean) => {
    const { draw, scene } = layer(animated)
    draw(start)
    const changed = draw(styled({ 'style.nook.floor': 1 }))
    const scales: number[] = []
    scene.traverse((o: Object3D) => void (o.name === 'facility:bay1' && scales.push(o.scale.y)))
    return { changed, scale: scales[0], draw }
  }

  it('hops the furniture of the changed spot and settles', () => {
    const { changed, scale } = scaleAfterChange(true)
    expect(changed).toEqual(['nook'])
    expect(scale).not.toBe(1)
  })

  it('stays still with reduced motion, and on the first look at a game', () => {
    expect(scaleAfterChange(false)).toMatchObject({ changed: [], scale: 1 })
    const { facilities, draw } = layer()
    draw(start)
    facilities.reset()
    expect(draw(styled({ 'style.nook.floor': 1 }))).toEqual([])
  })
})

describe('floors and walls', () => {
  const boxes = (world: World) => {
    const stage = buildStage(pack, kit)
    stage.draw(world.zones, new Growth(pack, false), decorSurfaces(effectivePack(pack, world.counters), world))
    const colors: string[] = []
    let draws = 0
    for (const mesh of stage.object.children as Mesh[]) {
      draws++
      if (!(mesh instanceof InstancedMesh)) continue
      for (let i = 0; i < mesh.count; i++) {
        const m = new Matrix4()
        mesh.getMatrixAt(i, m)
        const c = new (mesh.material as { color: { constructor: new () => { getHexString(): string } } }).color.constructor()
        mesh.getColorAt(i, c as never)
        colors.push(c.getHexString())
      }
    }
    stage.dispose()
    return { colors, draws }
  }

  it('paints the floor of the area and the inner side of its walls, with no more draw calls', () => {
    const plain = boxes(start)
    const chosen = boxes(styled({ 'style.nook.floor': 2, 'style.nook.walls': 1 }))
    expect(chosen.draws).toBe(plain.draws)
    expect(chosen.colors.filter((c) => c === '3388cc').length).toBeGreaterThanOrEqual(3)
    expect(chosen.colors).toContain('dd6688')
    expect(plain.colors).not.toContain('dd6688')
  })
})
