/** Other dining sets. The top stays at the same height and the seat in the same place, for plates and guests. */
import type { Mesh } from 'three'
import { ball, box, cylinder } from '../../../engines/business-sim'
import { LINEN, TIMBER_DARK, WHITE, oval } from './palette'

type Set = (main: string, trim: string) => (guest: 1 | -1) => Mesh[]

/** A tablecloth over a dinner table in the colours asked for. */
const classic: Set = (main, trim) => (guest) => [
  box(main, [0.94, 0.4, 0.94], [0, 0.14, 0]),
  cylinder(trim, 0.3, 0.14),
  box(LINEN, [0.98, 0.05, 0.98], [0, 0.51, 0]),
  box(LINEN, [0.7, 0.16, 0.99], [0, 0.38, 0]),
  box(LINEN, [0.99, 0.16, 0.7], [0, 0.38, 0]),
  box(trim, [0.5, 0.26, 0.5], [guest * 0.98, 0, 0]),
  box(main, [0.52, 0.08, 0.52], [guest * 0.98, 0.26, 0]),
  box(trim, [0.08, 0.78, 0.54], [guest * 1.26, 0, 0]),
]

/** Wooden slats, a checked runner and a bench. */
const picnic: Set = (main, wood) => (guest) => {
  const leg = (x: number, z: number, lean: number) => {
    const mesh = box(TIMBER_DARK, [0.1, 0.54, 0.08], [x, 0, z])
    mesh.rotation.z = lean
    return mesh
  }
  const checks = [-0.36, -0.12, 0.12, 0.36].flatMap((z, row) =>
    [-0.12, 0.12].map((x, col) => box((row + col) % 2 ? WHITE : main, [0.24, 0.012, 0.24], [x, 0.55, z])),
  )
  return [
    ...[-0.36, -0.12, 0.12, 0.36].map((z) => box(wood, [0.98, 0.07, 0.22], [0, 0.48, z])),
    ...[-0.3, 0.3].flatMap((z) => [leg(-0.3, z, -0.28), leg(0.3, z, 0.28)]),
    ...checks,
    box(wood, [0.46, 0.08, 0.92], [guest * 0.98, 0.26, 0]),
    ...[-0.34, 0.34].map((z) => box(TIMBER_DARK, [0.34, 0.26, 0.08], [guest * 0.98, 0, z])),
    box(main, [0.4, 0.02, 0.4], [guest * 0.98, 0.34, 0]),
  ]
}

/** A round table with a frilly cloth, and a chair with a heart on its back. */
const round: Set = (main, trim) => (guest) => {
  const x = guest * 0.98
  const frills = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2
    return ball(main, 0.11, [Math.cos(a) * 0.45, 0.45, Math.sin(a) * 0.45], 0.7)
  })
  const heart = [-0.09, 0.09].map((z) => ball(main, 0.11, [guest * 1.23, 0.82, z]))
  return [
    cylinder(trim, 0.28, 0.05, [0, 0, 0]),
    cylinder(WHITE, 0.08, 0.5, [0, 0, 0]),
    oval(main, 0.48, 0.48, 0.12, [0, 0.4, 0], 1.05),
    oval(WHITE, 0.52, 0.52, 0.05, [0, 0.51, 0]),
    ...frills,
    cylinder(trim, 0.06, 0.26, [x, 0, 0]),
    oval(trim, 0.27, 0.27, 0.08, [x, 0.26, 0]),
    box(trim, [0.07, 0.42, 0.1], [guest * 1.23, 0.34, 0]),
    ...heart,
    box(main, [0.07, 0.14, 0.14], [guest * 1.23, 0.68, 0]),
  ]
}

export const tableSets: Record<string, Set> = { classic, picnic, round }
