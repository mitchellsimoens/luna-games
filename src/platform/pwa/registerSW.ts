const SW_URL = '/sw.js'

/** Register the offline service worker. New versions download quietly and wait for the next launch. */
export async function registerServiceWorker(): Promise<void> {
  if (!('serviceWorker' in navigator)) return
  try {
    await navigator.serviceWorker.register(SW_URL)
  } catch {
    // Offline support is a bonus: the app still works online without it.
  }
}

/**
 * Call at app launch, before rendering. If a newer version is waiting, ask it to take over.
 * Resolves true when a swap is in flight. The page reloads when the new worker takes
 * control, but only while `canReload()` is still true (i.e. nothing is on screen yet).
 */
export async function applyWaitingWorker(
  canReload: () => boolean,
  reload: () => void = () => location.reload(),
): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return false
  try {
    const reg = await navigator.serviceWorker.getRegistration()
    const waiting = reg?.waiting
    if (!waiting) return false
    navigator.serviceWorker.addEventListener(
      'controllerchange',
      () => {
        if (canReload()) reload()
      },
      { once: true },
    )
    waiting.postMessage({ type: 'SKIP_WAITING' })
    return true
  } catch {
    return false
  }
}
