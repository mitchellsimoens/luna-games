/** `?seed=1234` makes every round the same, for tests. */
export function nextSeed(): number {
  const raw = new URLSearchParams(window.location.search).get('seed')
  const seed = Number(raw)
  if (raw && Number.isInteger(seed) && seed >= 0) return seed
  return crypto.getRandomValues(new Uint32Array(1))[0]
}
