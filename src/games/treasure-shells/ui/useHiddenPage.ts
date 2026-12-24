import { useSyncExternalStore } from 'react'

const listen = (tell: () => void) => {
  document.addEventListener('visibilitychange', tell)
  return () => document.removeEventListener('visibilitychange', tell)
}

/** True while the player looks at another app or tab. */
export const useHiddenPage = (): boolean => useSyncExternalStore(listen, () => document.hidden)
