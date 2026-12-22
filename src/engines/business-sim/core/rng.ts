/** Mulberry32: returns the next state and a 32-bit unsigned value. */
export function nextRandom(state: number): { state: number; value: number } {
  const next = (state + 0x6d2b79f5) >>> 0
  let t = next
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return { state: next, value: (t ^ (t >>> 14)) >>> 0 }
}

/** A whole number in [0, bound). Advances the holder's `rng`. */
export function randomInt(holder: { rng: number }, bound: number): number {
  const { state, value } = nextRandom(holder.rng)
  holder.rng = state
  return value % bound
}

/** Index of a weighted pick. Weights are whole numbers with a positive sum. */
export function weightedIndex(holder: { rng: number }, weights: readonly number[]): number {
  const total = weights.reduce((a, b) => a + b, 0)
  let roll = randomInt(holder, total)
  for (let i = 0; i < weights.length; i++) {
    roll -= weights[i]
    if (roll < 0) return i
  }
  return weights.length - 1
}
