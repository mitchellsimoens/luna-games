import { GAMES } from './registry'
import type { GameDefinition } from './types'

type Schedule = (fn: () => void) => void

const defaultSchedule: Schedule = (fn) => {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(() => fn())
  else setTimeout(fn, 2000)
}

/**
 * Fetch each game's code once the app is idle, so a service-worker takeover later in the session
 * can't strand a game chunk that was never loaded. Failures are ignored: opening the game retries
 * and shows the recovery screen if it still can't load.
 */
export function warmGames(games: readonly GameDefinition[] = GAMES, schedule: Schedule = defaultSchedule): void {
  schedule(() => {
    for (const game of games) game.preload?.().catch(() => undefined)
  })
}
