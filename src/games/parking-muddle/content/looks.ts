import type { ThemeId } from '../../../platform/storage/schemas'
import type { Lot } from '../engine/lot'

/** The names are for the texts; every look has its own shade of each. */
export const PAINT_NAMES = ['blue', 'yellow', 'green', 'purple', 'orange', 'white', 'turquoise', 'brown'] as const

export interface Look {
  /** The cat's car. No other car has this colour. */
  hero: string
  paints: readonly string[]
  ground: string
  lines: string
  wall: string
  glass: string
  tyre: string
  light: string
  shade: string
  glow: string
  party: readonly string[]
  drift: readonly string[]
}

export const LOOKS: Readonly<Record<ThemeId, Look>> = {
  cozy: {
    hero: '#d9483b',
    paints: ['#5b88b8', '#e9bd4d', '#7fae62', '#93719f', '#e08a3c', '#f3e6cd', '#5fae9f', '#8d5f3c'],
    ground: '#c99a68',
    lines: '#f3dfbd',
    wall: '#8f5a33',
    glass: '#fff3d8',
    tyre: '#4b3324',
    light: '#fff1dc',
    shade: '#b98a64',
    glow: '#fff0b8',
    party: ['#e9a23b', '#df7884', '#8fcf76', '#f0d575', '#ffffff'],
    drift: ['#e9a23b', '#df7884', '#8fcf76', '#7d98bd'],
  },
  candy: {
    hero: '#ff3d6e',
    paints: ['#3f9dff', '#ffd02e', '#4fd06f', '#a566ff', '#ff9330', '#ffffff', '#2fd3cf', '#b0714a'],
    ground: '#ffb9da',
    lines: '#ffffff',
    wall: '#ff6fae',
    glass: '#e3f6ff',
    tyre: '#5a2a4a',
    light: '#ffffff',
    shade: '#f5a8d0',
    glow: '#fff36b',
    party: ['#ff5fa2', '#3ec1ff', '#ffd23f', '#4be07a', '#9b5cff'],
    drift: ['#ff5fa2', '#3ec1ff', '#ffd23f', '#4be07a'],
  },
  night: {
    hero: '#ff5a6e',
    paints: ['#4d8dff', '#f5c95c', '#55c27a', '#a78bff', '#ff9d57', '#e9e6ff', '#43c6d6', '#a5785a'],
    ground: '#2c2560',
    lines: '#8d80d8',
    wall: '#4a3b9c',
    glass: '#bfe0ff',
    tyre: '#120c2c',
    light: '#ffffff',
    shade: '#6a55d8',
    glow: '#fff2b0',
    party: ['#ffffff', '#f5c96b', '#bfe4ff', '#eeb5f6'],
    drift: ['#ffffff', '#f5c96b', '#a77cf2'],
  },
}

export type Kind = 'hero' | 'car' | 'van' | 'bus' | 'truck'

export const paintOf = (index: number): number => (index - 1) % PAINT_NAMES.length

/** Which toy a car is. When the colours start over the toys swap, so no two cars are alike. */
export function kindOf(lot: Lot, index: number): Kind {
  if (index === 0) return 'hero'
  const again = index > PAINT_NAMES.length
  if (lot[index].length === 3) return (paintOf(index) % 2 === 0) !== again ? 'bus' : 'truck'
  return (paintOf(index) % 3 === 2) !== again ? 'van' : 'car'
}
/** "green bus" */
export const carName = (lot: Lot, index: number): string => (index === 0 ? 'cat’s car' : `${PAINT_NAMES[paintOf(index)]} ${kindOf(lot, index)}`)
export const carColor = (look: Look, index: number): string => (index === 0 ? look.hero : look.paints[paintOf(index)])
