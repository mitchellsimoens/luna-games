import { z } from 'zod'
import { readVersioned, writeVersioned } from '../storage/kv'

const KEY = 'luna.v1.pwa.installTipDismissed'
const VERSION = 1

export function isInstallTipDismissed(): boolean {
  return readVersioned(KEY, z.boolean(), VERSION) === true
}

export function dismissInstallTip(): void {
  writeVersioned(KEY, VERSION, true)
}
