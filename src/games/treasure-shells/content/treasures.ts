/** What can be in a shell. Every one has its own shape, not only its own colour. */
export const TREASURES = {
  star: { name: 'starfish', emoji: '⭐' },
  fish: { name: 'fish', emoji: '🐠' },
  crown: { name: 'crown', emoji: '👑' },
  gem: { name: 'gem', emoji: '💎' },
  key: { name: 'key', emoji: '🔑' },
  anchor: { name: 'anchor', emoji: '⚓' },
  octopus: { name: 'octopus', emoji: '🐙' },
  coin: { name: 'coin', emoji: '🪙' },
  heart: { name: 'heart', emoji: '❤️' },
  duck: { name: 'duck', emoji: '🦆' },
  boat: { name: 'boat', emoji: '⛵' },
  ring: { name: 'ring', emoji: '💍' },
  moon: { name: 'moon', emoji: '🌙' },
  turtle: { name: 'turtle', emoji: '🐢' },
  cherry: { name: 'cherry', emoji: '🍒' },
} as const

export type TreasureId = keyof typeof TREASURES
export const TREASURE_IDS = Object.keys(TREASURES) as TreasureId[]
