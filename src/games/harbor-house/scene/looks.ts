/**
 * Ready-made choices for decorating, as plain data: a name a child can read and two colours. The first
 * of each is the hotel as it is today. For furniture `id` also picks the shape.
 */
export interface Look {
  id: string
  label: string
  colors: readonly [string, string]
}

const look = (id: string, label: string, main: string, trim: string): Look => ({ id, label, colors: [main, trim] })

/** Cover, then stripes and trimmings. */
export const BED_LOOKS: readonly Look[] = [
  look('classic', 'Cosy bed', '#1f8a83', '#d9a441'),
  look('canopy', 'Princess bed', '#b57bd6', '#fff1d6'),
  look('car', 'Race car', '#e0453c', '#ffd23f'),
  look('cloud', 'Cloud bed', '#7fc4ee', '#ffd95a'),
  look('ship', 'Pirate ship', '#2f5f9e', '#e0453c'),
  look('flower', 'Flower bed', '#f2788f', '#ffd23f'),
]

/** Towels and curtains, then the mat. */
export const BATH_LOOKS: readonly Look[] = [
  look('classic', 'Bubble bath', '#1f8a83', '#f2788f'),
  look('shower', 'Rain shower', '#4aa8d8', '#ffd23f'),
  look('barrel', 'Barrel tub', '#e0453c', '#6fb98f'),
]

/** Cloth, then chair. */
export const TABLE_LOOKS: readonly Look[] = [
  look('classic', 'Dinner table', '#b8353f', '#7d4f34'),
  look('picnic', 'Picnic table', '#e0453c', '#c99257'),
  look('round', 'Tea party', '#f59ab5', '#8fd0c0'),
]

/** The two squares of the floor. */
export const FLOOR_LOOKS: readonly Look[] = [
  look('honey', 'Honey wood', '#ecd3ab', '#e6caa0'),
  look('cherry', 'Red wood', '#d79a7c', '#cd8c6e'),
  look('sky', 'Sky tiles', '#d5ecf7', '#b4d9ee'),
  look('mint', 'Mint tiles', '#d8f2e3', '#bbe5cd'),
  look('candy', 'Candy pink', '#fbdbe6', '#f5c2d4'),
  look('lilac', 'Lilac', '#e6dcf5', '#d5c6ee'),
  look('sunny', 'Sunshine', '#fdeeb0', '#f9e08a'),
  look('checks', 'Black and white', '#f7f3ea', '#77808c'),
]

/** The wall, then the stripe along it. */
export const WALL_LOOKS: readonly Look[] = [
  look('sea', 'Sea green', '#8fbdb9', '#fbf4e6'),
  look('rose', 'Rose', '#f2a5b8', '#fff1f4'),
  look('sunny', 'Sunshine', '#f6cf5c', '#fff6d0'),
  look('sky', 'Sky blue', '#8cc4ea', '#ffffff'),
  look('grape', 'Grape', '#a995d6', '#f0eaff'),
  look('leaf', 'Leaf green', '#9fce7c', '#f1fae6'),
  look('peach', 'Peach', '#f4a979', '#fff0e3'),
  look('night', 'Starry night', '#3f5590', '#ffd95a'),
]

/** The rug in the front hall: outside, then the edge. */
export const RUG_LOOKS: readonly Look[] = [
  look('classic', 'Blue rug', '#27406b', '#d9a441'),
  look('berry', 'Berry rug', '#b8356f', '#ffd3e6'),
  look('meadow', 'Meadow rug', '#4f9d5d', '#fff1a8'),
  look('rainbow', 'Rainbow', '#e0453c', '#ffd23f'),
  look('star', 'Star rug', '#3f5590', '#ffd95a'),
]
