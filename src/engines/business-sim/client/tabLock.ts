export interface TabLock {
  /** False when another tab holds it. With `takeOver`, that tab is made to let go. */
  acquire(takeOver?: boolean): Promise<boolean>
  release(): void
}

const RETRY_MS = 200

/**
 * Lets one tab at a time play a save. Browsers without Web Locks always succeed; there the
 * save session's own check stops one tab from overwriting another.
 */
export function createTabLock(name: string, onLost: () => void, locks: LockManager | undefined = navigator.locks): TabLock {
  let wanted = false
  let letGo: (() => void) | null = null
  let pending: Promise<boolean> | null = null

  const request = (manager: LockManager, options: LockOptions) =>
    new Promise<boolean>((resolve) => {
      let mine = false
      manager
        .request(name, options, (lock) => {
          if (!lock) return void resolve(false)
          resolve(true)
          // Released again before the browser got round to granting it.
          if (!wanted) return undefined
          mine = true
          return new Promise<void>((done) => {
            letGo = () => {
              mine = false
              letGo = null
              done()
            }
          })
        })
        .catch(() => {
          // Either another tab took the lock, or locks do not work here at all.
          if (!mine) return resolve(true)
          mine = false
          letGo = null
          onLost()
        })
    })

  const attempt = async (manager: LockManager, takeOver: boolean) => {
    if (takeOver) return request(manager, { steal: true })
    if (await request(manager, { ifAvailable: true })) return true
    // The last screen may still be letting go, so look once more before giving up.
    await new Promise((done) => setTimeout(done, RETRY_MS))
    return request(manager, { ifAvailable: true })
  }

  return {
    acquire(takeOver = false) {
      wanted = true
      if (!locks || letGo) return Promise.resolve(true)
      pending ??= attempt(locks, takeOver).finally(() => {
        pending = null
      })
      return pending
    },
    release() {
      wanted = false
      letGo?.()
    },
  }
}
