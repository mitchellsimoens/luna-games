// @vitest-environment node
import { Box3, Group, Scene, Vector3, type Mesh } from 'three'
import { describe, expect, it } from 'vitest'
import type { PackInput } from '../content/schema'
import { loadPack } from '../content/validate'
import type { World } from '../core/types'
import { createWorld } from '../systems/setup'
import { cashPackInput } from '../systems/testCashPack'
import type { SceneKit } from './kit'
import { MoneyLayer, pileLevel, pileSpot } from './money'
import { disposeShapes } from './shapes'

const pack = loadPack(cashPackInput())
const kit = {} as SceneKit
const world = (counters: Record<string, number>): World => ({ ...createWorld(pack, 1), counters })
const bounds = (m: Mesh) => new Box3().setFromObject(m).getSize(new Vector3())

function layer(motion = true) {
  const scene = new Scene()
  const body = new Group()
  const money = new MoneyLayer(scene, pack, kit, motion)
  const draw = (counters: Record<string, number>, seconds = 0.1) => money.draw(world(counters), seconds, () => body)
  const piles = () => scene.children[0].children.filter((c) => c.visible) as Mesh[]
  return { money, draw, piles, body }
}

describe('piles of money', () => {
  it('has at least five sizes, growing with the amount up to beyond 200', () => {
    const levels = [1, 12, 30, 60, 120, 250, 900].map(pileLevel)
    expect(pileLevel(0)).toBe(0)
    expect(new Set(levels).size).toBeGreaterThanOrEqual(5)
    expect([...levels].sort((a, b) => a - b)).toEqual(levels)
    expect(pileLevel(200)).toBeGreaterThan(pileLevel(100))
    expect(pileLevel(100_000)).toBe(levels.at(-1))
  })

  it('is clearly bigger with more money, one mesh each, sharing shapes', () => {
    const { draw, piles } = layer()
    let last = 0
    for (const amount of [1, 12, 30, 60, 120, 250, 900]) {
      draw({ 'pile.bay1': amount })
      expect(piles()).toHaveLength(1)
      const size = bounds(piles()[0])
      const volume = size.x * size.y * size.z
      expect(volume).toBeGreaterThan(last)
      expect(Math.max(size.x, size.z)).toBeLessThan(0.9)
      last = volume
    }
    draw({ 'pile.bay1': 900, 'pile.bay2': 950 })
    const [a, b] = piles()
    expect(a.geometry).toBe(b.geometry)
    draw({})
    expect(piles()).toHaveLength(0)
    disposeShapes()
  })

  it('lies beside the work spot, away from the customer, unless the pack says where', () => {
    const bay = pack.facilities.find((f) => f.id === 'bay1')!
    // Its customer is to the right of the facility, so the pile goes left.
    expect(pileSpot(bay).x).toBeLessThan(bay.work.x + 0.5)
    expect(Math.abs(pileSpot(bay).x - (bay.work.x + 0.5))).toBeLessThan(0.35)
    expect(pileSpot({ ...bay, pileAt: { x: 1, y: 2 } })).toEqual({ x: 1.5, z: 2.5 })
  })

  it('bobs gently, and holds still for reduced motion', () => {
    for (const motion of [true, false]) {
      const { draw, piles } = layer(motion)
      draw({ 'pile.bay1': 40 })
      const first = piles()[0].position.y
      draw({ 'pile.bay1': 40 }, 0.5)
      expect(piles()[0].position.y === first).toBe(!motion)
    }
    disposeShapes()
  })

  it('gives the player a stack that grows with the purse', () => {
    const { draw, body } = layer()
    draw({ purse: 5 })
    const small = bounds(body.children[0] as Mesh).y
    draw({ purse: 500 })
    expect(body.children).toHaveLength(1)
    expect(bounds(body.children[0] as Mesh).y).toBeGreaterThan(small * 2)
    draw({})
    expect(body.children[0].visible).toBe(false)
    disposeShapes()
  })

  it('takes its colours from the scene kit', () => {
    const scene = new Scene()
    const own = { money: { note: '#ff0000', band: '#ff0000', coin: '#ff0000' } } as SceneKit
    new MoneyLayer(scene, pack, own, false).draw(world({ 'pile.bay1': 1 }), 0, () => undefined)
    const colour = (scene.children[0].children[0] as Mesh).geometry.getAttribute('color')
    expect([colour.getX(0), colour.getY(0), colour.getZ(0)]).toEqual([1, 0, 0])
    disposeShapes()
  })

  it('takes a facility field for where the pile lies', () => {
    const input: PackInput = cashPackInput()
    input.facilities = input.facilities.map((f) => (f.id === 'bay1' ? { ...f, pileAt: { x: 4, y: 2 } } : f))
    expect(loadPack(input).facilities.find((f) => f.id === 'bay1')!.pileAt).toEqual({ x: 4, y: 2 })
  })
})
