import { Box3, Mesh } from 'three'
import { describe, expect, it } from 'vitest'
import { trianglesOf } from '../../../../tests/packs/describeKit'
import { sceneKit } from './kit'

const sizes: Record<string, { w: number; h: number }> = {
  bakeryTable: { w: 2, h: 1 },
  bakeryCounter: { w: 2, h: 1 },
  oven: { w: 2, h: 1 },
  coolingRack: { w: 1, h: 1 },
  bakerySign: { w: 1, h: 1 },
  lemonadeStand: { w: 1, h: 1 },
  sodaFridge: { w: 1, h: 1 },
}

const build = (prop: string) => sceneKit.props[prop](sizes[prop])

describe('the bakery furniture', () => {
  it.each(Object.keys(sizes))('draws a %s as one light mesh on its own tiles', (prop) => {
    const { object } = build(prop)
    const meshes: Mesh[] = []
    object.traverse((o) => o instanceof Mesh && meshes.push(o))
    expect(meshes).toHaveLength(1)
    expect(trianglesOf(meshes[0])).toBeLessThan(4000)
    const { min, max } = new Box3().setFromObject(object)
    const { w, h } = sizes[prop]
    expect(Math.max(-min.x, max.x)).toBeLessThanOrEqual(w / 2 + 0.01)
    expect(Math.max(-min.z, max.z)).toBeLessThanOrEqual(h / 2 + 0.01)
    expect(min.y).toBeGreaterThanOrEqual(-0.001)
  })

  it.each([
    ['lemonadeStand', 'lemonade'],
    ['sodaFridge', 'soda'],
  ])('shows each %s drink that is left', (prop, item) => {
    const { object, update } = build(prop)
    const drawn = (left: number) => {
      update!({ id: prop, unlocked: true, slots: ['free'], stock: { [item]: left } }, [])
      return trianglesOf(object as Mesh)
    }
    const amounts = [0, 1, 2, 3, 4, 5, 6].map(drawn)
    amounts.slice(1).forEach((more, i) => expect(more).toBeGreaterThan(amounts[i]))
    expect(drawn(0)).toBe(amounts[0])
  })

  it('gives everything carried from the bakery its own colour', () => {
    expect(sceneKit.items).toMatchObject({
      croissant: '#e0a04f',
      muffin: '#a8663d',
      donut: '#f59ab5',
      lemonade: '#f6dd62',
      soda: '#e4572e',
    })
  })
})
