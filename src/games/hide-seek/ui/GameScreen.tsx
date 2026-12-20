import type { GameScreenProps } from '../../../platform/games/types'

// Placeholder: Task 13 replaces this with the real game screen.
export default function GameScreen({ onExit }: GameScreenProps) {
  return (
    <section className="shell">
      <h1>Coming soon</h1>
      <button type="button" className="btn" onClick={onExit}>
        ← Back
      </button>
    </section>
  )
}
