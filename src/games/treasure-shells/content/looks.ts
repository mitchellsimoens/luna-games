import type { ThemeId } from '../../../platform/storage/schemas'

export interface Look {
  sand: string
  /** The edge of the beach, and the wet sand around it. */
  foam: string
  wet: string
  shell: readonly [string, string]
  inside: string
  crab: string
  light: string
  shade: string
  /** Rings around shells: strong enough to stand out from the sand and the shells. */
  mark: string
  party: readonly string[]
  drift: readonly string[]
}

export const LOOKS: Readonly<Record<ThemeId, Look>> = {
  cozy: {
    sand: '#edcf98', foam: '#ffffff', wet: '#d3ab70', shell: ['#e58f73', '#f9dcc4'], inside: '#fff3e6', crab: '#d9483b', light: '#fff1dc', shade: '#c79a70', mark: '#1f6f8f',
    party: ['#e9a23b', '#df7884', '#8fcf76', '#7d98bd', '#ffffff'], drift: ['#7fc4cf', '#a9dbe0', '#ffffff'],
  },
  candy: {
    sand: '#ffe6a8', foam: '#ffffff', wet: '#ff9fcb', shell: ['#ff5fa2', '#ffd0e6'], inside: '#ffffff', crab: '#ff5a3c', light: '#ffffff', shade: '#f5a8d0', mark: '#6a24e8',
    party: ['#ff5fa2', '#3ec1ff', '#ffd23f', '#4be07a', '#9b5cff'], drift: ['#ff5fa2', '#3ec1ff', '#ffd23f', '#4be07a'],
  },
  night: {
    sand: '#5a4b96', foam: '#8fd8ff', wet: '#372c70', shell: ['#58b8e8', '#d8f2ff'], inside: '#f2f0ff', crab: '#ff6b70', light: '#ffffff', shade: '#6a55d8', mark: '#ffe14d',
    party: ['#ffffff', '#f5c96b', '#bfe4ff', '#eeb5f6'], drift: ['#ffffff', '#f5c96b', '#a77cf2'],
  },
}
