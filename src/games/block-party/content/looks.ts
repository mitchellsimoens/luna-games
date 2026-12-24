import type { ThemeId } from '../../../platform/storage/schemas'
import { THEMES } from '../../../platform/theme/themes'
import { FAMILIES } from '../engine/shapes'

/** How a cleared block goes: it falls off, bursts, or breaks. */
export type Farewell = 'tumble' | 'pop' | 'shatter'

export interface Look {
  /** What the blocks are made of, for the texts. */
  stuff: string
  farewell: Farewell
  /** One colour per family of blocks. */
  paints: readonly string[]
  tray: string
  well: string
  light: string
  shade: string
  bits: readonly string[]
  drift: readonly string[]
}

/** Mixes two #rrggbb colours; `part` of the second. */
export function blend(a: string, b: string, part: number): string {
  const at = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
  return `#${[0, 1, 2].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * part).toString(16).padStart(2, '0')).join('')}`
}

const WOOD = '#d9a05b'
/** The theme's own colours, one for every family. Neighbours in the list get colours far apart. */
const paintsOf = (theme: ThemeId, change: (hex: string) => string = (c) => c) =>
  FAMILIES.map((_, i) => change(THEMES[theme].regionColors[(i * 3) % 10]))

export const LOOKS: Readonly<Record<ThemeId, Look>> = {
  cozy: {
    stuff: 'wooden blocks',
    farewell: 'tumble',
    paints: paintsOf('cozy', (c) => blend(c, WOOD, 0.3)),
    tray: '#9a6238',
    well: '#6d4022',
    light: '#fff1dc',
    shade: '#b98a64',
    bits: ['#e8bd7f', '#c98f4e', '#f4d9a8'],
    drift: ['#e9a23b', '#df7884', '#8fcf76', '#f0d575'],
  },
  candy: {
    stuff: 'sweets',
    farewell: 'pop',
    paints: paintsOf('candy'),
    tray: '#ff8fc0',
    well: '#fff3fa',
    light: '#ffffff',
    shade: '#f5a8d0',
    bits: ['#ffffff', '#ffd23f', '#ff5fa2', '#3ec1ff', '#4be07a'],
    drift: ['#ff5fa2', '#3ec1ff', '#ffd23f', '#4be07a', '#9b5cff'],
  },
  night: {
    stuff: 'crystals',
    farewell: 'shatter',
    paints: paintsOf('night'),
    tray: '#3b2f78',
    well: '#1d1645',
    light: '#ffffff',
    shade: '#6a55d8',
    bits: ['#ffffff', '#f5c96b', '#bfe4ff', '#eeb5f6'],
    drift: ['#ffffff', '#f5c96b', '#a77cf2'],
  },
}

export const paintColor = (look: Look, paint: number): string => look.paints[(paint - 1) % look.paints.length]
