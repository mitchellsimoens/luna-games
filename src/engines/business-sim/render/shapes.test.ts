import { Color, Mesh, Vector3, type BufferGeometry } from 'three'
import { afterEach, describe, expect, it } from 'vitest'
import { ball, box, disposeShapes, fuseParts } from './shapes'

/** The colours of the triangles that would be drawn, each once. */
function coloursDrawn(geometry: BufferGeometry): string[] {
  const { start, count } = geometry.drawRange
  const colour = geometry.getAttribute('color')
  const used = [...geometry.index!.array].slice(start, start + count)
  return [...new Set(used.map((i) => new Color().fromBufferAttribute(colour as never, i).getHexString()))].sort()
}

describe('one mesh with parts that come and go', () => {
  afterEach(disposeShapes)
  const build = () =>
    fuseParts([box('#111111', [1, 1, 1])], {
      cups: [box('#220000', [1, 1, 1]), ball('#330000', 1), box('#440000', [1, 1, 1])],
      mess: [ball('#005500', 1)],
    })

  it('shows everything until told otherwise', () => {
    expect(coloursDrawn(build().object.geometry)).toHaveLength(5)
  })
  it('shows the first few of a row, or all or none, and always the parts that stay', () => {
    const { object, show } = build()
    show({ cups: 2, mess: false })
    expect(coloursDrawn(object.geometry)).toEqual(['111111', '220000', '330000'])
    show({ cups: 0, mess: true })
    expect(coloursDrawn(object.geometry)).toEqual(['005500', '111111'])
    show({ cups: 9, mess: true })
    expect(coloursDrawn(object.geometry)).toHaveLength(5)
  })
  it('sends the shape to the graphics card again only when something changed', () => {
    const { object, show } = build()
    show({ cups: 1, mess: false })
    const sent = object.geometry.index!.version
    show({ cups: 1, mess: false })
    expect(object.geometry.index!.version).toBe(sent)
    show({ cups: 2, mess: false })
    expect(object.geometry.index!.version).toBeGreaterThan(sent)
  })
  it('keeps copies apart', () => {
    const [a, b] = [build(), build()]
    a.show({ cups: 0, mess: false })
    expect(coloursDrawn(a.object.geometry)).toHaveLength(1)
    expect(coloursDrawn(b.object.geometry)).toHaveLength(5)
  })
  it('frees its shape with all the others', () => {
    let freed = 0
    build().object.geometry.addEventListener('dispose', () => freed++)
    disposeShapes()
    expect(freed).toBe(1)
  })
  it('keeps the parts where they were put', () => {
    const { object } = fuseParts([], { lid: [box('#111111', [1, 1, 1], [5, 2, 0])] })
    object.geometry.computeBoundingBox()
    expect(object).toBeInstanceOf(Mesh)
    expect(object.geometry.boundingBox!.min).toEqual(new Vector3(4.5, 2, -0.5))
  })
})
