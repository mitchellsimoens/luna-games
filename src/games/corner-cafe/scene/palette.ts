import type { Mesh } from 'three'
import { fuse } from '../../../engines/business-sim'

export const CREAM = '#fff4e0'
export const TERRACOTTA = '#c9613f'
export const TERRACOTTA_DARK = '#9c452b'
export const WOOD = '#b98556'
export const STEEL = '#b9c4c9'
export const COCOA = '#6d4230'
export const MINT = '#9fd8c5'
export const LEAF = '#6c9a5b'
export const LEAF_LIGHT = '#86b573'
export const ROAD = '#9c928f'
/** The drive-thru's own colour, seen from far away. */
export const SUNNY = '#f2b93b'

/** Parts that never change, drawn as one. */
export const solid = (...parts: Mesh[]) => fuse(parts)
