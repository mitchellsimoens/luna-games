/** The lift at every stop. A game may supply its own look as `props.lift`. */
import { Group, type Object3D, type Scene } from 'three'
import type { Pack } from '../content/schema'
import { MAIN } from '../content/sections'
import type { PropModel, SceneKit } from './kit'
import { box, fuse } from './shapes'

const FRAME = '#8b93a7'
const DOOR = '#c3cad8'
const MAT = '#6b7288'

/** An open floor to stand on, with shut doors behind it so that nothing hides the rider. */
function plain(): PropModel {
  const parts = [
    box(MAT, [0.9, 0.03, 0.9]),
    ...[-0.46, 0.46].map((x) => box(FRAME, [0.1, 1.05, 0.14], [x, 0, -0.43])),
    box(FRAME, [1.02, 0.14, 0.16], [0, 1.05, -0.43]),
    ...[-0.21, 0.21].map((x) => box(DOOR, [0.4, 1.02, 0.07], [x, 0, -0.45])),
  ]
  return { object: fuse(parts, 'lift:plain') }
}

export class LiftLayer {
  private readonly group = new Group()
  private readonly stops: Array<{ object: Object3D; level: number; section: string }>

  constructor(scene: Scene, pack: Pack, kit: SceneKit) {
    this.stops = pack.map.lifts.flatMap((lift) =>
      lift.stops.map(({ tile, level, section }) => {
        const { object } = kit.props.lift?.({ w: 1, h: 1 }) ?? plain()
        object.position.set(tile.x + 0.5, 0, tile.y + 0.5)
        this.group.add(object)
        return { object, level, section }
      }),
    )
    scene.add(this.group)
  }

  draw(open: readonly string[], level: number): void {
    for (const stop of this.stops)
      stop.object.visible = stop.level === level && (stop.section === MAIN || open.includes(stop.section))
  }

  dispose(): void {
    this.group.removeFromParent()
  }
}
