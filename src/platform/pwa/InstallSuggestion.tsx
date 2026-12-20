import { useEffect, useState } from 'react'
import { markInstallTipShown, wasInstallTipShown } from './installTipState'
import { isStandalone } from './isStandalone'
import { subscribeToWins } from './winSignal'
import './install-suggestion.css'

interface InstallSuggestionProps {
  /** Opened from settings: shows regardless of the shown flag. */
  forceOpen?: boolean
  onClose?(): void
  /** Keep listening for wins but don't show (e.g. during a puzzle); the tip appears once this clears. */
  suppressed?: boolean
}

/** A gentle, non-blocking, optional "Add to Home Screen" tip after the first win. Never required. */
export function InstallSuggestion({ forceOpen = false, onClose, suppressed = false }: InstallSuggestionProps) {
  const [winShown, setWinShown] = useState(false)

  useEffect(
    () =>
      subscribeToWins(() => {
        if (isStandalone() || wasInstallTipShown()) return
        setWinShown(true)
      }),
    [],
  )

  const visible = !suppressed && !isStandalone() && (winShown || forceOpen)

  // "Shown once ever" counts only once the tip is really on screen, so a win during play that is
  // never followed by a return to the hub (app closed) doesn't use it up. Later reachable from settings.
  useEffect(() => {
    if (visible && winShown) markInstallTipShown()
  }, [visible, winShown])

  if (!visible) return null

  const close = () => {
    setWinShown(false)
    onClose?.()
  }

  return (
    <section className="install-tip card" role="region" aria-label="Add to Home Screen">
      <h2 className="install-tip-title">Keep your games handy 🏠</h2>
      <p>Add to your Home Screen to play like an app and keep your progress safe.</p>
      <ol className="install-tip-steps">
        <li>
          Tap <span className="install-tip-icon" aria-label="Share">⬆️</span> <strong>Share</strong> in Safari
        </li>
        <li>
          Pick <span className="install-tip-icon" aria-hidden="true">➕</span> <strong>Add to Home Screen</strong>
        </li>
      </ol>
      <p className="install-tip-note">
        Heads up: the Home Screen app starts fresh. iPhones and iPads keep Safari and the Home Screen app's saved
        profiles separate, so the new app won't have the profiles you made here.
      </p>
      <button type="button" className="btn install-tip-close" onClick={close}>
        Close ✕
      </button>
    </section>
  )
}
