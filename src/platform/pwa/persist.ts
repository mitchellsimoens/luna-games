/** Ask the browser not to evict our saved data. Best effort: never throws. */
export async function requestPersist(): Promise<boolean> {
  try {
    const storage = navigator.storage
    if (!storage || typeof storage.persist !== 'function') return false
    return await storage.persist()
  } catch {
    return false
  }
}
