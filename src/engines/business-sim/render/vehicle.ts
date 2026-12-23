import { Group, type Mesh } from 'three'
import type { SceneKit, VehicleLook } from './kit'
import type { Person } from './person'
import { ball, box, cylinder, fuse } from './shapes'

const TYRE = '#35313d'
const HUB = '#e9e6df'
const GLASS = '#bfe3ee'
const LAMP = '#fff2b0'
const TAIL = '#e0574f'

/** A cylinder lying across the car, with its middle at `at`. */
function across(color: string, radius: number, width: number, [x, y, z]: [number, number, number]): Mesh {
  const mesh = cylinder(color, radius, width, [x + width / 2, y, z])
  mesh.rotation.z = Math.PI / 2
  return mesh
}

/** A wheel standing on the ground, its hub on the outside. `side` is -1 for the left, 1 for the right. */
const wheel = (side: number, z: number): Mesh[] => [
  across(TYRE, 0.17, 0.14, [side * 0.36, 0.17, z]),
  across(HUB, 0.08, 0.15, [side * 0.37, 0.17, z]),
]

const PLAIN_VEHICLES: VehicleLook[] = [{ body: '#6fa8dc', trim: '#f4f1ea' }]

/** The car a customer with this `look` number comes in. */
export function vehicleLook({ vehicles }: SceneKit, look: number): VehicleLook {
  const all = vehicles?.length ? vehicles : PLAIN_VEHICLES
  return all[look % all.length]
}

/** A small round car facing +z, a tile and a half long. One mesh, shared by every car that looks the same. */
export function buildVehicle({ body, trim }: VehicleLook): Person {
  const parts = [
    ...[-1, 1].flatMap((side) => [...wheel(side, 0.42), ...wheel(side, -0.42)]),
    // Body, with a soft nose and tail.
    box(body, [0.74, 0.3, 1.2], [0, 0.14, 0]),
    ...[-1, 1].flatMap((end) => across(body, 0.15, 0.74, [0, 0.29, end * 0.6])),
    box(trim, [0.78, 0.06, 1.1], [0, 0.24, 0]),
    box(trim, [0.6, 0.08, 0.08], [0, 0.14, 0.73]),
    box(trim, [0.6, 0.08, 0.08], [0, 0.14, -0.73]),
    // Cabin: glass all round under a roof.
    box(GLASS, [0.62, 0.24, 0.7], [0, 0.44, -0.12]),
    box(body, [0.66, 0.09, 0.74], [0, 0.67, -0.12]),
    ...[-1, 1].flatMap((side) => [box(body, [0.05, 0.24, 0.07], [side * 0.3, 0.44, -0.12]), ball(LAMP, 0.075, [side * 0.24, 0.32, 0.73]), ball(TAIL, 0.06, [side * 0.26, 0.32, -0.73])]),
  ]
  const car = fuse(parts, `vehicle:${body},${trim}`)
  const object = new Group().add(car)
  const hands = new Group()
  object.add(hands)
  let time = 0
  return {
    object,
    hands,
    // The shape is shared, and goes with all the others when the view closes.
    dispose() {},
    animate(pose, seconds) {
      time += seconds
      // The engine purrs; on the move the car bobs a little.
      car.position.y = pose === 'walk' ? Math.abs(Math.sin(time * 9)) * 0.02 : 0
    },
  }
}
