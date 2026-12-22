/** Where the recorded saves live. Shared by the script that made them and the tests that read them. */
import type { World } from '../../src/engines/business-sim/headless'

export const SAVE_NAMES = ['t300', 't2400', 't7200', 't16800', 'busy', 'mid-visit'] as const

export interface SavedGame {
  /** Each archetype's stage ids when the save was made. A visit stores its stage as an index into these. */
  stages: Record<string, string[]>
  world: World
}

export const SAVES_DIR = new URL('../fixtures/saves/', import.meta.url)
export const saveFile = (packId: string, name: string): URL => new URL(`${packId}-${name}.json`, SAVES_DIR)
