import type { Mesh } from 'three'
import { describe, expect, it } from 'vitest'
import type { PropModel } from '../../../engines/business-sim'
import { sceneKit } from './kit'
import { BATH_LOOKS, BED_LOOKS, FLOOR_LOOKS, RUG_LOOKS, TABLE_LOOKS, WALL_LOOKS, type Look } from './looks'
import { drawnBy, meshesIn, show } from './testProp'

const painted = (prop: string, look: Look | undefined, w: number, h: number): PropModel =>
  sceneKit.props[prop]({ w, h }, look && { option: look.id, colors: look.colors })

/** Tells two shapes apart, and the same shape in other colours. */
const picture = ({ object }: PropModel): string => {
  const { position, color } = (object as Mesh).geometry.attributes
  return `${position.array.join()}|${color.array.join()}`
}

const reach = ({ object }: PropModel) => {
  const { geometry } = object as Mesh
  geometry.computeBoundingBox()
  return geometry.boundingBox!
}

describe.each([
  { prop: 'bed', looks: BED_LOOKS, count: 6, w: 1, h: 2 },
  { prop: 'bathCorner', looks: BATH_LOOKS, count: 3, w: 1, h: 2 },
  { prop: 'diningTable', looks: TABLE_LOOKS, count: 3, w: 1, h: 1 },
  { prop: 'diningTableLeft', looks: TABLE_LOOKS, count: 3, w: 1, h: 1 },
])('the looks of a $prop', ({ prop, looks, count, w, h }) => {
  it('offers that many, each drawn differently, as one mesh', () => {
    const made = looks.map((look) => painted(prop, look, w, h))
    expect(new Set(looks.map((l) => l.id)).size).toBe(count)
    expect(new Set(made.map(picture)).size).toBe(count)
    made.forEach((model) => expect(meshesIn(model)).toBe(1))
  })

  it('keeps the look of today when nothing is chosen', () => {
    expect(picture(painted(prop, looks[0], w, h))).toBe(picture(painted(prop, undefined, w, h)))
  })

  it.each(looks)('shows $id ready and in need of work differently', (look) => {
    const model = painted(prop, look, w, h)
    const ready = show(model, ['free'])
    expect(show(model, ['blocked'])).not.toBe(ready)
    expect(show(model, ['free'])).toBe(ready)
    expect(drawnBy(model)).toBeGreaterThan(0)
  })

  it.each(looks.slice(1))('takes the colours chosen for $id', (look) => {
    const other = painted(prop, { ...look, colors: ['#123456', '#654321'] }, w, h)
    expect(picture(other)).not.toBe(picture(painted(prop, look, w, h)))
  })
})

describe('the shape of the beds', () => {
  it.each(BED_LOOKS)('keeps $id near its two tiles', (look) => {
    const { min, max } = reach(painted('bed', look, 1, 2))
    expect(Math.max(-min.x, max.x)).toBeLessThan(0.66)
    expect(Math.max(-min.z, max.z)).toBeLessThan(1.12)
    expect(max.y).toBeLessThan(1.9)
  })

  it.each(BED_LOOKS)('lies $id sideways on a place turned sideways', (look) => {
    const { object } = painted('bed', look, 2, 1)
    expect(object.rotation.y).toBeCloseTo(Math.PI / 2)
  })
})

describe('the colours suggested for floors and walls', () => {
  it.each([
    ['floors', FLOOR_LOOKS, sceneKit.floor],
    ['walls', WALL_LOOKS, [sceneKit.wall, sceneKit.wallTop]],
  ])('has eight named %s, the first as the hotel is now', (_name, looks, today) => {
    expect(looks).toHaveLength(8)
    expect(new Set(looks.map((l) => l.id)).size).toBe(8)
    expect(looks[0].colors).toEqual(today)
    for (const { label, colors } of looks) {
      expect(label.length).toBeGreaterThan(2)
      expect(colors).toHaveLength(2)
      colors.forEach((c) => expect(c).toMatch(/^#[0-9a-f]{6}$/))
    }
  })
})

describe('the rugs', () => {
  it.each(RUG_LOOKS.slice(1))('draws $id differently from the one there now', (look) => {
    expect(picture(painted('rug', look, 2, 2))).not.toBe(picture(painted('rug', undefined, 2, 2)))
  })
  it('lies flat, as one mesh', () => {
    for (const look of RUG_LOOKS) {
      expect(meshesIn(painted('rug', look, 2, 2))).toBe(1)
      expect(reach(painted('rug', look, 2, 2)).max.y).toBeLessThan(0.08)
    }
  })
})
