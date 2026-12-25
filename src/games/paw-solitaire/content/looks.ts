import type { ThemeId } from '../../../platform/storage/schemas'

export interface Look {
  /** The table, and the edge around it. */
  mat: string
  edge: string
  /** Places without a card. */
  slot: string
  paper: string
  /** Hearts and diamonds, and the other two. */
  red: string
  dark: string
  light: string
  shade: string
  mark: string
  party: readonly string[]
  drift: readonly string[]
}

export const LOOKS: Readonly<Record<ThemeId, Look>> = {
  cozy: {
    mat: '#7fa678', edge: '#b98556', slot: '#f6ecd2', paper: '#fffaf0', red: '#c5372c', dark: '#3b2a26', light: '#fff1dc', shade: '#b98f6c', mark: '#ffcf3f',
    party: ['#e9a23b', '#df7884', '#8fcf76', '#7d98bd', '#ffffff'], drift: ['#e9a23b', '#df7884', '#8fcf76'],
  },
  candy: {
    mat: '#8fdcf5', edge: '#ff8fc4', slot: '#ffffff', paper: '#ffffff', red: '#e3106b', dark: '#46209e', light: '#ffffff', shade: '#f5a8d0', mark: '#7a2cf0',
    party: ['#ff5fa2', '#3ec1ff', '#ffd23f', '#4be07a', '#9b5cff'], drift: ['#ff5fa2', '#3ec1ff', '#ffd23f', '#4be07a'],
  },
  night: {
    mat: '#3b3180', edge: '#7a63d2', slot: '#b9adf5', paper: '#eeebff', red: '#c4175c', dark: '#1f1a52', light: '#ffffff', shade: '#6a55d8', mark: '#ffe14d',
    party: ['#ffffff', '#f5c96b', '#bfe4ff', '#eeb5f6'], drift: ['#ffffff', '#f5c96b', '#a77cf2'],
  },
}
