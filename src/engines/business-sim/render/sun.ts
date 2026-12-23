import { DirectionalLight } from 'three'
import type { Pack } from '../content/schema'
import { mapSize } from '../content/sections'
import type { Bounds } from './camera'

/** The one light that casts shadows, sized to what is being looked at. */
export function buildSun(pack: Pack): { light: DirectionalLight; aim(area: Bounds): void } {
  const light = new DirectionalLight('#fff3dc', 2.1)
  light.castShadow = true
  light.shadow.mapSize.set(1024, 1024)
  light.shadow.bias = -0.002
  const aim = ({ left, right, top, bottom }: Bounds) => {
    const [x, z] = [(left + right) / 2, (top + bottom) / 2]
    light.position.set(x - 6, 14, z + 5)
    light.target.position.set(x, 0, z)
    const reach = Math.max(right - left, bottom - top) * 0.75
    Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 50 })
    light.shadow.camera.updateProjectionMatrix()
  }
  const { width, height } = mapSize(pack)
  aim({ left: 0, right: width, top: 0, bottom: height })
  return { light, aim }
}
