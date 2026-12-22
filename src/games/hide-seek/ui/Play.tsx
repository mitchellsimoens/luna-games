import { useCallback, useEffect, useEffectEvent, useMemo, useReducer, useRef, useState } from 'react';
import { notifyWin } from '../../../platform/pwa/winSignal';
import type { Animal, AnimalId } from '../../../platform/avatars/animals';
import { DIFFICULTY } from '../game/config';
import { applyLoss, applyWin } from '../game/progression';
import { gameReducer, type GameState } from '../game/reducer';
import { Board } from './Board';
import { EndOverlay, type EndOverlayProps } from './EndOverlay';
import { computeHint, type Hint } from './hint';
import { HintPanel } from './HintPanel';
import { HowToPlay } from './HowToPlay';
import { Lives } from './Lives';
import { Mascot } from './Mascot';
import { DIFFICULTY_LABEL } from './request';
import { RegionStrip } from './RegionStrip';
import { RulesStrip } from './RuleCards';
import type { SaveSession } from './saveSession';
import { ScoreRoll } from './ScoreRoll';
import { Toolbar } from './Toolbar';

export interface PlayProps {
  initial: GameState;
  animal: Animal;
  regionName(id: number): string;
  session: SaveSession;
  /** Called when a save could not be written (the game itself carries on). */
  onSaveFailed(): void;
  onScore(delta: number): void;
  onNext(): void;
  onExit(): void;
  /** Make an animal the one that hides in later puzzles. */
  onUseAnimal(id: AnimalId): void;
  /** Pause between the last move and the result overlay, so the final pop is seen. */
  endDelayMs: number;
  renderUnlock?: EndOverlayProps['renderUnlock'];
}

/** One puzzle, start to finish. Mounted fresh (keyed) for every new puzzle. */
export function Play({
  initial,
  animal: animalProp,
  regionName,
  session,
  onSaveFailed,
  onScore,
  onNext,
  onExit,
  onUseAnimal,
  endDelayMs,
  renderUnlock,
}: PlayProps) {
  // This puzzle keeps its animal even if "Use it now" picks another for the next one.
  const [animal] = useState(animalProp);
  const [state, dispatch] = useReducer(gameReducer, initial);
  const [hint, setHint] = useState<Hint | null>(null);
  // "Got it" only hides the hint; asking again for the same board re-shows it for free.
  const [hintOpen, setHintOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const closeHelp = useCallback(() => setHelpOpen(false), []);
  const [end, setEnd] = useState<{ unlocked: AnimalId[] } | null>(null);
  const newlyUnlocked = useRef<AnimalId[]>([]);
  // A ref, not state: StrictMode runs effects twice before a re-render could update state.
  const finalized = useRef(false);

  const { difficulty, n } = state.puzzle;
  const cfg = DIFFICULTY[difficulty];
  const animalName = animal.name.toLowerCase();

  const sync = useEffectEvent((s: GameState) => {
    if (s.status === 'playing') {
      if (!session.commit({ ...session.current(), inProgress: { state: s } })) onSaveFailed();
      return;
    }
    if (finalized.current) return;
    finalized.current = true;
    if (s.status === 'won') {
      const result = applyWin(session.current(), difficulty, s.score);
      if (!session.commit(result.save)) onSaveFailed();
      newlyUnlocked.current = result.newlyUnlocked;
      onScore(s.score);
      notifyWin();
    } else if (!session.commit(applyLoss(session.current(), difficulty))) {
      onSaveFailed();
    }
  });
  useEffect(() => {
    sync(state);
  }, [state]);

  useEffect(() => {
    if (state.status === 'playing') return;
    const timer = setTimeout(() => setEnd({ unlocked: newlyUnlocked.current }), endDelayMs);
    return () => clearTimeout(timer);
  }, [state.status, endDelayMs]);

  // A hint describes one exact board; any change to the marks retires it.
  const currentHint = hint && hint.basedOn === state.marks ? hint : null;
  const activeHint = hintOpen ? currentHint : null;
  const highlight = useMemo(
    () => (activeHint ? { cells: activeHint.cells, units: activeHint.units } : undefined),
    [activeHint],
  );

  const onHint = () => {
    if (currentHint) {
      setHintOpen(true);
      return;
    }
    const next = computeHint(state, regionName, animalName);
    if (next.kind !== 'none') dispatch({ type: 'useHint' });
    setHint(next);
    setHintOpen(true);
  };
  const onApply = () => {
    if (activeHint) dispatch({ type: 'paintX', cells: activeHint.eliminate, mode: 'add' });
    setHint(null);
  };

  const playing = state.status === 'playing';
  return (
    <>
      <header className="game-top">
        <button type="button" className="btn btn-round" aria-label="Back to games" onClick={onExit}>
          <span aria-hidden="true">←</span>
        </button>
        <div className="game-score">
          <small>{DIFFICULTY_LABEL[difficulty]}</small>
          <ScoreRoll value={state.score} lastPoints={state.lastPoints} />
        </div>
        <Mascot />
        <button type="button" className="btn btn-round game-help" aria-label="How to play" onClick={() => setHelpOpen(true)}>
          <span aria-hidden="true">?</span>
        </button>
      </header>

      <div className="game-body" data-size={n}>
        <div className="game-status">
          <Lives lives={state.lives} max={cfg.lives} />
          <RegionStrip n={n} regions={state.puzzle.regions} marks={state.marks} animal={animal.emoji} regionName={regionName} />
        </div>

        <div className="rules-slot">
          <RulesStrip animal={animalName} emoji={animal.emoji} />
        </div>

        <div className="board-slot">
          <Board state={state} dispatch={dispatch} animal={animal.emoji} highlight={highlight} regionName={regionName} />
        </div>

        <div className="hint-slot">
          {activeHint ? (
            <HintPanel hint={activeHint} onApply={onApply} onDismiss={() => setHintOpen(false)} />
          ) : (
            <p className="game-tip">{`Tap to mark ✕ · Double-tap to find a ${animalName}`}</p>
          )}
        </div>

        <Toolbar
          hintsLeft={state.hintsLeft}
          canUndo={state.undo.length > 0}
          canErase={state.marks.includes('x')}
          disabled={!playing}
          onHint={onHint}
          onUndo={() => dispatch({ type: 'undo' })}
          onErase={() => dispatch({ type: 'eraseAll' })}
        />
      </div>

      {helpOpen && <HowToPlay animal={animalName} emoji={animal.emoji} onClose={closeHelp} />}

      {end && !playing && (
        <EndOverlay
          outcome={state.status === 'won' ? 'won' : 'lost'}
          score={state.score}
          animal={animal.emoji}
          animalId={animal.id}
          newlyUnlocked={end.unlocked}
          count={n}
          onNext={onNext}
          onExit={onExit}
          onUseAnimal={onUseAnimal}
          renderUnlock={renderUnlock}
        />
      )}
    </>
  );
}
