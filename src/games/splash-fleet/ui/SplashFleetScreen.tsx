import { useEffect, useState } from 'react'
import type { GameScreenProps } from '../../../platform/games/types'
import { StorageNotice } from '../../../platform/ui/StorageNotice'
import { newMatch, type Match } from '../engine/match'
import { loadSave, starsFor, storeSave, withResult, type SplashSave } from '../save'
import { HowToPlay } from './HowToPlay'
import { PlayScreen } from './PlayScreen'
import { StartScreen } from './StartScreen'
import './splash.css'

/** `?seed=1234` makes every game the same, for tests. */
function nextSeed(): number {
  const raw = new URLSearchParams(window.location.search).get('seed')
  const seed = Number(raw)
  if (raw && Number.isInteger(seed) && seed >= 0) return seed
  return crypto.getRandomValues(new Uint32Array(1))[0]
}

interface Playing {
  /** Changes with every new match, so nothing of the old one is left on screen. */
  run: number
  initial: Match
}

export default function SplashFleetScreen({ profile, onExit, onScore }: GameScreenProps) {
  const [save, setSave] = useState(() => loadSave(profile.id))
  const [playing, setPlaying] = useState<Playing | null>(() => (save.match ? { run: 0, initial: save.match } : null))
  const [result, setResult] = useState<{ stars: number; best: boolean } | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)

  const update = (next: SplashSave) => {
    setSave(next)
    storeSave(profile.id, next)
  }

  const play = () => {
    const match = newMatch(save.level, nextSeed())
    update({ ...save, match })
    setResult(null)
    setPlaying((p) => ({ run: (p?.run ?? 0) + 1, initial: match }))
  }

  const finish = (match: Match) => {
    const before = save.stats[match.level].bestThrows
    const stars = starsFor(match)
    // The match leaves the save before any stars are paid, so a reload cannot pay twice.
    update(withResult(save, match))
    setResult({ stars, best: match.status === 'won' && before > 0 && match.throws.me < before })
    onScore(stars)
  }

  // A new screen starts at its top.
  const showing = playing ? 'play' : 'start'
  useEffect(() => {
    document.documentElement.scrollTop = 0
  }, [showing])

  return (
    <div className="splash" data-world={save.world}>
      {playing ? (
        <PlayScreen
          key={playing.run}
          initial={playing.initial}
          worldId={save.world}
          // Not over the rules: the end waits until they are closed.
          result={helpOpen ? null : result}
          onChange={(match) => update({ ...save, match })}
          onFinish={finish}
          onAgain={play}
          onMenu={() => setPlaying(null)}
          onHelp={() => setHelpOpen(true)}
        />
      ) : (
        <StartScreen
          save={save}
          onWorld={(world) => update({ ...save, world })}
          onLevel={(level) => update({ ...save, level })}
          onPlay={play}
          onContinue={() => save.match && setPlaying((p) => ({ run: (p?.run ?? 0) + 1, initial: save.match! }))}
          onHelp={() => setHelpOpen(true)}
          onExit={onExit}
        />
      )}
      {helpOpen && <HowToPlay onClose={() => setHelpOpen(false)} />}
      <div className="game-notice">
        <StorageNotice />
      </div>
    </div>
  )
}
