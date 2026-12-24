/** The colors that can be chosen outside. The first of each is what stands there with nothing chosen. */
import type { Look } from './looks'

export const FLOWER_LOOKS: readonly Look[] = [
  { id: 'classic', label: 'Garden mix', colors: ['#f2788f', '#fff1a8'] },
  { id: 'sunset', label: 'Sunset', colors: ['#ff8a4c', '#ffd23f'] },
  { id: 'ocean', label: 'Ocean', colors: ['#4aa8d8', '#fff1a8'] },
  { id: 'snow', label: 'Snow', colors: ['#ffffff', '#ffd23f'] },
  { id: 'rainbow', label: 'Rainbow', colors: ['#e0453c', '#4aa8d8'] },
]

export const UMBRELLA_LOOKS: readonly Look[] = [
  { id: 'classic', label: 'Red stripes', colors: ['#d94f4a', '#ffffff'] },
  { id: 'sky', label: 'Sky stripes', colors: ['#3f9fd8', '#ffffff'] },
  { id: 'mint', label: 'Mint stripes', colors: ['#4bb58a', '#fff6e0'] },
  { id: 'lemon', label: 'Lemon', colors: ['#ffd23f', '#fff6e0'] },
  { id: 'rainbow', label: 'Rainbow', colors: ['#b57bd6', '#ffd23f'] },
]
