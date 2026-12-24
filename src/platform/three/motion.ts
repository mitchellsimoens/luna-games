import { MathUtils } from 'three'

export const clamp01 = (t: number): number => Math.min(1, Math.max(0, t))
export const smooth = (t: number): number => t * t * (3 - 2 * t)

/** 0 to 1, going past the end once and coming back: things pop in. */
export function pop(t: number): number {
  const u = clamp01(t) - 1
  return 1 + 2.7 * u * u * u + 1.7 * u * u
}

/** Moves towards a goal at the same speed on every screen. `calm` goes there at once. */
export const towards = (from: number, to: number, speed: number, dt: number, calm: boolean): number =>
  calm ? to : MathUtils.damp(from, to, speed, dt)

/** The nearest way round to an angle. */
export function turnTowards(from: number, to: number, speed: number, dt: number, calm: boolean): number {
  const full = Math.PI * 2
  const gap = MathUtils.euclideanModulo(to - from + Math.PI, full) - Math.PI
  return towards(from, from + gap, speed, dt, calm)
}

/** Steady noise in [0,1): the same for the same numbers. */
export function noise(i: number, k: number): number {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}
