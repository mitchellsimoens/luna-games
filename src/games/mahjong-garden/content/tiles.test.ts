import { SET_IDS, TILE_SETS } from './tiles'

it.each(SET_IDS)('%s has 36 different pictures, all with a name', (id) => {
  const { pictures } = TILE_SETS[id]
  expect(pictures).toHaveLength(36)
  expect(new Set(pictures.map((p) => p.emoji)).size).toBe(36)
  expect(new Set(pictures.map((p) => p.name)).size).toBe(36)
  expect(pictures.every((p) => /^[a-z][a-z -]+$/.test(p.name))).toBe(true)
  // The butterfly is our guest, not a tile.
  expect(pictures.some((p) => p.emoji === '🦋')).toBe(false)
})
