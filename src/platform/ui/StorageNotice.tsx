import { useSyncExternalStore } from 'react'
import { storageStatus } from '../storage/kv'

/** Gentle, non-blocking notes about storage: failing saves, or progress that had to be set aside. */
export function StorageNotice() {
  const healthy = useSyncExternalStore(storageStatus.subscribe, storageStatus.isHealthy)
  const recovered = useSyncExternalStore(
    storageStatus.subscribeRecoveredCorrupt,
    storageStatus.hasRecoveredCorrupt,
  )
  return (
    <>
      {!healthy && (
        <p className="storage-notice" role="status">
          🌧️ Can't save right now — you can keep playing, but progress may not be kept.
        </p>
      )}
      {recovered && (
        <p className="storage-notice" role="status">
          🧺 Some saved progress couldn't be read, so we started fresh.{' '}
          <button type="button" className="notice-dismiss" onClick={storageStatus.acknowledgeRecoveredCorrupt}>
            OK
          </button>
        </p>
      )}
    </>
  )
}
