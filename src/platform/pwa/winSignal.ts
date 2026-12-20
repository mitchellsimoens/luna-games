type WinListener = () => void

const listeners = new Set<WinListener>()

/** The game screen calls this when the player wins a puzzle. */
export function notifyWin(): void {
  listeners.forEach((fn) => fn())
}

export function subscribeToWins(fn: WinListener): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
