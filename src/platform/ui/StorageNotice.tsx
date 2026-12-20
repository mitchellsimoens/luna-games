import { useSyncExternalStore } from 'react'
import { storageStatus } from '../storage/kv'

/** A gentle, non-blocking note shown while saving is failing (play continues in memory). */
export function StorageNotice() {
  const healthy = useSyncExternalStore(storageStatus.subscribe, storageStatus.isHealthy)
  if (healthy) return null
  return (
    <p className="storage-notice" role="status">
      🌧️ Can't save right now — you can keep playing, but progress may not be kept.
    </p>
  )
}
