import type { ThemeId } from '../../../platform/storage/schemas'

export interface Look {
  /** The garden bed, and its edge. */
  bed: string
  edge: string
  light: string
  shade: string
  mark: string
  /** Around lights, so they stand out everywhere. */
  dark: string
  /** Flowers, sweets or stars grow where tiles were. */
  blooms: readonly string[]
  stem: string
  wings: readonly [string, string]
  party: readonly string[]
  drift: readonly string[]
}

export const LOOKS: Readonly<Record<ThemeId, Look>> = {
  cozy: {
    bed: '#8a6a48', edge: '#c39763', light: '#fff1dc', shade: '#b98f6c', mark: '#ffcf3f', dark: '#3b2a26',
    blooms: ['#f2806f', '#f6c945', '#fff3e0', '#b58ad6'], stem: '#5f9a4c', wings: ['#f28a2e', '#ffd36b'],
    party: ['#e9a23b', '#df7884', '#8fcf76', '#7d98bd', '#ffffff'], drift: ['#8fcf76', '#df7884', '#e9a23b'],
  },
  candy: {
    bed: '#a8e6a1', edge: '#ff8fc4', light: '#ffffff', shade: '#f5a8d0', mark: '#7a2cf0', dark: '#ffffff',
    blooms: ['#ff5fa2', '#3ec1ff', '#ffd23f', '#9b5cff'], stem: '#ffffff', wings: ['#ff3d9a', '#7be0ff'],
    party: ['#ff5fa2', '#3ec1ff', '#ffd23f', '#4be07a', '#9b5cff'], drift: ['#ff5fa2', '#3ec1ff', '#ffd23f', '#4be07a'],
  },
  night: {
    bed: '#2f2a6b', edge: '#7a63d2', light: '#ffffff', shade: '#6a55d8', mark: '#ffe14d', dark: '#1f1a52',
    blooms: ['#ffe68a', '#8fe3ff', '#f3a6ff', '#ffffff'], stem: '#5fd0a8', wings: ['#7df0e0', '#d9b8ff'],
    party: ['#ffffff', '#f5c96b', '#bfe4ff', '#eeb5f6'], drift: ['#ffffff', '#f5c96b', '#a77cf2'],
  },
}
