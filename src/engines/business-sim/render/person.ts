import { Bone, Group, Sphere, Vector3, type Mesh } from 'three'
import type { Look } from './kit'
import { ball, box, cylinder, fuseLimbs } from './shapes'

export type Pose = 'stand' | 'walk' | 'work' | 'sit' | 'lie' | 'swim'

export const isFlat = (pose: Pose): boolean => pose === 'lie' || pose === 'swim'

export interface Person {
  object: Group
  /** Items held in front. */
  hands: Group
  animate(pose: Pose, seconds: number): void
  /** Call when the figure is gone for good. */
  dispose(): void
}

function hair(look: Look): Mesh[] {
  const cap = ball(look.hair, 0.225, [0, 0.98, -0.03], 0.95)
  if (look.hairStyle === 'long') return [cap, box(look.hair, [0.36, 0.34, 0.12], [0, 0.66, -0.17])]
  if (look.hairStyle === 'bun') return [cap, ball(look.hair, 0.1, [0, 1.2, -0.08])]
  if (look.hairStyle === 'cap') return [cap, box(look.hair, [0.3, 0.04, 0.2], [0, 1.02, 0.2])]
  return [cap]
}

/** Enough space for every pose, lying down included, so nobody at the edge of the screen goes missing. */
const REACH = new Sphere(new Vector3(0, 0.55, -0.2), 1.35)

function joint(parent: Bone, x: number, y: number): Bone {
  const bone = new Bone()
  bone.position.set(x, y, 0)
  parent.add(bone)
  return bone
}

/** A small figure facing +z, about 1.2 tiles tall. One mesh with a bone for each limb, so one draw call. */
export function buildPerson(look: Look): Person {
  const body = new Bone()
  const legs = [joint(body, -0.09, 0.32), joint(body, 0.09, 0.32)]
  const arms = [joint(body, -0.24, 0.66), joint(body, 0.24, 0.66)]
  const leg = () => [box(look.bottom, [0.13, 0.3, 0.15], [0, -0.3, 0])]
  const arm = () => [box(look.top, [0.1, 0.24, 0.12], [0, -0.24, 0]), ball(look.skin, 0.065, [0, -0.27, 0])]
  const torso = [
    cylinder(look.top, 0.2, 0.42, [0, 0.3, 0], 0.15),
    ball(look.skin, 0.21, [0, 0.93, 0]),
    ball('#2b2430', 0.028, [-0.08, 0.95, 0.19]),
    ball('#2b2430', 0.028, [0.08, 0.95, 0.19]),
    ...hair(look),
    ...(look.apron ? [box(look.apron, [0.27, 0.3, 0.05], [0, 0.32, 0.17])] : []),
  ]
  const limbs = [{ bone: body, parts: torso }, ...legs.map((bone) => ({ bone, parts: leg() })), ...arms.map((bone) => ({ bone, parts: arm() }))]
  const figure = fuseLimbs(limbs, `person:${Object.values(look).join()}`)
  figure.boundingSphere = REACH.clone()
  const object = new Group().add(figure.add(body))
  const hands = new Group()
  hands.position.set(0, 0.5, 0.34)
  body.add(hands)

  let time = 0
  return {
    object,
    hands,
    dispose: () => figure.skeleton.dispose(),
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
      body.rotation.x = isFlat(pose) ? -Math.PI / 2 : 0
      if (isFlat(pose)) body.position.y = 0.52
    },
  }
}
