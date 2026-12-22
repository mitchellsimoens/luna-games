import { Mesh } from 'three'
import { expect, it } from 'vitest'
import type { Pack, SceneKit } from '../../src/engines/business-sim'

/** How many triangles a mesh draws now. */
export const trianglesOf = (mesh: Mesh): number => Math.min(mesh.geometry.drawRange.count, mesh.geometry.index!.count) / 3

/** Every separate mesh costs two draw calls, one for its shadow, so each prop has to be a single one. */
export function describeKit(pack: Pack, kit: SceneKit): void {
  const decor = [...pack.map.decor, ...pack.map.sections.flatMap((s) => s.decor)]
  const used = new Map([...pack.facilities, ...decor].map((p) => [p.prop, p.size]))
  it.each([...used])('draws a %s as one mesh', (prop, size) => {
    const meshes: Mesh[] = []
    kit.props[prop](size).object.traverse((o) => o instanceof Mesh && meshes.push(o))
    expect(meshes).toHaveLength(1)
  })
}
