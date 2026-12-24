import { useState, type ReactNode } from 'react';
import { ANIMALS, type Animal, type AnimalId } from '../../../platform/avatars/animals';
import { Dialog } from '../../../platform/ui/Dialog';
import { canCelebrate, renderUnlock as renderUnlockMoment, WinMoment } from './endMoments';

export interface EndOverlayProps {
  outcome: 'won' | 'lost';
  score: number;
  /** Emoji of the animal that was hiding. */
  animal: string;
  newlyUnlocked: AnimalId[];
  /** Id of that animal; enables the 3D celebration. */
  animalId?: AnimalId;
  /** How many animals hop in the win celebration (the puzzle size). */
  count?: number;
  onNext(): void;
  onExit(): void;
  /** Lets the player pick a just-unlocked animal to hide next. */
  onUseAnimal?(id: AnimalId): void;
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

const staticUnlock = (animals: Animal[]): ReactNode => <DefaultUnlock animals={animals} />;

export function EndOverlay({
  outcome,
  score,
  animal,
  animalId,
  newlyUnlocked,
  count = 5,
  onNext,
  onExit,
  onUseAnimal,
  renderUnlock,
}: EndOverlayProps) {
  const [chosen, setChosen] = useState<AnimalId | null>(null);
  const won = outcome === 'won';
  // The celebration and the unlock reveal never share the screen: reveal waits for the celebration.
  const [celebrating, setCelebrating] = useState(won && animalId !== undefined && canCelebrate());
  const unlocked = ANIMALS.filter((a) => newlyUnlocked.includes(a.id));
  return (
    <Dialog title={won ? 'You found them all!' : 'Out of hearts!'} emoji={won ? `🎉${animal}🎉` : '💔'}>
      {won && celebrating && animalId && (
        <WinMoment animal={animalId} count={count} onDone={() => setCelebrating(false)} />
      )}
      {won ? (
        <p className="dialog-score">
          Score <strong>{score}</strong>
        </p>
      ) : (
        <p>No worries — let’s hide them somewhere new!</p>
      )}
      {won && unlocked.length > 0 && (renderUnlock ?? ((a) => renderUnlockMoment(a, staticUnlock, celebrating)))(unlocked)}
      {won && onUseAnimal && unlocked.length > 0 && (
        <div className="dialog-actions">
          {unlocked.map((a) => (
            <button
              key={a.id}
              type="button"
              className="btn"
              disabled={chosen === a.id}
              onClick={() => {
                onUseAnimal(a.id);
                setChosen(a.id);
              }}
            >
              {chosen === a.id ? `${a.emoji} ${a.name} hides next ✓` : `Use it now ${a.emoji}`}
            </button>
          ))}
        </div>
      )}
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
