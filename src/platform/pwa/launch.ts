export const APPLY_UPDATE_TIMEOUT_MS = 1500

export interface LaunchDeps {
  render(): void
  /** Resolves true when a waiting worker is taking over; reloads only while canReload() is true. */
  applyWaitingWorker(canReload: () => boolean): Promise<boolean>
  registerServiceWorker(): Promise<void>
  timeoutMs?: number
}

/**
 * App start-up. A newer version waiting from an earlier visit is applied before anything
 * renders. If the swap is slow we render anyway, and the late takeover never reloads the
 * page: the new version simply applies on the next launch.
 */
export async function launch(deps: LaunchDeps): Promise<void> {
  const timeoutMs = deps.timeoutMs ?? APPLY_UPDATE_TIMEOUT_MS
  let rendered = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs)
  })

  const swapping = await Promise.race([
    deps.applyWaitingWorker(() => !rendered).catch(() => false),
    timeout.then(() => false),
  ])
  if (swapping) await timeout // the reload (if it comes) lands here, before render
  else clearTimeout(timer)

  rendered = true
  deps.render()
  void deps.registerServiceWorker()
}
