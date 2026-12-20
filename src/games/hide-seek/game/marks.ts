/**
 * - x: a tap that was right ("no animal here").
 * - red: a double-tap that was wrong (no animal here after all).
 * - found: a double-tap that was right.
 * - revealed: a tap that was wrong (an animal WAS here): it shows under a see-through red X.
 */
export type CellMark = 'empty' | 'x' | 'red' | 'found' | 'revealed';

/** True for a cell showing an animal, however it got there. */
export const isAnimalMark = (m: CellMark): boolean => m === 'found' || m === 'revealed';
