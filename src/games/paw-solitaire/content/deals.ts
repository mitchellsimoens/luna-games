import type { LevelId } from '../engine/levels'
import list from './deals.json' with { type: 'json' }

/** Deals that can be won, made by `npm run gen:deals`. */
export const DEALS: Readonly<Record<LevelId, readonly number[]>> = list
export const dealFor = (level: LevelId, seed: number): number => DEALS[level][seed % DEALS[level].length]
