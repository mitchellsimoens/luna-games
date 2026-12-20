import { Component, type ReactNode } from 'react'

interface Props {
  /** Optional way out that doesn't reload (e.g. back to the games list). */
  onBack?(): void
  children: ReactNode
}

/**
 * Last line of defence: a lazy game chunk that can't load (offline, stale deploy) or a render crash
 * must never leave a white screen. Reloading is safe because progress is saved after every move.
 */
export class AppErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="shell app-error card" role="alert">
        <span className="app-error-emoji" aria-hidden="true">🙈</span>
        <h2>Couldn’t open the game</h2>
        <p>Don’t worry — your progress is safe.</p>
        <div className="app-error-actions">
          <button type="button" className="btn btn-primary" autoFocus onClick={() => window.location.reload()}>
            Tap to try again
          </button>
          {this.props.onBack && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                this.setState({ failed: false })
                this.props.onBack?.()
              }}
            >
              Back to games
            </button>
          )}
        </div>
      </main>
    )
  }
}
