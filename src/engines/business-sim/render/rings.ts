/** The rings on the floor where jobs wait. They are all alike, so they are drawn together, as one. */
import { InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, RingGeometry, Vector3 } from 'three'
import type { Tile } from '../core/types'

const FLAT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2)

export class Rings {
  private readonly shape = new RingGeometry(0.3, 0.42, 32)
  private readonly paint = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false })
  readonly mesh: InstancedMesh

  constructor(most: number) {
    this.mesh = new InstancedMesh(this.shape, this.paint, most)
    this.mesh.count = 0
    // Its rings move about, so there is no one place to leave out of view.
    this.mesh.frustumCulled = false
  }

  show(tiles: readonly Tile[], scale: number): void {
    const at = new Matrix4()
    const size = new Vector3(scale, scale, scale)
    tiles.forEach((t, i) => this.mesh.setMatrixAt(i, at.compose(new Vector3(t.x + 0.5, 0.02, t.y + 0.5), FLAT, size)))
    this.mesh.count = tiles.length
    this.mesh.instanceMatrix.needsUpdate = true
  }

  dispose(): void {
    this.shape.dispose()
    this.paint.dispose()
    this.mesh.dispose()
  }
}
