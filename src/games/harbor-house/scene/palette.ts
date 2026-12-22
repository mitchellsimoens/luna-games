import type { Mesh } from 'three'
import { fuse } from '../../../engines/business-sim'

export const TIMBER = '#a8704a'
export const TIMBER_DARK = '#7d4f34'
export const TEAL = '#1f8a83'
export const NAVY = '#27406b'
export const BRASS = '#d9a441'
export const LINEN = '#fdf8ee'
export const WICKER = '#dcb06a'
export const WICKER_DARK = '#b07f3f'
/** The restaurant's own colour, so it stands apart from the teal rooms. */
export const CHERRY = '#b8353f'
export const CHERRY_DARK = '#84232f'
export const STEEL = '#c3ccd1'
export const IRON = '#3d4650'
export const PASTA = '#f2c14e'
export const PANCAKE = '#d99a4e'
export const GREENS = '#4f9d5d'

/** Parts that never change, drawn as one. */
export const solid = (...parts: Mesh[]) => fuse(parts)
