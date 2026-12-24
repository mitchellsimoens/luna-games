import './end-moments.css';
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import type { Animal, AnimalId } from '../../../platform/avatars/animals';
import { MomentBoundary } from '../../../platform/ui/MomentBoundary';

// three.js lives only behind these dynamic imports, so it never reaches the entry chunk.
const Celebration = lazy(() => import('../three/Celebration'));
const UnlockReveal = lazy(() => import('../three/UnlockReveal'));

/** How long the finished reveal stays up before the canvas is replaced by the static line. */
export const REVEAL_HOLD_MS = 2500;

/** True when 3D motion should be skipped. Without matchMedia (old browsers, jsdom) we play safe and skip. */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Whether a 3D moment may be shown at all. */
export const canCelebrate = (): boolean => !prefersReducedMotion();

export interface WinMomentProps {
  animal: AnimalId;
  /** How many animals hop — the puzzle size. */
  count: number;
  /** Fires when the celebration finished or could not be shown. */
  onDone(): void;
}

/** 3D celebration above the score summary; renders nothing if it cannot load. */
export function WinMoment({ animal, count, onDone }: WinMomentProps) {
  if (!canCelebrate()) return null;
  return (
    <MomentBoundary fallback={null} onFail={onDone}>
      <Suspense fallback={null}>
        <Celebration animal={animal} count={count} onDone={onDone} />
      </Suspense>
    </MomentBoundary>
  );
}

interface UnlockMomentProps {
  animals: Animal[];
  renderStatic(animals: Animal[]): ReactNode;
  /** True while the win celebration still owns the single WebGL context. */
  waiting: boolean;
}

/** Only the first new animal gets a 3D reveal (one WebGL context); the rest stay as text. */
function UnlockMoment({ animals, renderStatic, waiting }: UnlockMomentProps) {
  const [first, ...rest] = animals;
  const [revealed, setRevealed] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!revealed) return;
    const id = setTimeout(() => setHidden(true), REVEAL_HOLD_MS);
    return () => clearTimeout(id);
  }, [revealed]);

  if (!first) return null;
  const staticFirst = renderStatic([first]);
  const show3d = canCelebrate() && !waiting && !hidden;
  return (
    <>
      {show3d ? (
        <MomentBoundary fallback={staticFirst} onFail={() => setHidden(true)}>
          <Suspense fallback={staticFirst}>
            <UnlockReveal animal={first.id} onDone={() => setRevealed(true)} />
          </Suspense>
        </MomentBoundary>
      ) : (
        staticFirst
      )}
      {rest.length > 0 && renderStatic(rest)}
    </>
  );
}

/** Drop-in for EndOverlay's `renderUnlock` seam; `renderStatic` is the plain-text version. */
export function renderUnlock(
  animals: Animal[],
  renderStatic: (animals: Animal[]) => ReactNode,
  waiting = false,
): ReactNode {
  return <UnlockMoment animals={animals} renderStatic={renderStatic} waiting={waiting} />;
}
