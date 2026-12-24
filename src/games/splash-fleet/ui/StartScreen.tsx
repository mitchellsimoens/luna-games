import { OPPONENTS } from '../content/opponents'
import { WORLD_IDS, WORLDS, type WorldId } from '../content/worlds'
import { LEVEL_IDS, LEVELS, type LevelId } from '../engine/match'
import type { SplashSave } from '../save'

interface StartScreenProps {
  save: SplashSave
  onWorld(world: WorldId): void
  onLevel(level: LevelId): void
  onPlay(): void
  onContinue(): void
  onHelp(): void
  onExit(): void
}

export function StartScreen({ save, onWorld, onLevel, onPlay, onContinue, onHelp, onExit }: StartScreenProps) {
  const { world, level, match, stats } = save
  const opponent = OPPONENTS[level]
  const going = match && OPPONENTS[match.level]
  const canContinue = match?.level === level
  return (
    <main className="sf-start">
      <header className="sf-top">
        <button type="button" className="btn btn-round" aria-label="Back to games" onClick={onExit}>
          <span aria-hidden="true">←</span>
        </button>
        <h1>Splash Fleet</h1>
        <button type="button" className="btn btn-round" aria-label="How to play" onClick={onHelp}>
          <span aria-hidden="true">?</span>
        </button>
      </header>

      <h2 id="sf-worlds">Where shall we play?</h2>
      <div className="sf-worlds" role="radiogroup" aria-labelledby="sf-worlds">
        {WORLD_IDS.map((id) => (
          <button key={id} type="button" role="radio" aria-checked={world === id} className="sf-world" data-world={id} onClick={() => onWorld(id)}>
            <span className="sf-world-friends" aria-hidden="true">
              {(['three', 'block', 'two'] as const).map((p) => (
                <span key={p}>{WORLDS[id].friends[p].emoji}</span>
              ))}
            </span>
            {WORLDS[id].label}
          </button>
        ))}
      </div>

      <h2 id="sf-levels">How hard? Pick who to play</h2>
      <div className="sf-levels" role="radiogroup" aria-labelledby="sf-levels">
        {LEVEL_IDS.map((id) => {
          const o = OPPONENTS[id]
          return (
            <button key={id} type="button" role="radio" aria-checked={level === id} className="sf-level" onClick={() => onLevel(id)}>
              <span className="sf-badge" data-level={id}>{o.label}</span>
              <span className="sf-face" aria-hidden="true">{o.emoji}</span>
              <span className="sf-level-text">
                <strong>{o.name}</strong>
                <span>{o.about}</span>
                <small>
                  {LEVELS[id].size}×{LEVELS[id].size}
                  {stats[id].won > 0 && ` · 🏆 ${stats[id].won}`}
                </small>
              </span>
            </button>
          )
        })}
      </div>

      <div className="sf-go">
        {canContinue ? (
          <>
            <button type="button" className="btn btn-primary" onClick={onContinue}>
              <span aria-hidden="true">▶ </span>Continue with {opponent.name}
            </button>
            <button type="button" className="btn" onClick={onPlay}>
              New game
            </button>
          </>
        ) : (
          <button type="button" className="btn btn-primary" onClick={onPlay}>
            <span aria-hidden="true">▶ </span>Play with {opponent.name}
          </button>
        )}
        {going && !canContinue && <p>This ends your game with {going.name}.</p>}
      </div>
    </main>
  )
}
