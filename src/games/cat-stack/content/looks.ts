import type { ThemeId } from '../../../platform/storage/schemas'
import type { Side } from '../engine/match'

export interface CatPaint {
  fur: string
  /** The muzzle and the insides of the ears. */
  soft: string
  /** Stripes, or the mask. */
  dark: string
}

export interface Look {
  cats: Readonly<Record<Side, CatPaint>>
  frame: string
  well: string
  /** The column a cat would drop in. */
  glow: string
  light: string
  shade: string
  party: readonly string[]
  drift: readonly string[]
}

export const LOOKS: Readonly<Record<ThemeId, Look>> = {
  cozy: {
    cats: {
      me: { fur: '#ee9a3f', soft: '#fff0d6', dark: '#b5622a' },
      them: { fur: '#7d98bd', soft: '#dfe9f5', dark: '#3f5677' },
    },
    frame: '#a8693b',
    well: '#5f381f',
    glow: '#ffd98a',
    light: '#fff1dc',
    shade: '#b98a64',
    party: ['#e9a23b', '#df7884', '#8fcf76', '#f0d575', '#ffffff'],
    drift: ['#e9a23b', '#df7884', '#8fcf76', '#7d98bd'],
  },
  candy: {
    cats: {
      me: { fur: '#ffc928', soft: '#fff6cf', dark: '#f08a00' },
      them: { fur: '#45b4ff', soft: '#e2f5ff', dark: '#1667b8' },
    },
    frame: '#ff86bb',
    well: '#d14e8c',
    glow: '#ffd23f',
    light: '#ffffff',
    shade: '#f5a8d0',
    party: ['#ff5fa2', '#3ec1ff', '#ffd23f', '#4be07a', '#9b5cff'],
    drift: ['#ff5fa2', '#3ec1ff', '#ffd23f', '#4be07a'],
  },
  night: {
    cats: {
      me: { fur: '#f7cc6c', soft: '#fff6da', dark: '#b97f22' },
      them: { fur: '#a48bff', soft: '#ece5ff', dark: '#4a35a8' },
    },
    frame: '#43358c',
    well: '#181040',
    glow: '#f5c96b',
    light: '#ffffff',
    shade: '#6a55d8',
    party: ['#ffffff', '#f5c96b', '#bfe4ff', '#eeb5f6'],
    drift: ['#ffffff', '#f5c96b', '#a77cf2'],
  },
}
