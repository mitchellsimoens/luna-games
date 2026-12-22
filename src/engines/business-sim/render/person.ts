import { Group, type Mesh } from 'three'
import type { Look } from './kit'
import { ball, box, cylinder, fuse } from './shapes'

export type Pose = 'stand' | 'walk' | 'work' | 'sit' | 'lie'

export interface Person {
  object: Group
  /** Items held in front. */
  hands: Group
  animate(pose: Pose, seconds: number): void
}

function hair(look: Look): Mesh[] {
  const cap = ball(look.hair, 0.225, [0, 0.98, -0.03], 0.95)
  if (look.hairStyle === 'long') return [cap, box(look.hair, [0.36, 0.34, 0.12], [0, 0.66, -0.17])]
  if (look.hairStyle === 'bun') return [cap, ball(look.hair, 0.1, [0, 1.2, -0.08])]
  if (look.hairStyle === 'cap') return [cap, box(look.hair, [0.3, 0.04, 0.2], [0, 1.02, 0.2])]
  return [cap]
}

/** A small figure facing +z, about 1.2 tiles tall. */
export function buildPerson(look: Look): Person {
  const object = new Group()
  const style = Object.values(look).join()
  const body = new Group()
  object.add(body)
  const leg = (x: number) => {
    const g = new Group()
    g.position.set(x, 0.32, 0)
    g.add(box(look.bottom, [0.13, 0.3, 0.15], [0, -0.3, 0]))
    body.add(g)
    return g
  }
  const arm = (x: number) => {
    const g = new Group()
    g.position.set(x, 0.66, 0)
    g.add(fuse([box(look.top, [0.1, 0.24, 0.12], [0, -0.24, 0]), ball(look.skin, 0.065, [0, -0.27, 0])], `arm:${style}`))
    body.add(g)
    return g
  }
  const legs = [leg(-0.09), leg(0.09)]
  const arms = [arm(-0.24), arm(0.24)]
  const torso = [
    cylinder(look.top, 0.2, 0.42, [0, 0.3, 0], 0.15),
    ball(look.skin, 0.21, [0, 0.93, 0]),
    ball('#2b2430', 0.028, [-0.08, 0.95, 0.19]),
    ball('#2b2430', 0.028, [0.08, 0.95, 0.19]),
    ...hair(look),
    ...(look.apron ? [box(look.apron, [0.27, 0.3, 0.05], [0, 0.32, 0.17])] : []),
  ]
  body.add(fuse(torso, `torso:${style}`))
  const hands = new Group()
  hands.position.set(0, 0.5, 0.34)
  body.add(hands)

  let time = 0
  return {
    object,
    hands,
    animate(pose, seconds) {
      time += seconds
      const swing = pose === 'walk' ? Math.sin(time * 13) * 0.7 : 0
      const busy = pose === 'work' ? Math.sin(time * 16) * 0.35 - 0.9 : 0
      const carrying = hands.children.length > 0 ? -1.1 : 0
      legs[0].rotation.x = pose === 'sit' ? -1.4 : swing
      legs[1].rotation.x = pose === 'sit' ? -1.4 : -swing
      arms[0].rotation.x = carrying || busy || -swing
      arms[1].rotation.x = carrying || -busy - (busy ? 1.8 : 0) || swing
      body.position.y =
        pose === 'walk' ? Math.abs(Math.sin(time * 13)) * 0.05 : pose === 'sit' ? 0.08 : Math.sin(time * 2.5) * 0.008
      // Lying down: on the back, head toward the top of the map, resting on the furniture.
      body.rotation.x = pose === 'lie' ? -Math.PI / 2 : 0
      if (pose === 'lie') body.position.y = 0.52
    },
  }
}
