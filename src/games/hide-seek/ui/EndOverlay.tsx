import type { ReactNode } from 'react';
import { ANIMALS, type Animal, type AnimalId } from '../game/animals';
import { Dialog } from './Dialog';
import { renderUnlock as renderUnlockMoment, WinMoment } from './endMoments';

export interface EndOverlayProps {
  outcome: 'won' | 'lost';
  score: number;
  /** Emoji of the animal that was hiding. */
  animal: string;
  newlyUnlocked: AnimalId[];
  /** How many animals hop in the win celebration (the puzzle size). */
  count?: number;
  onNext(): void;
  onExit(): void;
  /**
   * Seam for the unlock reveal. Task 14 swaps in the three.js reveal here;
   * the default is a plain line of text.
   */
  renderUnlock?(animals: Animal[]): ReactNode;
}

export function DefaultUnlock({ animals }: { animals: Animal[] }) {
  return (
    <ul className="unlock-list">
      {animals.map((a) => (
        <li key={a.id} className="unlock-line">
          New animal unlocked: {a.emoji} {a.name}!
        </li>
      ))}
    </ul>
  );
}

const defaultRenderUnlock = (animals: Animal[]): ReactNode =>
  renderUnlockMoment(animals, <DefaultUnlock animals={animals} />);

export function EndOverlay({
  outcome,
  score,
  animal,
  newlyUnlocked,
  count = 5,
  onNext,
  onExit,
  renderUnlock = defaultRenderUnlock,
}: EndOverlayProps) {
  const unlocked = ANIMALS.filter((a) => newlyUnlocked.includes(a.id));
  const won = outcome === 'won';
  return (
    <Dialog title={won ? 'You found them all!' : 'Out of hearts!'} emoji={won ? `🎉${animal}🎉` : '💔'}>
      {won && <WinMoment animal={animal} count={count} />}
      {won ? (
        <p className="dialog-score">
          Score <strong>{score}</strong>
        </p>
      ) : (
        <p>No worries — let’s hide them somewhere new!</p>
      )}
      {won && unlocked.length > 0 && renderUnlock(unlocked)}
      <div className="dialog-actions">
        <button type="button" className="btn btn-primary" autoFocus onClick={onNext}>
          {won ? 'Next puzzle' : 'New puzzle'}
        </button>
        <button type="button" className="btn" onClick={onExit}>
          Back to games
        </button>
      </div>
    </Dialog>
  );
}
