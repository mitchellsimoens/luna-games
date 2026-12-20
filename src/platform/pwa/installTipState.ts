import { z } from 'zod'
import { readVersioned, writeVersioned } from '../storage/kv'

const KEY = 'luna.v1.pwa.installTipShown'
const VERSION = 1

/** True once the after-a-win tip has been shown (and so won't pop up on its own again). */
export function wasInstallTipShown(): boolean {
  return readVersioned(KEY, z.boolean(), VERSION) === true
}

export function markInstallTipShown(): void {
  writeVersioned(KEY, VERSION, true)
}
