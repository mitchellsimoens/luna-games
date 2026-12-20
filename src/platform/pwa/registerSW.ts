const SW_URL = '/sw.js'

let updateWaiting = false

/** Test helper. */
export function resetPwaStateForTests(): void {
  updateWaiting = false
}

/** True once a newer version has been downloaded and is waiting for the next launch. */
export function isUpdateWaiting(): boolean {
  return updateWaiting
}

function watchForUpdates(reg: ServiceWorkerRegistration): void {
  reg.addEventListener('updatefound', () => {
    const next = reg.installing
    if (!next) return
    next.addEventListener('statechange', () => {
      // An existing controller means this is an update, not the first install.
      // Only record it: the new version is applied on the next launch, never mid-play.
      if (next.state === 'installed' && navigator.serviceWorker.controller) updateWaiting = true
    })
  })
}

/** Register the offline service worker (production builds only call this). */
export async function registerServiceWorker(): Promise<void> {
  if (!('serviceWorker' in navigator)) return
  try {
    const reg = await navigator.serviceWorker.register(SW_URL)
    if (reg) watchForUpdates(reg)
  } catch {
    // Offline support is a bonus: the app still works online without it.
  }
}

/**
 * Call at app launch, before rendering. If a newer version is waiting, activate it and
 * reload once it takes control. Resolves true when a reload is on its way.
 */
export async function applyWaitingWorker(): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return false
  try {
    const reg = await navigator.serviceWorker.getRegistration()
    const waiting = reg?.waiting
    if (!waiting) return false
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
    waiting.postMessage({ type: 'SKIP_WAITING' })
    return true
  } catch {
    return false
  }
}
